'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect } from '@/components/glass/CrystalInput';
import type { Vehicle } from '@/types';

interface ExpenseRow {
  id: string;
  vehicle_name_en: string | null;
  category: string;
  title: string;
  amount_bdt: string;
  expense_date: string;
  vendor: string | null;
}

export default function AdminExpensesPage() {
  const { toast } = useApp();
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [open, setOpen] = useState(false);

  const [vehicleId, setVehicleId] = useState('');
  const [category, setCategory] = useState('fuel');
  const [title, setTitle] = useState('');
  const [amountBdt, setAmountBdt] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vendor, setVendor] = useState('');

  const load = useCallback(async () => {
    const [eRes, vRes] = await Promise.all([fetch('/api/admin/expenses'), fetch('/api/cars')]);
    if (eRes.ok) {
      const json = (await eRes.json()) as { expenses: ExpenseRow[] };
      setExpenses(json.expenses);
    }
    if (vRes.ok) {
      const vJson = (await vRes.json()) as { vehicles: Vehicle[] };
      setVehicles(vJson.vehicles);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vehicleId: vehicleId || null,
        category,
        title,
        amountBdt: Number(amountBdt),
        expenseDate,
        vendor: vendor || undefined,
      }),
    });
    if (res.ok) {
      toast({ title: 'Expense Recorded', variant: 'success' });
      setOpen(false);
      setTitle('');
      setAmountBdt('');
      await load();
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Operating Expenses</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Fuel, repairs, servicing, cleaning, insurance, registration, and driver allowances.
          </p>
        </div>
        <CrystalButton variant="primary" onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Add Expense</span>
        </CrystalButton>
      </div>

      <CrystalCard elevated className="p-5 space-y-2.5">
        {expenses.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No operating expenses recorded yet.</p>
        ) : (
          expenses.map((e) => (
            <div key={e.id} className="glass-surface rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
              <div>
                <div className="flex items-center gap-2">
                  <CrystalBadge tone="neutral">{e.category.replace('_', ' ').toUpperCase()}</CrystalBadge>
                  <span className="font-semibold">{e.title}</span>
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  {e.vehicle_name_en || 'General Fleet'} • {e.expense_date.slice(0, 10)}{' '}
                  {e.vendor ? `• ${e.vendor}` : ''}
                </div>
              </div>
              <div className="text-base font-bold">৳{Number(e.amount_bdt).toLocaleString()}</div>
            </div>
          ))
        )}
      </CrystalCard>

      <CrystalModal open={open} onClose={() => setOpen(false)} title="Record Operating Expense">
        <form onSubmit={handleSubmit} className="space-y-4">
          <CrystalField label="Vehicle (Optional)">
            <CrystalSelect value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              <option value="">General Fleet Overhead</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name_en}
                </option>
              ))}
            </CrystalSelect>
          </CrystalField>
          <CrystalField label="Category">
            <CrystalSelect value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="fuel">Fuel</option>
              <option value="repairs">Repairs</option>
              <option value="servicing">Servicing</option>
              <option value="cleaning">Cleaning</option>
              <option value="insurance">Insurance</option>
              <option value="registration">Registration</option>
              <option value="driver_cost">Driver Cost</option>
              <option value="other">Other</option>
            </CrystalSelect>
          </CrystalField>
          <CrystalField label="Title *">
            <CrystalInput value={title} onChange={(e) => setTitle(e.target.value)} required />
          </CrystalField>
          <div className="grid grid-cols-2 gap-3">
            <CrystalField label="Amount (BDT ৳) *">
              <CrystalInput
                type="number"
                min="0"
                value={amountBdt}
                onChange={(e) => setAmountBdt(e.target.value)}
                required
              />
            </CrystalField>
            <CrystalField label="Expense Date *">
              <CrystalInput
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </CrystalField>
          </div>
          <CrystalField label="Vendor / Workshop">
            <CrystalInput value={vendor} onChange={(e) => setVendor(e.target.value)} />
          </CrystalField>
          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary">
              Save Expense
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
