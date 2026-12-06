import { NextResponse } from 'next/server';
import { dbQuery, isDatabaseReady } from '@/lib/db/postgres';
import { getNotificationProviderStatus } from '@/modules/notifications/dispatcher';

export async function GET() {
  const dbConfigured = await isDatabaseReady();
  let dbConnected = false;
  let dbError: string | null = null;

  if (dbConfigured) {
    try {
      await dbQuery('SELECT 1');
      dbConnected = true;
    } catch (err) {
      dbError = err instanceof Error ? err.message : 'Database connection error';
    }
  }

  return NextResponse.json({
    service: 'Ventures Travel',
    database: {
      configured: dbConfigured,
      connected: dbConnected,
      error: dbError,
    },
    notifications: getNotificationProviderStatus(),
    timestamp: new Date().toISOString(),
  });
}
