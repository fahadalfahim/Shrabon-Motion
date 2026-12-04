'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Archive, Edit3, Plus, Upload } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import {
  CrystalField,
  CrystalInput,
  CrystalSelect,
  CrystalTextarea,
} from '@/components/glass/CrystalInput';
import type { Vehicle } from '@/types';

const EMPTY_FORM = {
  id: undefined as string | undefined,
  slug: '',
  name_en: '',
  name_bn: '',
  brand: 'Toyota',
  model: '',
  year: 2022,
  category: 'sedan' as Vehicle['category'],
  registration_number: '',
  transmission: 'cvt' as Vehicle['transmission'],
  fuel_type: 'hybrid' as Vehicle['fuel_type'],
  seats: 4,
  luggage_capacity: 3,
  base_daily_rate_bdt: 5000,
  weekly_rate_bdt: 32000,
  monthly_rate_bdt: 120000,
  extra_day_rate_bdt: 4800,
  extra_hour_rate_bdt: 600,
  security_deposit_bdt: 10000,
  delivery_charge_bdt: 800,
  late_fee_per_hour_bdt: 750,
  chauffeur_available: true,
  self_drive_available: false,
  operational_status: 'available' as Vehicle['operational_status'],
  is_featured: true,
  featured_order: 1,
  description_en: '',
  description_bn: '',
  insurance_expiry: '',
  registration_expiry: '',
  fitness_expiry: '',
  image_urls: ['/images/cars/axio-main.webp'],
};

