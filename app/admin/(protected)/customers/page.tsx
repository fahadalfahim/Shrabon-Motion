'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Archive, Edit3, Search } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalTextarea } from '@/components/glass/CrystalInput';

interface CustomerRow {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  driving_license_number: string | null;
  address: string | null;
  notes: string | null;
  is_archived: boolean;
  booking_count: number;
  total_paid_bdt: number;
}

export default function AdminCustomersPage() {
  const { toast } = useApp();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [notes, setNotes] = useState('');
  const [address, setAddress] = useState('');

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/customers?search=${encodeURIComponent(search)}`);
    if (res.ok) {
      const json = (await res.json()) as { customers: CustomerRow[] };
      setCustomers(json.customers);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch('/api/admin/customers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editing.id, notes, address }),
    });
    if (res.ok) {
      toast({ title: 'Customer Updated', variant: 'success' });
      setEditing(null);
      await load();
    }
  };

  const handleArchive = async (c: CustomerRow) => {
    await fetch('/api/admin/customers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: c.id, is_archived: !c.is_archived }),
    });
    toast({ title: 'Customer Archived', variant: 'success' });
    await load();
  };

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Guest Customer Directory</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Guest profiles matched automatically by normalized phone number — zero login accounts.
        </p>
      </div>

      <CrystalCard elevated className="p-4">
        <CrystalField label="Search Name or Mobile Number">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <CrystalInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="+88017..."
              className="pl-10"
            />
          </div>
        </CrystalField>
      </CrystalCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {customers.length === 0 ? (
          <CrystalCard className="p-6 text-sm text-[var(--text-muted)]">No customers recorded yet.</CrystalCard>
        ) : (
          customers.map((c) => (
            <CrystalCard key={c.id} elevated className="p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">{c.full_name}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">{c.phone}</p>
                  {c.email ? <p className="text-xs text-[var(--text-muted)]">{c.email}</p> : null}
                </div>
                <CrystalBadge tone="info">{c.booking_count} Bookings</CrystalBadge>
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Total Rental Paid: <strong>৳{Number(c.total_paid_bdt).toLocaleString()}</strong>
              </div>
              {c.notes ? (
                <p className="glass-surface rounded-xl p-2.5 text-xs text-[var(--text-secondary)]">
                  {c.notes}
                </p>
              ) : null}
              <div className="flex gap-2 pt-2 border-t border-[var(--glass-border-subtle)]">
                <CrystalButton
                  size="sm"
                  onClick={() => {
                    setEditing(c);
                    setNotes(c.notes || '');
                    setAddress(c.address || '');
                  }}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Notes</span>
                </CrystalButton>
                <CrystalButton size="sm" variant="outline" onClick={() => handleArchive(c)}>
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archive</span>
                </CrystalButton>
              </div>
            </CrystalCard>
          ))
        )}
      </div>

      <CrystalModal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={`Edit Customer — ${editing?.full_name}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <CrystalField label="Address">
            <CrystalInput value={address} onChange={(e) => setAddress(e.target.value)} />
          </CrystalField>
          <CrystalField label="Internal Staff Notes">
            <CrystalTextarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </CrystalField>
          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary">
              Save Customer
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
