import { NextResponse } from 'next/server';
import { DatabaseConfigurationError } from '@/lib/db/postgres';

export function apiError(err: unknown, fallbackStatus = 400) {
  if (err instanceof DatabaseConfigurationError) {
    return NextResponse.json(
      { error: err.message, code: 'DATABASE_UNCONFIGURED' },
      { status: 503 }
    );
  }

  const msg = err instanceof Error ? err.message : 'Unexpected server error';
  if (msg === 'UNAUTHORIZED') {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (msg === 'FORBIDDEN') {
    return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
  }
  if (msg.includes('SHRABON_UNAVAILABLE:')) {
    return NextResponse.json(
      { error: msg.split('SHRABON_UNAVAILABLE:')[1].trim(), code: 'UNAVAILABLE' },
      { status: 409 }
    );
  }
  if (msg.includes('SHRABON_BOOKING_CONFLICT:')) {
    return NextResponse.json(
      { error: msg.split('SHRABON_BOOKING_CONFLICT:')[1].trim(), code: 'BOOKING_CONFLICT' },
      { status: 409 }
    );
  }
  if (msg.includes('SHRABON_NOT_FOUND:')) {
    return NextResponse.json(
      { error: msg.split('SHRABON_NOT_FOUND:')[1].trim(), code: 'NOT_FOUND' },
      { status: 404 }
    );
  }

  return NextResponse.json({ error: msg }, { status: fallbackStatus });
}
