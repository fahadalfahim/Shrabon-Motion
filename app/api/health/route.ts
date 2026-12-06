import { NextResponse } from 'next/server';
import { dbQuery, isDatabaseReady } from '@/lib/db/postgres';

export async function GET() {
  const dbConfigured = await isDatabaseReady();
  let dbConnected = false;

  if (dbConfigured) {
    try {
      await dbQuery('SELECT 1');
      dbConnected = true;
    } catch {
      dbConnected = false;
    }
  }

  return NextResponse.json(
    {
      ok: dbConnected,
      service: 'Ventures Travel',
      database: {
        configured: dbConfigured,
        connected: dbConnected,
      },
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  );
}
