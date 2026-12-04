import { NextResponse } from 'next/server';
import { dbQuery, isDatabaseConfigured } from '@/lib/db/postgres';
import { getNotificationProviderStatus } from '@/modules/notifications/dispatcher';

export async function GET() {
  const dbConfigured = isDatabaseConfigured();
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
    service: 'Shrabon Motion',
    database: {
      configured: dbConfigured,
      connected: dbConnected,
      error: dbError,
    },
    notifications: getNotificationProviderStatus(),
    timestamp: new Date().toISOString(),
  });
}
