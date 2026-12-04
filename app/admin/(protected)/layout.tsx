import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { AdminShell } from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  let unreadCount = 0;
  try {
    const res = await dbQuery<{ cnt: number }>(
      `SELECT COUNT(*)::integer AS cnt FROM notifications WHERE recipient_profile_id = $1 AND is_read = false`,
      [session.id]
    );
    unreadCount = res.rows[0]?.cnt ?? 0;
  } catch {
    unreadCount = 0;
  }

  return (
    <AdminShell user={session} unreadNotifications={unreadCount}>
      {children}
    </AdminShell>
  );
}
