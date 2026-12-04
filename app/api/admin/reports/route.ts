import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { getAdminDashboardAnalytics } from '@/modules/reports/service';

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession('reports.read');
    const sp = req.nextUrl.searchParams;
    const data = await getAdminDashboardAnalytics(
      sp.get('from') || undefined,
      sp.get('to') || undefined
    );
    return NextResponse.json(data);
  } catch (err) {
    return apiError(err);
  }
}