export default function AdminCarsPage() {
  const { toast } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/cars?includeArchived=${includeArchived}`);
      if (res.ok) {
        const data = (await res.json()) as { vehicles: Vehicle[] };
        setVehicles(data.vehicles);
      }
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (v: Vehicle) => {
    setForm({
      id: v.id,
      slug: v.slug,
      name_en: v.name_en,
      name_bn: v.name_bn,
      brand: v.brand,
      model: v.model,
      year: v.year,
      category: v.category,
      registration_number: v.registration_number,
      transmission: v.transmission,
      fuel_type: v.fuel_type,
      seats: v.seats,
      luggage_capacity: v.luggage_capacity,
      base_daily_rate_bdt: v.base_daily_rate_bdt,
      weekly_rate_bdt: v.weekly_rate_bdt || 0,
      monthly_rate_bdt: v.monthly_rate_bdt || 0,
      extra_day_rate_bdt: v.extra_day_rate_bdt || 0,
      extra_hour_rate_bdt: v.extra_hour_rate_bdt || 0,
      security_deposit_bdt: v.security_deposit_bdt,
      delivery_charge_bdt: v.delivery_charge_bdt,
      late_fee_per_hour_bdt: v.late_fee_per_hour_bdt,
      chauffeur_available: v.chauffeur_available,
      self_drive_available: v.self_drive_available,
      operational_status: v.operational_status,
      is_featured: v.is_featured,
      featured_order: v.featured_order,
      description_en: v.description_en || '',
      description_bn: v.description_bn || '',
      insurance_expiry: v.insurance_expiry ? v.insurance_expiry.slice(0, 10) : '',
      registration_expiry: v.registration_expiry ? v.registration_expiry.slice(0, 10) : '',
      fitness_expiry: v.fitness_expiry ? v.fitness_expiry.slice(0, 10) : '',
      image_urls: v.images?.length ? v.images.map((i) => i.url) : ['/images/cars/axio-main.webp'],
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'vehicles');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast({ title: 'Upload Failed', description: data.error, variant: 'error' });
        return;
      }
      setForm((prev) => ({ ...prev, image_urls: [...prev.image_urls, data.url!] }));
      toast({ title: 'Image Added', variant: 'success' });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/cars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          insurance_expiry: form.insurance_expiry || null,
          registration_expiry: form.registration_expiry || null,
          fitness_expiry: form.fitness_expiry || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ title: 'Save Failed', description: data.error, variant: 'error' });
        return;
      }
      toast({ title: form.id ? 'Vehicle Updated' : 'Vehicle Added', variant: 'success' });
      setModalOpen(false);
      await loadVehicles();
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (v: Vehicle) => {
    const res = await fetch('/api/cars', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...v,
        operational_status: v.operational_status === 'archived' ? 'available' : 'archived',
      }),
    });
    if (res.ok) {
      toast({
        title: v.operational_status === 'archived' ? 'Vehicle Restored' : 'Vehicle Archived',
        variant: 'success',
      });
      await loadVehicles();
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Fleet &amp; Vehicles</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Manage vehicle pricing, documents, studio photography, and archival status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="glass-surface min-h-[42px] px-3 rounded-xl flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            <span>Show Archived</span>
          </label>
          <CrystalButton variant="primary" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            <span>Add Vehicle</span>
          </CrystalButton>
        </div>
      </div>

      {loading ? (
        <CrystalCard className="p-6 text-sm text-[var(--text-muted)]">Loading fleet...</CrystalCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {vehicles.map((v) => (
            <CrystalCard key={v.id} elevated className="overflow-hidden flex flex-col">
              <div className="aspect-video w-full relative bg-black/40">
                <img
                  src={v.images?.[0]?.url || '/images/cars/axio-main.webp'}
                  alt={v.name_en}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 right-3">
                  <CrystalBadge tone={v.effective_status === 'available' ? 'success' : 'warning'}>
                    {v.effective_status}
                  </CrystalBadge>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold">{v.name_en}</h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        {v.registration_number} • {v.category.toUpperCase()} • {v.year}
                      </p>
                    </div>
                    <div className="text-right font-bold">
                      ৳{v.base_daily_rate_bdt.toLocaleString()}
                      <span className="block text-[10px] font-normal text-[var(--text-muted)]">/day</span>
                    </div>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Deposit: ৳{v.security_deposit_bdt.toLocaleString()} • Delivery: ৳
                    {v.delivery_charge_bdt.toLocaleString()}
                  </div>
                  {v.insurance_expiry ? (
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Insurance exp: {v.insurance_expiry.slice(0, 10)}
                    </div>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--glass-border-subtle)]">
                  <CrystalButton type="button" size="sm" onClick={() => openEdit(v)}>
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </CrystalButton>
                  <CrystalButton
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleArchive(v)}
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{v.operational_status === 'archived' ? 'Restore' : 'Archive'}</span>
                  </CrystalButton>
                </div>
              </div>
            </CrystalCard>
          ))}
        </div>
      )}

      <CrystalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit Vehicle — ${form.name_en}` : 'Add New Fleet Vehicle'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CrystalField label="English Name *">
              <CrystalInput
                value={form.name_en}
                onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                required
              />
            </CrystalField>
            <CrystalField label="Bangla Name *">
              <CrystalInput
                value={form.name_bn}
                onChange={(e) => setForm({ ...form, name_bn: e.target.value })}
                required
              />
            </CrystalField>
            <CrystalField label="URL Slug *">
              <CrystalInput
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="toyota-axio-2023"
                required
              />
            </CrystalField>
            <CrystalField label="Registration Number *">
              <CrystalInput
                value={form.registration_number}
                onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                placeholder="DM-GA-40-1122"
                required
              />
            </CrystalField>
            <CrystalField label="Brand">
              <CrystalInput
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                required
              />
            </CrystalField>
            <CrystalField label="Model">
              <CrystalInput
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                required
              />
            </CrystalField>
            <CrystalField label="Category">
              <CrystalSelect
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as Vehicle['category'] })}
              >
                <option value="sedan">Sedan</option>
                <option value="luxury">Luxury</option>
                <option value="mpv">MPV</option>
                <option value="suv">SUV</option>
                <option value="compact">Compact</option>
                <option value="microbus">Microbus</option>
              </CrystalSelect>
            </CrystalField>
            <CrystalField label="Year">
              <CrystalInput
                type="number"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                required
              />
            </CrystalField>
            <CrystalField label="Daily Rate (৳) *">
              <CrystalInput
                type="number"
                value={form.base_daily_rate_bdt}
                onChange={(e) => setForm({ ...form, base_daily_rate_bdt: Number(e.target.value) })}
                required
              />
            </CrystalField>
            <CrystalField label="Weekly Rate (৳)">
              <CrystalInput
                type="number"
                value={form.weekly_rate_bdt}
                onChange={(e) => setForm({ ...form, weekly_rate_bdt: Number(e.target.value) })}
              />
            </CrystalField>
            <CrystalField label="Monthly Rate (৳)">
              <CrystalInput
                type="number"
                value={form.monthly_rate_bdt}
                onChange={(e) => setForm({ ...form, monthly_rate_bdt: Number(e.target.value) })}
              />
            </CrystalField>
            <CrystalField label="Security Deposit (৳)">
              <CrystalInput
                type="number"
                value={form.security_deposit_bdt}
                onChange={(e) => setForm({ ...form, security_deposit_bdt: Number(e.target.value) })}
              />
            </CrystalField>
            <CrystalField label="Delivery Charge (৳)">
              <CrystalInput
                type="number"
                value={form.delivery_charge_bdt}
                onChange={(e) => setForm({ ...form, delivery_charge_bdt: Number(e.target.value) })}
              />
            </CrystalField>
            <CrystalField label="Late Fee / Hour (৳)">
              <CrystalInput
                type="number"
                value={form.late_fee_per_hour_bdt}
                onChange={(e) => setForm({ ...form, late_fee_per_hour_bdt: Number(e.target.value) })}
              />
            </CrystalField>
            <CrystalField label="Insurance Expiry">
              <CrystalInput
                type="date"
                value={form.insurance_expiry}
                onChange={(e) => setForm({ ...form, insurance_expiry: e.target.value })}
              />
            </CrystalField>
            <CrystalField label="Registration Expiry">
              <CrystalInput
                type="date"
                value={form.registration_expiry}
                onChange={(e) => setForm({ ...form, registration_expiry: e.target.value })}
              />
            </CrystalField>
          </div>

          <CrystalField label="English Description">
            <CrystalTextarea
              value={form.description_en}
              onChange={(e) => setForm({ ...form, description_en: e.target.value })}
            />
          </CrystalField>

          <div className="space-y-2">
            <div className="text-xs font-medium uppercase text-[var(--text-secondary)]">
              Vehicle Images ({form.image_urls.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {form.image_urls.map((u, idx) => (
                <div key={idx} className="relative w-24 aspect-video rounded-lg overflow-hidden border border-[var(--glass-border)]">
                  <img src={u} alt="Vehicle" className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
            <label className="glass-interactive min-h-[42px] px-3.5 rounded-xl inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <CrystalButton type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary" loading={saving}>
              {form.id ? 'Save Changes' : 'Create Vehicle'}
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
