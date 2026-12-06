import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-session';

export async function GET() {
  const session = await getAdminSession();
  const headers = {
    'Cache-Control': 'private, no-store, no-cache, must-revalidate',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
  };
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401, headers });
  }
  return NextResponse.json({ user: session }, { headers });
}
