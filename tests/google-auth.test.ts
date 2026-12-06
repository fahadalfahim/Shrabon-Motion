import { describe, expect, it } from 'vitest';
import { verifyGoogleOrFirebaseIdToken } from '@/lib/auth/google-token';

function toBase64Url(data: Uint8Array | string): string {
  const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
  return buf.toString('base64url');
}

async function createTestRs256Token(
  claims: Record<string, unknown>,
  kid = 'test-key-1'
): Promise<{ token: string; jwk: JsonWebKey & { kid?: string } }> {
  const { publicKey, privateKey } = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );

  const exportedPub = (await crypto.subtle.exportKey('jwk', publicKey)) as JsonWebKey & {
    kid?: string;
  };
  exportedPub.kid = kid;

  const header = toBase64Url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
  const payload = toBase64Url(JSON.stringify(claims));
  const signingInput = new TextEncoder().encode(`${header}.${payload}`);
  const sigBuf = await crypto.subtle.sign({ name: 'RSASSA-PKCS1-v1_5' }, privateKey, signingInput);
  const token = `${header}.${payload}.${toBase64Url(new Uint8Array(sigBuf))}`;
  return { token, jwk: exportedPub };
}

describe('Direct Gmail / Firebase ID Token Verification', () => {
  const now = 1_800_000_000;

  it('verifies a valid RS256 Firebase ID token and normalizes Gmail address', async () => {
    const { token, jwk } = await createTestRs256Token({
      iss: 'https://securetoken.google.com/flatos-aa660',
      aud: 'flatos-aa660',
      sub: 'uid-admin-1',
      email: 'FardinAlFahim96@gmail.com',
      email_verified: true,
      name: 'Shrabon Owner',
      iat: now - 30,
      exp: now + 3600,
    });

    const verified = await verifyGoogleOrFirebaseIdToken(token, {
      overrideJwks: [jwk],
      nowSeconds: now,
      projectId: 'flatos-aa660',
    });

    expect(verified.email).toBe('fardinalfahim96@gmail.com');
    expect(verified.sub).toBe('uid-admin-1');
  });

  it('rejects expired tokens, unverified emails, wrong audience, and tampered signatures', async () => {
    const { token: expiredTok, jwk } = await createTestRs256Token({
      iss: 'https://securetoken.google.com/flatos-aa660',
      aud: 'flatos-aa660',
      sub: 'uid-1',
      email: 'fardinalfahim96@gmail.com',
      email_verified: true,
      exp: now - 10,
    });
    await expect(
      verifyGoogleOrFirebaseIdToken(expiredTok, { overrideJwks: [jwk], nowSeconds: now })
    ).rejects.toThrow(/expired/i);

    const { token: unverifiedTok, jwk: jwk2 } = await createTestRs256Token({
      iss: 'https://securetoken.google.com/flatos-aa660',
      aud: 'flatos-aa660',
      sub: 'uid-2',
      email: 'fardinalfahim96@gmail.com',
      email_verified: false,
      exp: now + 600,
    });
    await expect(
      verifyGoogleOrFirebaseIdToken(unverifiedTok, { overrideJwks: [jwk2], nowSeconds: now })
    ).rejects.toThrow(/verified/i);

    const { token: wrongAudTok, jwk: jwk3 } = await createTestRs256Token({
      iss: 'https://securetoken.google.com/flatos-aa660',
      aud: 'attacker-project',
      sub: 'uid-3',
      email: 'fardinalfahim96@gmail.com',
      email_verified: true,
      exp: now + 600,
    });
    await expect(
      verifyGoogleOrFirebaseIdToken(wrongAudTok, { overrideJwks: [jwk3], nowSeconds: now })
    ).rejects.toThrow(/audience/i);

    const parts = expiredTok.split('.');
    const tamperedPayload = toBase64Url(
      JSON.stringify({
        iss: 'https://securetoken.google.com/flatos-aa660',
        aud: 'flatos-aa660',
        sub: 'uid-1',
        email: 'fardinalfahim96@gmail.com',
        email_verified: true,
        exp: now + 9999,
      })
    );
    await expect(
      verifyGoogleOrFirebaseIdToken(`${parts[0]}.${tamperedPayload}.${parts[2]}`, {
        overrideJwks: [jwk],
        nowSeconds: now,
      })
    ).rejects.toThrow(/signature/i);
  });
});
