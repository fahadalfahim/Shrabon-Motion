'use client';

import React, { useEffect, useState } from 'react';
import { CalendarX, RotateCcw, Search } from 'lucide-react';
import { toSafeIso } from '@/lib/date/dhaka';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalCard } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect } from '@/components/glass/CrystalInput';
import { VehicleCard } from '@/components/customer/VehicleCard';
import type { Vehicle } from '@/types';

export function FleetCatalogClient({
  initialVehicles,
  initialPickup = '',
  initialReturn = '',
  initialOnlyAvailable = false,
}: {
  initialVehicles: Vehicle[];
  initialPickup?: string;
  initialReturn?: string;
  initialOnlyAvailable?: boolean;
}) {
  const { messages } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>(initialVehicles);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [pickup, setPickup] = useState(initialPickup);
  const [ret, setRet] = useState(initialReturn);
  const [onlyAvailable, setOnlyAvailable] = useState(initialOnlyAvailable);
  const [loading, setLoading] = useState(false);

  const [filterError, setFilterError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setFilterError(false);
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (category !== 'all') qs.set('category', category);
      if (maxPrice) qs.set('maxPrice', maxPrice);
      const pIso = toSafeIso(pickup);
      const rIso = toSafeIso(ret);
      if (pIso && rIso) {
        qs.set('pickup', pIso);
        qs.set('return', rIso);
      }
      if (onlyAvailable) qs.set('onlyAvailable', 'true');
      try {
        const res = await fetch(`/api/cars?${qs}`, { signal: controller.signal });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { vehicles: Vehicle[] };
        if (!controller.signal.aborted) setVehicles(data.vehicles);
      } catch {
        if (!controller.signal.aborted) setFilterError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, category, maxPrice, pickup, ret, onlyAvailable]);

  const handleReset = () => {
    setSearch('');
    setCategory('all');
    setMaxPrice('');
    setPickup('');
    setRet('');
    setOnlyAvailable(false);
  };

  const pickupIso = toSafeIso(pickup) ?? undefined;
  const returnIso = toSafeIso(ret) ?? undefined;

  return (
    <div className="space-y-6">
      {filterError && <p role="alert">Could not refresh the fleet. Check your connection and try again.</p>}
      <CrystalCard elevated className="p-4 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <CrystalField label={messages.cars.searchPlaceholder}>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                <CrystalInput
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={messages.cars.searchPlaceholder}
                  className="pl-10"
                />
              </div>
            </CrystalField>
          </div>

          <CrystalField label={messages.cars.allCategories}>
            <CrystalSelect value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">{messages.cars.allCategories}</option>
              <option value="sedan">Sedan</option>
              <option value="luxury">Luxury Sedan</option>
              <option value="mpv">Executive MPV</option>
              <option value="suv">SUV</option>
            </CrystalSelect>
          </CrystalField>

          <CrystalField label={messages.cars.maxPrice}>
            <CrystalInput
              type="number"
              min="0"
              step="500"
              placeholder="e.g. 9000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </CrystalField>

          <CrystalField label={messages.home.pickupLabel}>
            <CrystalInput
              type="datetime-local"
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
            />
          </CrystalField>

          <CrystalField label={messages.home.returnLabel}>
            <CrystalInput
              type="datetime-local"
              value={ret}
              onChange={(e) => setRet(e.target.value)}
            />
          </CrystalField>
        </div>

        <div className="mt-4 pt-3 border-t border-[var(--glass-border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="w-4 h-4 accent-white rounded"
            />
            <span>{messages.cars.onlyAvailable}</span>
          </label>

          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-muted)]">
              {loading ? 'Refreshing...' : `${vehicles.length} vehicles`}
            </span>
            <CrystalButton type="button" size="sm" variant="outline" onClick={handleReset}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{messages.cars.resetFilters}</span>
            </CrystalButton>
          </div>
        </div>
      </CrystalCard>

      {/* Results or Exact Mandatory Empty State */}
      {vehicles.length === 0 ? (
        <CrystalCard elevated className="p-8 sm:p-12 text-center space-y-4">
          <div className="glass-surface w-14 h-14 rounded-2xl mx-auto flex items-center justify-center">
            <CalendarX className="w-6 h-6 text-[var(--status-warning-text)]" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            {messages.cars.noCarsTitle}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-lg mx-auto leading-relaxed">
            {messages.cars.noCarsSubtitle}
          </p>
          <div className="pt-2">
            <CrystalButton variant="primary" onClick={handleReset}>
              <RotateCcw className="w-4 h-4" />
              <span>{messages.cars.resetFilters}</span>
            </CrystalButton>
          </div>
        </CrystalCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {vehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              pickupParam={pickupIso}
              returnParam={returnIso}
            />
          ))}
        </div>
      )}
    </div>
  );
}
