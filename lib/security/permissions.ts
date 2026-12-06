import type { AdminUserSession } from '@/types';

export function hasPermission(
  user: Pick<AdminUserSession, 'role_slug' | 'permissions'>,
  permission: string,
): boolean {
  return (
    user.role_slug === 'super_admin' || user.permissions.includes(permission)
  );
}
