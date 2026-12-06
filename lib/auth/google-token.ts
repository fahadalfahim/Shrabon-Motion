import { getRuntimeEnvVar } from '@/lib/config/runtime-env';

interface JwtHeader {
  alg?: string;
  kid?: string;
  typ?: string;
}

interface GoogleJwtClaims {
  iss?: string;
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  exp?: number;
  iat?: number;
}

interface JwkKey extends JsonWebKey {
  kid?: string;
}

interface JwkCacheEntry {
  keys: JwkKey[];
  expiresAt: number;
}

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const GOOGLE_OIDC_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

const DEFAULT_FIREBASE_PROJECT_ID = 'flatos-aa660';
const DEFAULT_GOOGLE_CLIENT_ID =
  '379950869249-b3pqs6vf79plmavjm7hn8caln9qia4aa.apps.googleusercontent.com';

const jwksCache = new Map<string, JwkCacheEntry>();

function decodeBase64Url(segment: string): Uint8Array<ArrayBuffer> {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const raw =
    typeof Buffer !== 'undefined'
      ? Buffer.from(padded, 'base64')
      : Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  const out = new Uint8Array(new ArrayBuffer(raw.byteLength));
  out.set(raw);
  return out;
}

async function fetchJwksForUrl(url: string): Promise<JwkKey[]> {
  const cached = jwksCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.keys;
  }

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Unable to fetch Google authentication keys.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
  const data = (await res.json()) as { keys?: JwkKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  if (keys.length === 0) {
    throw new Error('Google public key set is empty.');
  }
  jwksCache.set(url, { keys, expiresAt: Date.now() + ttlMs });
  return keys;
}

function getAllowedAudiences(): { projectId: string; clientId: string } {
  return {
    projectId:
      getRuntimeEnvVar('NEXT_PUBLIC_FIREBASE_PROJECT_ID') || DEFAULT_FIREBASE_PROJECT_ID,
    clientId: getRuntimeEnvVar('NEXT_PUBLIC_GOOGLE_CLIENT_ID') || DEFAULT_GOOGLE_CLIENT_ID,
  };
}

export interface VerifiedGoogleIdentity {
  email: string;
  name?: string;
  sub: string;
  issuer: string;
}

/**
 * Cryptographically verifies a Firebase Auth or Google OIDC ID token using
 * Google's published RS256 public JWKS keys via standard Web Crypto (`crypto.subtle`).
 */
export async function verifyGoogleOrFirebaseIdToken(
  idToken: string,
  options?: {
    overrideJwks?: JwkKey[];
    nowSeconds?: number;
    projectId?: string;
    clientId?: string;
  }
): Promise<VerifiedGoogleIdentity> {
  const parts = idToken.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid authentication token format.');
  }
  const [headerSeg, payloadSeg, sigSeg] = parts;

  let header: JwtHeader;
  let claims: GoogleJwtClaims;
  try {
    header = JSON.parse(new TextDecoder().decode(decodeBase64Url(headerSeg))) as JwtHeader;
    claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(payloadSeg))) as GoogleJwtClaims;
  } catch {
    throw new Error('Malformed authentication token payload.');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Google token signing algorithm.');
  }

  const nowSec = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== 'number' || claims.exp <= nowSec) {
    throw new Error('Google sign-in session expired. Please try again.');
  }
  if (typeof claims.iat === 'number' && claims.iat > nowSec + 300) {
    throw new Error('Authentication token issued-at timestamp is invalid.');
  }

  const { projectId, clientId } = {
    projectId: options?.projectId || getAllowedAudiences().projectId,
    clientId: options?.clientId || getAllowedAudiences().clientId,
  };

  const firebaseIssuer = `https://securetoken.google.com/${projectId}`;
  const isFirebaseIssuer = claims.iss === firebaseIssuer;
  const isGoogleOidcIssuer =
    claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';

  if (!isFirebaseIssuer && !isGoogleOidcIssuer) {
    throw new Error('Untrusted Google token issuer.');
  }
  if (isFirebaseIssuer && claims.aud !== projectId) {
    throw new Error('Token audience does not match Ventures Travel project.');
  }
  if (isGoogleOidcIssuer && claims.aud !== clientId) {
    throw new Error('Google client audience mismatch.');
  }
  if (!claims.sub || typeof claims.sub !== 'string') {
    throw new Error('Token missing Google user subject.');
  }
  if (claims.email_verified !== true || typeof claims.email !== 'string') {
    throw new Error('Google account email must be verified.');
  }

  const jwks =
    options?.overrideJwks ??
    (await fetchJwksForUrl(isFirebaseIssuer ? FIREBASE_JWKS_URL : GOOGLE_OIDC_JWKS_URL));

  const jwk = jwks.find((k) => k.kid === header.kid);
  if (!jwk) {
    throw new Error('Matching Google verification key was not found.');
  }

  const publicKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signingInput = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
  const signature = decodeBase64Url(sigSeg);
  const valid = await crypto.subtle.verify(
    { name: 'RSASSA-PKCS1-v1_5' },
    publicKey,
    signature,
    signingInput
  );
  if (!valid) {
    throw new Error('Google authentication signature could not be verified.');
  }

  return {
    email: claims.email.trim().toLowerCase(),
    name: typeof claims.name === 'string' ? claims.name.trim() : undefined,
    sub: claims.sub,
    issuer: claims.iss || '',
  };
}
