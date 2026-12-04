'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect } from '@/components/glass/CrystalInput';
import type { Vehicle } from '@/types';

interface MaintRow {
  id: string;
  vehicle_name_en: string;
  registration_number: string;
  maintenance_type: string;
  title: string;
  start_datetime: string;
  end_datetime: string | null;
  is_completed: boolean;
  cost_bdt: string;
  workshop_name: string | null;
}

export default function AdminMaintenancePage() {
  const { toast } = useApp();
  const [records, setRecords] = useState<MaintRow[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [open, setOpen] = useState(false);

  const [vehicleId, setVehicleId] = useState('');
  const [maintenanceType, setMaintenanceType] = useState('scheduled_service');
  const [title, setTitle] = useState('');
  const [startDt, setStartDt] = useState(() => new Date().toISOString().slice(0, 16));
  const [endDt, setEndDt] = useState(() =>
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [costBdt, setCostBdt] = useState('0');
  const [workshopName, setWorkshopName] = useState('');

  const load = useCallback(async () => {
    const [mRes, vRes] = await Promise.all([fetch('/api/admin/maintenance'), fetch('/api/cars')]);
    if (mRes.ok) {
      const mJson = (await mRes.json()) as { records: MaintRow[] };
      setRecords(mJson.records);
    }
    if (vRes.ok) {
      const vJson = (await vRes.json()) as { vehicles: Vehicle[] };
      setVehicles(vJson.vehicles);
      if (!vehicleId && vJson.vehicles[0]) setVehicleId(vJson.vehicles[0].id);
    }
  }, [vehicleId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/maintenance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vehicleId,
        maintenanceType,
        title,
        startDatetime: new Date(startDt).toISOString(),
        endDatetime: endDt ? new Date(endDt).toISOString() : null,
        costBdt: Number(costBdt),
        workshopName: workshopName || undefined,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Maintenance Conflict', description: data.error, variant: 'error' });
      return;
    }
    toast({ title: 'Maintenance Scheduled & Availability Blocked', variant: 'success' });
    setOpen(false);
    setTitle('');
    await load();
  };

  const handleComplete = async (id: string) => {
    const res = await fetch('/api/admin/maintenance', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maintenanceId: id }),
    });
    if (res.ok) {
      toast({ title: 'Maintenance Completed & Availability Restored', variant: 'success' });
      await load();
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Maintenance &amp; Downtime</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Scheduling maintenance automatically creates a vehicle availability block and checks confirmed booking conflicts.
          </p>
        </div>
        <CrystalButton variant="primary" onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Schedule Maintenance</span>
        </CrystalButton>
      </div>

      <div className="space-y-2.5">
        {records.length === 0 ? (
          <CrystalCard className="p-6 text-xs text-[var(--text-muted)]">No maintenance records logged yet.</CrystalCard>
        ) : (
          records.map((r) => (
            <CrystalCard key={r.id} elevated className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CrystalBadge tone={r.is_completed ? 'success' : 'warning'}>
                    {r.is_completed ? 'COMPLETED' : 'IN SERVICE / BLOCKED'}
                  </CrystalBadge>
                  <span className="font-semibold">
                    {r.vehicle_name_en} ({r.registration_number})
                  </span>
                </div>
                <div className="font-medium mt-1">{r.title}</div>
                <div className="text-xs text-[var(--text-muted)]">
                  {new Date(r.start_datetime).toLocaleString()} • Cost: ৳
                  {Number(r.cost_bdt).toLocaleString()} {r.workshop_name ? `• ${r.workshop_name}` : ''}
                </div>
              </div>
              {!r.is_completed ? (
                <CrystalButton size="sm" variant="primary" onClick={() => handleComplete(r.id)}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Complete</span>
                </CrystalButton>
              ) : null}
            </CrystalCard>
          ))
        )}
      </div>

      <CrystalModal open={open} onClose={() => setOpen(false)} title="Schedule Vehicle Maintenance">
        <form onSubmit={handleSubmit} className="space-y-4">
          <CrystalField label="Vehicle">
            <CrystalSelect value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name_en} ({v.registration_number})
                </option>
              ))}
            </CrystalSelect>
          </CrystalField>
          <CrystalField label="Type">
            <CrystalSelect value={maintenanceType} onChange={(e) => setMaintenanceType(e.target.value)}>
              <option value="scheduled_service">Scheduled Servicing</option>
              <option value="unscheduled_repair">Unscheduled Repair</option>
              <option value="inspection">Safety Inspection</option>
              <option value="tire_brake">Tires &amp; Brakes</option>
              <option value="bodywork">Bodywork &amp; Detailing</option>
            </CrystalSelect>
          </CrystalField>
          <CrystalField label="Work Title *">
            <CrystalInput value={title} onChange={(e) => setTitle(e.target.value)} required />
          </CrystalField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CrystalField label="Start">
              <CrystalInput
                type="datetime-local"
                value={startDt}
                onChange={(e) => setStartDt(e.target.value)}
                required
              />
            </CrystalField>
            <CrystalField label="Estimated Completion">
              <CrystalInput
                type="datetime-local"
                value={endDt}
                onChange={(e) => setEndDt(e.target.value)}
              />
            </CrystalField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <CrystalField label="Estimated Cost (৳)">
              <CrystalInput type="number" min="0" value={costBdt} onChange={(e) => setCostBdt(e.target.value)} />
            </CrystalField>
            <CrystalField label="Workshop">
              <CrystalInput value={workshopName} onChange={(e) => setWorkshopName(e.target.value)} />
            </CrystalField>
          </div>
          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary">
              Schedule &amp; Block Vehicle
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
