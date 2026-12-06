import crypto from 'node:crypto';
import { getRuntimeEnvVar } from '@/lib/config/runtime-env';

let devSessionSecret: string | undefined;
const DEFAULT_DEV_PEPPER = 'shrabon-dev-local-only-pepper-change-in-production';

function getPepper(): string {
  const pepper = getRuntimeEnvVar('TRACKING_TOKEN_PEPPER') || getRuntimeEnvVar('AUTH_SESSION_SECRET');
  if (!pepper) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('TRACKING_TOKEN_PEPPER or AUTH_SESSION_SECRET must be set in production.');
    }
    return DEFAULT_DEV_PEPPER;
  }
  return pepper;
}

function getAuthSecret(): string {
  const secret = getRuntimeEnvVar('AUTH_SESSION_SECRET');
  if (process.env.NODE_ENV === 'production' && (!secret || Buffer.byteLength(secret) < 32)) {
    throw new Error('Staff session signing is not configured.');
  }
  if (secret) return secret;
  devSessionSecret ??= crypto.randomBytes(32).toString('hex');
  return devSessionSecret;
}

/** Generate a 256-bit unguessable guest tracking token + its stored SHA-256 hash. */
export function generateGuestTrackingToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashTrackingToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashTrackingToken(rawToken: string): string {
  return crypto
    .createHmac('sha256', getPepper())
    .update(rawToken.trim())
    .digest('hex');
}

/** Generate a human-readable unique booking reference (never used alone for auth/tracking). */
export function generateBookingCode(): string {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SM-${ym}-${rand}`;
}

export function generateReceiptNumber(): string {
  const now = new Date();
  const ymd = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`;
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RCP-${ymd}-${rand}`;
}

export function generateAgreementNumber(): string {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AGR-${ym}-${rand}`;
}

/** Normalize Bangladeshi & international mobile numbers for customer matching. */
export function normalizeBangladeshPhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+880')) return digits;
  if (digits.startsWith('880') && digits.length >= 13) return `+${digits}`;
  if (digits.startsWith('01') && digits.length === 11) return `+88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `+880${digits}`;
  return digits;
}

/** Password hashing with random 16-byte salt (supports scrypt and PBKDF2-SHA256 for Workers Free CPU limits). */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  return `pbkdf2:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [alg, salt, originalHex] = parts;
  const original = Buffer.from(originalHex, 'hex');
  let derived: Buffer;
  if (alg === 'scrypt') {
    derived = crypto.scryptSync(password, salt, 64);
  } else if (alg === 'pbkdf2') {
    derived = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
  } else {
    return false;
  }
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export interface SignedSessionPayload {
  sub: string;
  email: string;
  role: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SignedSessionPayload, 'exp'>, ttlSeconds = 60 * 60 * 12): string {
  const fullPayload: SignedSessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SignedSessionPayload | null {
  if (token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedSessionPayload;
    if (typeof parsed.sub !== 'string' || !parsed.sub || !Number.isSafeInteger(parsed.exp) || parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Lightweight in-memory rate limiter for API routes (backed by sliding window). */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

let nextSweep = 0;

export function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  if (now >= nextSweep) {
    for (const [bucket, entry] of rateBuckets) {
      if (entry.resetAt <= now) rateBuckets.delete(bucket);
    }
    nextSweep = now + 60_000;
  }
  const current = rateBuckets.get(key);
  if (!current && rateBuckets.size >= 20_000) {
    return { allowed: false, remaining: 0, resetAt: nextSweep };
  }
  if (!current || current.resetAt <= now) {
    const next = { count: 1, resetAt: now + windowMs };
    rateBuckets.set(key, next);
    return { allowed: true, remaining: limit - 1, resetAt: next.resetAt };
  }
  if (current.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: current.resetAt };
  }
  current.count += 1;
  return { allowed: true, remaining: limit - current.count, resetAt: current.resetAt };
}
