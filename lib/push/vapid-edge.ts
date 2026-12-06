// ==============================================================================
// Shrabon Motion — Pure Web Crypto Web Push Sender (RFC 8292 VAPID + RFC 8291)
// Works natively in Cloudflare Workers (workerd) and Node 22 via fetch().
// ==============================================================================
import type { PushSubscription } from 'web-push';

function base64UrlToUint8Array(str: string): Uint8Array {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key.buffer as ArrayBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, data.buffer as ArrayBuffer);
  return new Uint8Array(sig);
}

async function hkdfExpand(prk: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const step = await hmacSha256(prk, concatBytes(info, new Uint8Array([1])));
  return step.slice(0, length);
}

async function signVapidJwt(
  audience: string,
  subject: string,
  publicKeyB64: string,
  privateKeyB64: string
): Promise<string> {
  const pubBytes = base64UrlToUint8Array(publicKeyB64); // 65 bytes: 0x04 || x(32) || y(32)
  const x = uint8ArrayToBase64Url(pubBytes.slice(1, 33));
  const y = uint8ArrayToBase64Url(pubBytes.slice(33, 65));

  const jwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x,
    y,
    d: privateKeyB64,
    ext: true,
  };
  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const enc = new TextEncoder();
  const header = uint8ArrayToBase64Url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const payload = uint8ArrayToBase64Url(enc.encode(JSON.stringify({ aud: audience, exp, sub: subject })));
  const unsigned = `${header}.${payload}`;
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    enc.encode(unsigned)
  );
  return `${unsigned}.${uint8ArrayToBase64Url(new Uint8Array(sigBuf))}`;
}

export async function sendWebPushEdge(
  sub: PushSubscription,
  payloadText: string,
  vapid: { subject: string; publicKey: string; privateKey: string }
): Promise<{ statusCode: number }> {
  const endpointUrl = new URL(sub.endpoint);
  const audience = `${endpointUrl.protocol}//${endpointUrl.host}`;
  const jwt = await signVapidJwt(audience, vapid.subject, vapid.publicKey, vapid.privateKey);

  const uaPublicBytes = base64UrlToUint8Array(sub.keys.p256dh);
  const authSecret = base64UrlToUint8Array(sub.keys.auth);

  const serverEphemeral = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes.buffer as ArrayBuffer,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaPublicKey }, serverEphemeral.privateKey, 256)
  );
  const asPublicBytes = new Uint8Array(
    await crypto.subtle.exportKey('raw', serverEphemeral.publicKey)
  );

  const enc = new TextEncoder();
  const keyInfo = concatBytes(
    enc.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes
  );
  const ikmPrk = await hmacSha256(authSecret, sharedSecret);
  const ikm = await hkdfExpand(ikmPrk, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmacSha256(salt, ikm);
  const cek = await hkdfExpand(prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdfExpand(prk, enc.encode('Content-Encoding: nonce\0'), 12);

  const plaintext = concatBytes(enc.encode(payloadText), new Uint8Array([2])); // RFC 8188 delimiter 0x02
  const aesKey = await crypto.subtle.importKey('raw', cek.buffer as ArrayBuffer, 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce.buffer as ArrayBuffer }, aesKey, plaintext.buffer as ArrayBuffer)
  );

  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096, false);
  const header = concatBytes(salt, recordSize, new Uint8Array([asPublicBytes.length]), asPublicBytes);
  const body = concatBytes(header, ciphertext);

  const res = await fetch(sub.endpoint, {
    redirect: 'error',
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '3600',
      Urgency: 'high',
    },
    body: body as unknown as BodyInit,
  });

  if (!res.ok) {
    const err = new Error(`Push service HTTP ${res.status}`) as Error & { statusCode?: number };
    err.statusCode = res.status;
    throw err;
  }
  return { statusCode: res.status };
}
