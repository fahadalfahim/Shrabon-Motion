import { NextRequest } from 'next/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { dbQuery } from '@/lib/db/postgres';
import {
  authenticateVerifiedAdminEmail,
  requireAdminSession,
} from '@/lib/auth/admin-session';
import {
  createStaffAccount,
  listStaffAndRoles,
  transferSuperAdminControl,
  updateStaffAccount,
} from '@/modules/staff/service';
import { setupTestDatabase } from './helpers/test-db';

let superAdminId = '';
let opsRoleId = '';
let superRoleId = '';

describe('Super Admin Control Transfer, Gmail Delegation & Session Security', () => {
  beforeAll(async () => {
    const setup = await setupTestDatabase();
    superAdminId = setup.adminId;
    const roleRows = await dbQuery<{ id: string; slug: string }>(
      `SELECT id, slug FROM staff_roles WHERE slug IN ('super_admin', 'operations_manager')`
    );
    superRoleId = roleRows.rows.find((r) => r.slug === 'super_admin')!.id;
    opsRoleId = roleRows.rows.find((r) => r.slug === 'operations_manager')!.id;
  });

  it('rejects Super Admin transfer from non-super-admin roles, mismatched Gmail, or self-transfer', async () => {
    const nonSuperActor = {
      id: superAdminId,
      email: 'ops@example.test',
      full_name: 'Ops Manager',
      role_slug: 'operations_manager',
      role_name: 'Operations Manager',
      permissions: ['staff.manage'],
    };

    await expect(
      transferSuperAdminControl({
        actor: nonSuperActor,
        targetEmail: 'target@gmail.com',
        confirmTargetEmail: 'target@gmail.com',
        mode: 'transfer_and_revoke',
      })
    ).rejects.toThrow('FORBIDDEN');

    const superActor = {
      id: superAdminId,
      email: 'admin@test.shrabon',
      full_name: 'Test Admin',
      role_slug: 'super_admin',
      role_name: 'Super Admin',
      permissions: ['staff.manage'],
    };

    await expect(
      transferSuperAdminControl({
        actor: superActor,
        targetEmail: 'one@gmail.com',
        confirmTargetEmail: 'two@gmail.com',
        mode: 'transfer_and_revoke',
      })
    ).rejects.toThrow(/does not match/i);

    await expect(
      transferSuperAdminControl({
        actor: superActor,
        targetEmail: 'admin@test.shrabon',
        confirmTargetEmail: 'admin@test.shrabon',
        mode: 'transfer_and_revoke',
      })
    ).rejects.toThrow(/different Gmail/i);
  });

  it('allows Gmail-only staff creation, Co-Super Admin delegation, and promotes lower-role passwordless', async () => {
    const ownerActor = {
      id: superAdminId,
      email: 'admin@test.shrabon',
      full_name: 'Test Admin',
      role_slug: 'super_admin',
      role_name: 'Super Admin',
      permissions: ['staff.manage'],
    };

    // Create Gmail-only Ops Manager without password
    const opsCreated = await createStaffAccount({
      actor: ownerActor,
      email: 'Delegate.Manager@gmail.com',
      fullName: 'Delegate Manager',
      roleId: opsRoleId,
    });
    expect(opsCreated.id).toBeTruthy();

    // Non-super-admin cannot create super_admin
    await expect(
      createStaffAccount({
        actor: { ...ownerActor, role_slug: 'operations_manager' },
        email: 'sneaky@gmail.com',
        fullName: 'Sneaky',
        roleId: superRoleId,
      })
    ).rejects.toThrow('FORBIDDEN');

    // Delegate Co-Super Admin grants full super_admin permissions & keeps owner active
    const delegated = await transferSuperAdminControl({
      actor: ownerActor,
      targetEmail: 'delegate.manager@gmail.com',
      confirmTargetEmail: 'DELEGATE.MANAGER@gmail.com',
      targetFullName: 'Promoted Partner',
      mode: 'delegate_co_admin',
    });
    expect(delegated.revokedActor).toBe(false);
    expect(delegated.transferredTo).toBe('delegate.manager@gmail.com');

    const newAuth = await authenticateVerifiedAdminEmail('delegate.manager@gmail.com');
    expect(newAuth?.session.role_slug).toBe('super_admin');
    expect(newAuth?.session.permissions).toContain('staff.manage');

    const directory = await listStaffAndRoles();
    const promoted = directory.staff.find((s) => s.email === 'delegate.manager@gmail.com');
    expect(promoted?.has_password).toBe(false);
    expect(promoted?.is_active).toBe(true);
  });

  it('transfers ownership to another Gmail, revokes old owner, blocks zero-super-admin lockout, and logs audit trail', async () => {
    const activePartner = await dbQuery<{ id: string }>(
      `SELECT id FROM profiles WHERE email = 'delegate.manager@gmail.com' LIMIT 1`
    );
    const partnerId = activePartner.rows[0].id;

    // Deactivate previous admin first so only delegate remains active, then transfer away from delegate
    await updateStaffAccount({
      actor: {
        id: partnerId,
        email: 'delegate.manager@gmail.com',
        full_name: 'Promoted Partner',
        role_slug: 'super_admin',
        role_name: 'Super Admin',
        permissions: ['staff.manage'],
      },
      targetId: superAdminId,
      isActive: false,
    });

    // Cannot deactivate last remaining active super_admin
    await expect(
      updateStaffAccount({
        actor: {
          id: partnerId,
          email: 'delegate.manager@gmail.com',
          full_name: 'Promoted Partner',
          role_slug: 'super_admin',
          role_name: 'Super Admin',
          permissions: ['staff.manage'],
        },
        targetId: partnerId,
        isActive: false,
      })
    ).rejects.toThrow(/cannot deactivate your own/i);

    const transferred = await transferSuperAdminControl({
      actor: {
        id: partnerId,
        email: 'delegate.manager@gmail.com',
        full_name: 'Promoted Partner',
        role_slug: 'super_admin',
        role_name: 'Super Admin',
        permissions: ['staff.manage'],
      },
      targetEmail: 'Final.Owner@gmail.com',
      confirmTargetEmail: 'final.owner@gmail.com',
      targetFullName: 'Final Owner',
      mode: 'transfer_and_revoke',
    });

    expect(transferred.revokedActor).toBe(true);
    expect(transferred.transferredTo).toBe('final.owner@gmail.com');

    // Old Gmail immediately loses sign-in; new Gmail immediately receives full super_admin panel access
    expect(await authenticateVerifiedAdminEmail('delegate.manager@gmail.com')).toBeNull();
    const finalAuth = await authenticateVerifiedAdminEmail('final.owner@gmail.com');
    expect(finalAuth?.session.role_slug).toBe('super_admin');
    expect(finalAuth?.session.permissions).toContain('staff.manage');

    const audit = await dbQuery<{ action: string }>(
      `SELECT action FROM audit_logs WHERE action = 'staff.super_admin_transferred' ORDER BY created_at DESC LIMIT 1`
    );
    expect(audit.rows[0]?.action).toBe('staff.super_admin_transferred');
  });

  it('clears the session cookie via /api/admin/staff/transfer-super on full transfer', async () => {
    const authMod = await import('@/lib/auth/admin-session');
    const mod = await import('@/app/api/admin/staff/transfer-super/route');
    const finalAuth = await authenticateVerifiedAdminEmail('final.owner@gmail.com');
    expect(finalAuth).not.toBeNull();

    const spy = vi.spyOn(authMod, 'requireAdminSession');
    spy.mockResolvedValueOnce({
      id: finalAuth!.session.id,
      email: 'final.owner@gmail.com',
      full_name: 'Final Owner',
      role_slug: 'operations_manager',
      role_name: 'Operations Manager',
      permissions: ['staff.manage'],
    });

    const forbiddenRes = await mod.POST(
      new NextRequest('https://app.example.test/api/admin/staff/transfer-super', {
        method: 'POST',
        body: JSON.stringify({
          targetEmail: 'other@gmail.com',
          confirmTargetEmail: 'other@gmail.com',
          mode: 'transfer_and_revoke',
          confirmed: true,
        }),
      })
    );
    expect(forbiddenRes.status).toBe(403);

    spy.mockResolvedValueOnce(finalAuth!.session);
    const okRes = await mod.POST(
      new NextRequest('https://app.example.test/api/admin/staff/transfer-super', {
        method: 'POST',
        body: JSON.stringify({
          targetEmail: 'brandnew.ceo@gmail.com',
          confirmTargetEmail: 'brandnew.ceo@gmail.com',
          targetFullName: 'Brand New CEO',
          mode: 'transfer_and_revoke',
          confirmed: true,
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as { transferredTo: string; revokedActor: boolean };
    expect(body.transferredTo).toBe('brandnew.ceo@gmail.com');
    expect(body.revokedActor).toBe(true);
    expect(okRes.headers.get('set-cookie')).toContain(`${authMod.ADMIN_SESSION_COOKIE}=;`);
    expect(okRes.headers.get('set-cookie')).toContain('Max-Age=0');

    // Old owner can no longer authenticate after full transfer
    expect(await authenticateVerifiedAdminEmail('final.owner@gmail.com')).toBeNull();
    // New owner immediately holds super_admin permissions
    const ceoAuth = await authenticateVerifiedAdminEmail('brandnew.ceo@gmail.com');
    expect(ceoAuth?.session.role_slug).toBe('super_admin');
    expect(requireAdminSession).toBeDefined();
    spy.mockRestore();
  });
});
