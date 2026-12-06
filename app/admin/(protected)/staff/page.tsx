'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect } from '@/components/glass/CrystalInput';

interface StaffRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  role_name: string;
  role_slug: string;
  last_login_at: string | null;
}

interface RoleRow {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export default function AdminStaffPage() {
  const { toast } = useApp();
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [open, setOpen] = useState(false);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [password, setPassword] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/staff');
    if (res.ok) {
      const json = (await res.json()) as { staff: StaffRow[]; roles: RoleRow[] };
      setStaff(json.staff);
      setRoles(json.roles);
      if (!roleId && json.roles[0]) setRoleId(json.roles[0].id);
    }
  }, [roleId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, fullName, phone, roleId, password }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Error', description: data.error, variant: 'error' });
      return;
    }
    toast({ title: 'Staff Account Created', variant: 'success' });
    setOpen(false);
    setEmail('');
    setFullName('');
    setPassword('');
    await load();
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
    await load();
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staff &amp; RBAC Permissions</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Manage authorized Ventures Travel operations personnel and least-privilege roles.
          </p>
        </div>
        <CrystalButton variant="primary" onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Add Staff User</span>
        </CrystalButton>
      </div>

      <div className="space-y-2.5">
        {staff.map((s) => (
          <CrystalCard key={s.id} elevated className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{s.full_name}</span>
                <CrystalBadge tone={s.is_active ? 'success' : 'danger'}>
                  {s.is_active ? 'ACTIVE' : 'DISABLED'}
                </CrystalBadge>
                <CrystalBadge tone="info">{s.role_name}</CrystalBadge>
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">{s.email}</div>
            </div>
            <CrystalButton size="sm" variant="outline" onClick={() => toggleActive(s)}>
              {s.is_active ? 'Deactivate' : 'Activate'}
            </CrystalButton>
          </CrystalCard>
        ))}
      </div>

      <CrystalModal open={open} onClose={() => setOpen(false)} title="Create Staff Member">
        <form onSubmit={handleAdd} className="space-y-4">
          <CrystalField label="Full Name *">
            <CrystalInput value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </CrystalField>
          <CrystalField label="Email *">
            <CrystalInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </CrystalField>
          <CrystalField label="Phone">
            <CrystalInput value={phone} onChange={(e) => setPhone(e.target.value)} />
          </CrystalField>
          <CrystalField label="Role">
            <CrystalSelect value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </CrystalSelect>
          </CrystalField>
          <CrystalField label="Initial Password (min 10 chars) *">
            <CrystalInput
              type="password"
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </CrystalField>
          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary">
              Create Staff
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
