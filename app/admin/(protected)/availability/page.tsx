'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, GlobeLock, ShieldAlert, Unlock } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect } from '@/components/glass/CrystalInput';
import type { AvailabilityBlock, Vehicle } from '@/types';

interface CalendarData {
  vehicleBlocks: AvailabilityBlock[];
  fleetBlocks: AvailabilityBlock[];
  bookings: Array<{
    id: string;
    booking_code: string;
    vehicle_id: string;
    vehicle_name_en: string;
    status: string;
    pickup_datetime: string;
    return_datetime: string;
    hold_active: boolean;
    customer_name: string;
  }>;
  maintenance: Array<{
    id: string;
    vehicle_id: string;
    vehicle_name_en: string;
    title: string;
    start_datetime: string;
    end_datetime: string | null;
    is_completed: boolean;
  }>;
}

export default function AdminAvailabilityPage() {
  const { toast } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [calendar, setCalendar] = useState<CalendarData>({
    vehicleBlocks: [],
    fleetBlocks: [],
    bookings: [],
    maintenance: [],
  });
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'agenda'>('month');
  const [filterVehicleId, setFilterVehicleId] = useState('all');
  const [blockModal, setBlockModal] = useState<'vehicle' | 'fleet' | null>(null);
  const [targetVehicleId, setTargetVehicleId] = useState('');
  const [startDt, setStartDt] = useState(() => new Date().toISOString().slice(0, 16));
  const [endDt, setEndDt] = useState(() =>
    new Date(Date.now() + 48 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [isIndefinite, setIsIndefinite] = useState(false);
  const [blockType, setBlockType] = useState<'unavailable_until' | 'manual_block' | 'maintenance' | 'reserved_offline'>('unavailable_until');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    const now = new Date();
    const start =
      viewMode === 'day'
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
        : viewMode === 'week'
          ? new Date(now.getTime() - 24 * 3600 * 1000)
          : new Date(now.getFullYear(), now.getMonth(), 1);
    const end =
      viewMode === 'day'
        ? new Date(start.getTime() + 24 * 3600 * 1000)
        : viewMode === 'week'
          ? new Date(start.getTime() + 8 * 24 * 3600 * 1000)
          : new Date(now.getFullYear(), now.getMonth() + 2, 0);

    const [vRes, cRes] = await Promise.all([
      fetch('/api/cars'),
      fetch(
        `/api/admin/availability/blocks?start=${encodeURIComponent(
          start.toISOString()
        )}&end=${encodeURIComponent(end.toISOString())}&vehicleId=${encodeURIComponent(filterVehicleId)}`
      ),
    ]);
    if (vRes.ok) {
      const vJson = (await vRes.json()) as { vehicles: Vehicle[] };
      setVehicles(vJson.vehicles);
      if (!targetVehicleId && vJson.vehicles[0]) {
        setTargetVehicleId(vJson.vehicles[0].id);
      }
    }
    if (cRes.ok) {
      const cJson = (await cRes.json()) as CalendarData;
      setCalendar(cJson);
    }
  }, [viewMode, filterVehicleId, targetVehicleId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockModal) return;
    setSubmitting(true);
    try {
      const payload =
        blockModal === 'vehicle'
          ? {
              scope: 'vehicle',
              vehicleId: targetVehicleId,
              startDatetime: new Date(startDt).toISOString(),
              endDatetime: isIndefinite ? null : new Date(endDt).toISOString(),
              isIndefinite,
              blockType,
              reason,
            }
          : {
              scope: 'fleet',
              startDatetime: new Date(startDt).toISOString(),
              endDatetime: isIndefinite ? null : new Date(endDt).toISOString(),
              isIndefinite,
              blockType: 'fleet_shutdown',
              reason,
            };

      const res = await fetch('/api/admin/availability/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ title: 'Block Conflict', description: json.error, variant: 'error' });
        return;
      }
      toast({
        title: blockModal === 'fleet' ? 'Global Fleet Blocked' : 'Vehicle Blocked',
        variant: 'success',
      });
      setBlockModal(null);
      setReason('');
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRelease = async (scope: 'vehicle' | 'fleet', id: string) => {
    const res = await fetch(`/api/admin/availability/blocks?scope=${scope}&id=${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      toast({ title: 'Availability Restored', variant: 'success' });
      await loadAll();
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Availability Engine &amp; Calendar</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Independent vehicle blocks, global fleet shutdowns, and conflict-checked schedules.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CrystalButton variant="secondary" onClick={() => setBlockModal('vehicle')}>
            <ShieldAlert className="w-4 h-4" />
            <span>Block Vehicle</span>
          </CrystalButton>
          <CrystalButton variant="destructive" onClick={() => setBlockModal('fleet')}>
            <GlobeLock className="w-4 h-4" />
            <span>Block Entire Fleet</span>
          </CrystalButton>
        </div>
      </div>

      {/* Controls: View Mode + Vehicle Filter */}
      <CrystalCard elevated className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['day', 'week', 'month', 'agenda'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium capitalize cursor-pointer ${
                viewMode === m ? 'glass-surface-elevated font-semibold' : 'glass-interactive'
              }`}
            >
              {m} View
            </button>
          ))}
        </div>
        <div className="w-full sm:w-64">
          <CrystalSelect value={filterVehicleId} onChange={(e) => setFilterVehicleId(e.target.value)}>
            <option value="all">All Fleet Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name_en} ({v.registration_number})
              </option>
            ))}
          </CrystalSelect>
        </div>
      </CrystalCard>

      {/* Active Global Fleet Blocks (Independent from Individual Vehicle Blocks) */}
      <CrystalCard className="p-5 space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <GlobeLock className="w-4 h-4" />
          <span>Global Fleet Blocks</span>
        </h2>
        {calendar.fleetBlocks.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No global fleet blocks in this window.</p>
        ) : (
          <div className="space-y-2">
            {calendar.fleetBlocks.map((fb) => (
              <div
                key={fb.id}
                className="glass-surface rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <CrystalBadge tone={fb.is_active ? 'danger' : 'neutral'}>
                      {fb.is_active ? 'ACTIVE FLEET BLOCK' : 'RELEASED'}
                    </CrystalBadge>
                    <span className="font-semibold">{fb.reason}</span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    From {new Date(fb.start_datetime).toLocaleString()} →{' '}
                    {fb.is_indefinite ? 'Indefinite' : new Date(fb.end_datetime!).toLocaleString()}
                  </div>
                </div>
                {fb.is_active ? (
                  <CrystalButton
                    size="sm"
                    variant="outline"
                    onClick={() => handleRelease('fleet', fb.id)}
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Restore Global Fleet</span>
                  </CrystalButton>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </CrystalCard>

      {/* Individual Vehicle Blocks */}
      <CrystalCard className="p-5 space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" />
          <span>Individual Vehicle Blocks &amp; Unavailable Ranges</span>
        </h2>
        {calendar.vehicleBlocks.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No individual vehicle blocks in this window.</p>
        ) : (
          <div className="space-y-2">
            {calendar.vehicleBlocks.map((vb) => (
              <div
                key={vb.id}
                className="glass-surface rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CrystalBadge tone={vb.is_active ? 'warning' : 'neutral'}>
                      {vb.is_active ? vb.block_type.toUpperCase() : 'RELEASED'}
                    </CrystalBadge>
                    <span className="font-semibold">{vb.vehicle_name_en}</span>
                    <span className="text-[var(--text-secondary)]">— {vb.reason}</span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    {new Date(vb.start_datetime).toLocaleString()} →{' '}
                    {vb.is_indefinite
                      ? 'Indefinite'
                      : `Available From: ${new Date(vb.end_datetime!).toLocaleString()}`}
                  </div>
                </div>
                {vb.is_active ? (
                  <CrystalButton
                    size="sm"
                    variant="outline"
                    onClick={() => handleRelease('vehicle', vb.id)}
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Restore Vehicle</span>
                  </CrystalButton>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </CrystalCard>

      {/* Active Bookings & Holds Timeline */}
      <CrystalCard className="p-5 space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Calendar className="w-4 h-4" />
          <span>Bookings &amp; Temporary Holds ({viewMode.toUpperCase()})</span>
        </h2>
        {calendar.bookings.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No active bookings or holds in this date range.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {calendar.bookings.map((b) => (
              <div key={b.id} className="glass-surface rounded-xl p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold">{b.booking_code}</span>
                  <CrystalBadge
                    tone={
                      b.status === 'confirmed' || b.status === 'active'
                        ? 'success'
                        : b.hold_active
                          ? 'warning'
                          : 'info'
                    }
                  >
                    {b.status} {b.hold_active ? '(HOLD)' : ''}
                  </CrystalBadge>
                </div>
                <div className="font-semibold text-sm">{b.vehicle_name_en}</div>
                <div className="text-[var(--text-secondary)]">Guest: {b.customer_name}</div>
                <div className="text-[var(--text-muted)]">
                  [{new Date(b.pickup_datetime).toLocaleString()} →{' '}
                  {new Date(b.return_datetime).toLocaleString()})
                </div>
              </div>
            ))}
          </div>
        )}
      </CrystalCard>

      {/* Block Modal */}
      <CrystalModal
        open={blockModal !== null}
        onClose={() => setBlockModal(null)}
        title={
          blockModal === 'fleet'
            ? 'Block Entire Fleet Availability'
            : 'Block Individual Vehicle Availability'
        }
      >
        <form onSubmit={handleCreateBlock} className="space-y-4">
          {blockModal === 'vehicle' ? (
            <>
              <CrystalField label="Select Vehicle">
                <CrystalSelect
                  value={targetVehicleId}
                  onChange={(e) => setTargetVehicleId(e.target.value)}
                  required
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name_en} ({v.registration_number})
                    </option>
                  ))}
                </CrystalSelect>
              </CrystalField>
              <CrystalField label="Block Type">
                <CrystalSelect
                  value={blockType}
                  onChange={(e) => setBlockType(e.target.value as typeof blockType)}
                >
                  <option value="unavailable_until">Unavailable Until Date/Time</option>
                  <option value="manual_block">Manual Admin Block</option>
                  <option value="maintenance">Maintenance Block</option>
                  <option value="reserved_offline">Offline Reservation</option>
                </CrystalSelect>
              </CrystalField>
            </>
          ) : null}

          <CrystalField label="Start Date & Time">
            <CrystalInput
              type="datetime-local"
              value={startDt}
              onChange={(e) => setStartDt(e.target.value)}
              required
            />
          </CrystalField>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={isIndefinite}
              onChange={(e) => setIsIndefinite(e.target.checked)}
            />
            <span>Unavailable Indefinitely (until manually restored)</span>
          </label>

          {!isIndefinite ? (
            <CrystalField label="Available From (Unavailable Until)">
              <CrystalInput
                type="datetime-local"
                value={endDt}
                onChange={(e) => setEndDt(e.target.value)}
                required
              />
            </CrystalField>
          ) : null}

          <CrystalField label="Reason *">
            <CrystalInput
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Scheduled 60,000km servicing or corporate long-term reserve"
              required
            />
          </CrystalField>

          <p className="text-[11px] text-[var(--text-muted)]">
            Confirmed bookings are protected by database checks — any overlapping confirmed booking will reject the block rather than silently overwriting it.
          </p>

          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setBlockModal(null)}>
              Cancel
            </CrystalButton>
            <CrystalButton
              type="submit"
              variant={blockModal === 'fleet' ? 'destructive' : 'primary'}
              loading={submitting}
            >
              Confirm Block
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
