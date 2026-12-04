import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession('audit.read');
    const entityType = req.nextUrl.searchParams.get('entityType');
    const res = await dbQuery(
      `SELECT al.*, p.full_name AS actor_name
       FROM audit_logs al
       LEFT JOIN profiles p ON p.id = al.actor_id
       WHERE ($1::text IS NULL OR al.entity_type = $1::text)
       ORDER BY al.created_at DESC
       LIMIT 250`,
      [entityType && entityType !== 'all' ? entityType : null]
    );
    return NextResponse.json({ logs: res.rows });
  } catch (err) {
    return apiError(err);
  }
}
