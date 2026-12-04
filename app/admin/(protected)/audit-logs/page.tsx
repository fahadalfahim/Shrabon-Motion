'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalSelect } from '@/components/glass/CrystalInput';

interface AuditRow {
  id: string;
  actor_name: string | null;
  actor_type: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  after_state: Record<string, unknown> | null;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [entityType, setEntityType] = useState('all');

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/audit-logs?entityType=${entityType}`);
    if (res.ok) {
      const json = (await res.json()) as { logs: AuditRow[] };
      setLogs(json.logs);
    }
  }, [entityType]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System Audit Trail</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Immutable log of bookings, availability blocks, payments, CMS edits, and staff sign-ins.
        </p>
      </div>

      <CrystalCard elevated className="p-4 max-w-xs">
        <CrystalField label="Entity Filter">
          <CrystalSelect value={entityType} onChange={(e) => setEntityType(e.target.value)}>
            <option value="all">All Entities</option>
            <option value="bookings">Bookings</option>
            <option value="vehicles">Vehicles</option>
            <option value="vehicle_availability_blocks">Vehicle Blocks</option>
            <option value="fleet_availability_blocks">Fleet Blocks</option>
            <option value="payments">Payments</option>
            <option value="website_content">CMS Content</option>
            <option value="profiles">Auth &amp; Staff</option>
          </CrystalSelect>
        </CrystalField>
      </CrystalCard>

      <div className="space-y-2">
        {logs.map((l) => (
          <CrystalCard key={l.id} className="p-3.5 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CrystalBadge tone="neutral">{l.actor_type.toUpperCase()}</CrystalBadge>
                <span className="font-mono font-bold">{l.action}</span>
                <span className="text-[var(--text-muted)]">
                  {l.entity_type} {l.actor_name ? `by ${l.actor_name}` : ''}
                </span>
              </div>
              <span className="text-[var(--text-muted)]">
                {new Date(l.created_at).toLocaleString()}
              </span>
            </div>
            {l.after_state ? (
              <pre className="text-[11px] text-[var(--text-secondary)] overflow-x-auto">
                {JSON.stringify(l.after_state)}
              </pre>
            ) : null}
          </CrystalCard>
        ))}
      </div>
    </div>
  );
}
