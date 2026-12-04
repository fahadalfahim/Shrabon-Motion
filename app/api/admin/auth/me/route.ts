import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-session';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user: session });
}
