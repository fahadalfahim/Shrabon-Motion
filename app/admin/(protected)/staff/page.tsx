'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, KeyRound, MailCheck, Plus, ShieldAlert, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect } from '@/components/glass/CrystalInput';
import type { AdminUserSession } from '@/types';

interface StaffRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  has_password?: boolean;
  role_id: string;
  role_name: string;
  role_slug: string;
  last_login_at: string | null;
}

interface RoleRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

export default function AdminStaffPage() {
  const { toast } = useApp();
  const [currentUser, setCurrentUser] = useState<AdminUserSession | null>(null);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);

  const [addOpen, setAddOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [password, setPassword] = useState('');
  const [addSubmitting, setAddSubmitting] = useState(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferMode, setTransferMode] = useState<'transfer_and_revoke' | 'delegate_co_admin'>(
    'transfer_and_revoke'
  );
  const [targetEmail, setTargetEmail] = useState('');
  const [confirmTargetEmail, setConfirmTargetEmail] = useState('');
  const [targetFullName, setTargetFullName] = useState('');
  const [targetPhone, setTargetPhone] = useState('');
  const [confirmedTransfer, setConfirmedTransfer] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferSubmitting, setTransferSubmitting] = useState(false);

  const load = useCallback(async () => {
    const [staffRes, meRes] = await Promise.all([
      fetch('/api/admin/staff'),
      fetch('/api/admin/auth/me'),
    ]);
    if (meRes.ok) {
      const meJson = (await meRes.json()) as { user: AdminUserSession | null };
      setCurrentUser(meJson.user);
    }
    if (staffRes.ok) {
      const json = (await staffRes.json()) as { staff: StaffRow[]; roles: RoleRow[] };
      setStaff(json.staff);
      setRoles(json.roles);
      setRoleId((prev) => prev || json.roles[0]?.id || '');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addSubmitting) return;
    setAddSubmitting(true);
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          fullName,
          phone,
          roleId,
          password: password.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ title: 'Unable to Authorize Account', description: data.error, variant: 'error' });
        return;
      }
      toast({
        title: 'Gmail Account Authorized',
        description: `${email.trim().toLowerCase()} can now sign in via Continue with Gmail.`,
        variant: 'success',
      });
      setAddOpen(false);
      setEmail('');
      setFullName('');
      setPhone('');
      setPassword('');
      await load();
    } finally {
      setAddSubmitting(false);
    }
  };

  const toggleActive = async (s: StaffRow) => {
    const res = await fetch('/api/admin/staff', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s.id, is_active: !s.is_active }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Blocked', description: data.error, variant: 'error' });
      return;
    }
    toast({
      title: s.is_active ? 'Access Revoked' : 'Access Restored',
      description: `${s.email} is now ${s.is_active ? 'disabled' : 'active'}.`,
      variant: 'success',
    });
    await load();
  };

  const changeRole = async (s: StaffRow, nextRoleId: string) => {
    const res = await fetch('/api/admin/staff', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s.id, role_id: nextRoleId }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Role Change Blocked', description: data.error, variant: 'error' });
      return;
    }
    toast({ title: 'Role Updated', description: 'Active sessions with old role permissions were invalidated.', variant: 'success' });
    await load();
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (transferSubmitting) return;
    setTransferError(null);

    if (targetEmail.trim().toLowerCase() !== confirmTargetEmail.trim().toLowerCase()) {
      setTransferError('Gmail addresses do not match. Check both fields carefully.');
      return;
    }
    if (!confirmedTransfer) {
      setTransferError('Please confirm the authorization checkbox before proceeding.');
      return;
    }

    setTransferSubmitting(true);
    try {
      const res = await fetch('/api/admin/staff/transfer-super', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetEmail,
          confirmTargetEmail,
          targetFullName: targetFullName.trim() || undefined,
          targetPhone: targetPhone.trim() || undefined,
          mode: transferMode,
          confirmed: true,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        transferredTo?: string;
        revokedActor?: boolean;
      };
      if (!res.ok) {
        setTransferError(data.error || 'Unable to complete Super Admin transfer.');
        return;
      }

      if (data.revokedActor) {
        toast({
          title: 'Super Admin Control Transferred',
          description: `${data.transferredTo} now holds full Super Admin control. Signing out...`,
          variant: 'success',
        });
        window.location.replace('/admin/login');
        return;
      }

      toast({
        title: 'Co-Super Admin Authorized',
        description: `${data.transferredTo} can now sign in with Gmail for full Super Admin access.`,
        variant: 'success',
      });
      setTransferOpen(false);
      setTargetEmail('');
      setConfirmTargetEmail('');
      setTargetFullName('');
      setTargetPhone('');
      setConfirmedTransfer(false);
      await load();
    } catch {
      setTransferError('Network error while contacting admin security endpoint.');
    } finally {
      setTransferSubmitting(false);
    }
  };

  const isSuperAdmin = currentUser?.role_slug === 'super_admin';
  const activeSuperAdmins = staff.filter((s) => s.role_slug === 'super_admin' && s.is_active);

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Super Admin &amp; Gmail Access Control</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Transfer Super Admin ownership to another Gmail, authorize operators, and revoke stale sessions instantly.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isSuperAdmin ? (
            <CrystalButton
              variant="primary"
              onClick={() => {
                setTransferError(null);
                setConfirmedTransfer(false);
                setTransferOpen(true);
              }}
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Transfer Super Control</span>
            </CrystalButton>
          ) : null}
          <CrystalButton variant="outline" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Add Gmail / Staff</span>
          </CrystalButton>
        </div>
      </div>

      {/* Super Admin Control Highlight Card */}
      <CrystalCard elevated className="p-5 space-y-3 border-[var(--glass-border-strong)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <ShieldCheck className="w-4 h-4 text-[var(--status-success-text)]" />
              <span>Super Admin Gmail Ownership &amp; Delegation</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              Need someone else to manage Ventures Travel using their own Gmail? Transfer full Super Admin control to
              their Gmail (and revoke yours), or authorize them as a temporary Co-Super Admin and revoke them anytime in
              one click.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="text-[var(--text-muted)]">Active Super Admin Gmails:</span>
              {activeSuperAdmins.map((sa) => (
                <CrystalBadge key={sa.id} tone="success">
                  {sa.email}
                </CrystalBadge>
              ))}
            </div>
          </div>
          {isSuperAdmin ? (
            <CrystalButton
              variant="primary"
              size="sm"
              className="shrink-0"
              onClick={() => {
                setTransferError(null);
                setConfirmedTransfer(false);
                setTransferOpen(true);
              }}
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Transfer / Share Super Access</span>
            </CrystalButton>
          ) : null}
        </div>
      </CrystalCard>

      {/* Staff & Gmail Directory */}
      <div className="space-y-2.5">
        {staff.map((s) => {
          const isSelf = currentUser?.id === s.id;
          return (
            <CrystalCard
              key={s.id}
              elevated
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{s.full_name}</span>
                  {isSelf ? (
                    <CrystalBadge tone="warning">
                      <UserCheck className="w-3 h-3 mr-1" />
                      YOU
                    </CrystalBadge>
                  ) : null}
                  <CrystalBadge tone={s.is_active ? 'success' : 'danger'}>
                    {s.is_active ? 'ACTIVE' : 'REVOKED'}
                  </CrystalBadge>
                  <CrystalBadge tone="info">{s.role_name}</CrystalBadge>
                  <CrystalBadge tone="neutral">
                    {s.has_password ? (
                      <span className="inline-flex items-center gap-1">
                        <KeyRound className="w-3 h-3" /> Gmail + Backup Pass
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <MailCheck className="w-3 h-3" /> Gmail Sign-In Only
                      </span>
                    )}
                  </CrystalBadge>
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {s.email}
                  {s.phone ? ` • ${s.phone}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isSuperAdmin && !isSelf && roles.length > 0 ? (
                  <div className="w-44">
                    <CrystalSelect
                      value={s.role_id}
                      aria-label={`Role for ${s.email}`}
                      onChange={(e) => changeRole(s, e.target.value)}
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </CrystalSelect>
                  </div>
                ) : null}
                <CrystalButton
                  size="sm"
                  variant={s.is_active ? 'outline' : 'primary'}
                  disabled={isSelf && s.is_active}
                  onClick={() => toggleActive(s)}
                >
                  {s.is_active ? 'Revoke Access' : 'Restore Access'}
                </CrystalButton>
              </div>
            </CrystalCard>
          );
        })}
      </div>

      {/* Super Admin Transfer / Delegation Modal */}
      <CrystalModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Transfer Super Admin Control"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTransferMode('transfer_and_revoke')}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                transferMode === 'transfer_and_revoke'
                  ? 'glass-surface-elevated border-[var(--glass-border-strong)]'
                  : 'glass-interactive border-[var(--glass-border)] opacity-80'
              }`}
            >
              <div className="text-xs font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-[var(--status-warning-text)]" />
                <span>Full Transfer (Revoke Current)</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                Moves Super Admin ownership to the new Gmail, immediately signs you out, and revokes{' '}
                <span className="font-mono">{currentUser?.email}</span>.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTransferMode('delegate_co_admin')}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                transferMode === 'delegate_co_admin'
                  ? 'glass-surface-elevated border-[var(--glass-border-strong)]'
                  : 'glass-interactive border-[var(--glass-border)] opacity-80'
              }`}
            >
              <div className="text-xs font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-success-text)]" />
                <span>Authorize Co-Super Admin</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                Grants full Super Admin access to the new Gmail while keeping your current Gmail active (revocable anytime).
              </p>
            </button>
          </div>

          <CrystalField label="Target Super Admin Gmail *" hint="Person will sign in using this Gmail via Continue with Gmail">
            <CrystalInput
              type="email"
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              placeholder="newadmin@gmail.com"
              required
            />
          </CrystalField>

          <CrystalField label="Confirm Target Gmail *">
            <CrystalInput
              type="email"
              value={confirmTargetEmail}
              onChange={(e) => setConfirmTargetEmail(e.target.value)}
              placeholder="Re-enter exact Gmail address"
              required
            />
          </CrystalField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CrystalField label="Operator Name (Optional)">
              <CrystalInput
                value={targetFullName}
                onChange={(e) => setTargetFullName(e.target.value)}
                placeholder="e.g. Tariq Operations"
              />
            </CrystalField>
            <CrystalField label="Mobile / WhatsApp (Optional)">
              <CrystalInput
                value={targetPhone}
                onChange={(e) => setTargetPhone(e.target.value)}
                placeholder="+8801..."
              />
            </CrystalField>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={confirmedTransfer}
              onChange={(e) => setConfirmedTransfer(e.target.checked)}
              className="mt-0.5 shrink-0"
              required
            />
            <span>
              I confirm this Gmail belongs to a trusted operator and understand they will receive full Super Admin access immediately.
            </span>
          </label>

          {transferError ? (
            <div
              role="alert"
              style={{
                backgroundColor: 'var(--status-danger-bg)',
                borderColor: 'var(--status-danger-border)',
                color: 'var(--status-danger-text)',
              }}
              className="rounded-xl border p-3 text-xs leading-relaxed"
            >
              {transferError}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <CrystalButton type="button" variant="outline" onClick={() => setTransferOpen(false)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary" loading={transferSubmitting}>
              {transferMode === 'transfer_and_revoke'
                ? 'Transfer & Revoke My Gmail'
                : 'Grant Co-Super Admin Access'}
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>

      {/* Add Staff / Operator Modal */}
      <CrystalModal open={addOpen} onClose={() => setAddOpen(false)} title="Authorize Admin / Staff Gmail">
        <form onSubmit={handleAdd} className="space-y-4">
          <CrystalField label="Full Name *">
            <CrystalInput value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </CrystalField>
          <CrystalField label="Gmail / Email *" hint="They can sign in directly with Continue with Gmail">
            <CrystalInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </CrystalField>
          <CrystalField label="Phone">
            <CrystalInput value={phone} onChange={(e) => setPhone(e.target.value)} />
          </CrystalField>
          <CrystalField label="Role">
            <CrystalSelect value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              {roles
                .filter((r) => isSuperAdmin || r.slug !== 'super_admin')
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </CrystalSelect>
          </CrystalField>
          <CrystalField
            label="Backup Password (Optional)"
            hint="Leave blank for Gmail-only OAuth sign-in (recommended), or set min 10 chars"
          >
            <CrystalInput
              type="password"
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Optional backup password"
            />
          </CrystalField>
          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary" loading={addSubmitting}>
              Authorize Gmail
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
