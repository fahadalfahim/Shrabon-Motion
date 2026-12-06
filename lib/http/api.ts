import { RequestTooLarge } from './body';
import { NextResponse } from 'next/server';
import { DatabaseConfigurationError } from '@/lib/db/postgres';

export function apiError(err: unknown, fallbackStatus = 400) {
  if (err instanceof RequestTooLarge) {
    return NextResponse.json({ error: 'Request exceeds the size limit.' }, { status: 413 });
  }
  if (err instanceof SyntaxError) {
    return NextResponse.json({ error: 'Invalid request format.' }, { status: 400 });
  }
  if (err instanceof DatabaseConfigurationError) {
    return NextResponse.json(
      { error: 'Service temporarily unavailable.', code: 'DATABASE_UNCONFIGURED' },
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
      { error: 'Vehicle unavailable for the selected dates.', code: 'UNAVAILABLE' },
      { status: 409 }
    );
  }
  if (msg.includes('SHRABON_BOOKING_CONFLICT:')) {
    return NextResponse.json(
      { error: 'Booking conflicts with the current schedule.', code: 'BOOKING_CONFLICT' },
      { status: 409 }
    );
  }
  if (msg.includes('SHRABON_NOT_FOUND:')) {
    return NextResponse.json(
      { error: 'The requested record could not be found.', code: 'NOT_FOUND' },
      { status: 404 }
    );
  }
  if (msg.startsWith('SHRABON_CONFLICT:')) {
    return NextResponse.json(
      { error: msg.slice('SHRABON_CONFLICT:'.length).trim(), code: 'CONFLICT' },
      { status: 409 }
    );
  }
  if (msg.startsWith('SHRABON_BAD_REQUEST:')) {
    return NextResponse.json(
      { error: msg.slice('SHRABON_BAD_REQUEST:'.length).trim(), code: 'BAD_REQUEST' },
      { status: 400 }
    );
  }

  return NextResponse.json({ error: fallbackStatus >= 500 ? 'Service temporarily unavailable.' : 'Unable to complete this request. Check your details and try again.' }, { status: fallbackStatus });
}
