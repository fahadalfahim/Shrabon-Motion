'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, Clock, CreditCard, FileText, Search, XCircle } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect } from '@/components/glass/CrystalInput';
import type { BookingStatus, BookingSummary, PaymentCategory, PaymentMethod } from '@/types';
import { PaymentMethodBrandBadge } from '@/components/payments/PaymentMethodIcons';

type AdminBookingRow = BookingSummary & {
  vehicle_name_en: string;
  vehicle_registration: string;
};

export default function AdminBookingsPage() {
  const { toast } = useApp();
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [paymentModal, setPaymentModal] = useState<AdminBookingRow | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payCategory, setPayCategory] = useState<PaymentCategory>('rental');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bkash');
  const [payRef, setPayRef] = useState('');

  const [reschedModal, setReschedModal] = useState<AdminBookingRow | null>(null);
  const [newPickup, setNewPickup] = useState('');
  const [newReturn, setNewReturn] = useState('');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/bookings?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { bookings: AdminBookingRow[] };
        setBookings(data.bookings);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadBookings, 200);
    return () => clearTimeout(t);
  }, [loadBookings]);

  const handleTransition = async (id: string, toStatus: BookingStatus, reason?: string) => {
    const res = await fetch(`/api/bookings/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', toStatus, reason }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Transition Blocked', description: data.error, variant: 'error' });
      return;
    }
    toast({ title: `Status Updated → ${toStatus.toUpperCase()}`, variant: 'success' });
    await loadBookings();
  };

  const handleExtendHold = async (id: string) => {
    const res = await fetch(`/api/bookings/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'extend_hold', addMinutes: 30 }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Hold Extension Failed', description: data.error, variant: 'error' });
      return;
    }
    toast({ title: 'Temporary Hold Extended +30m', variant: 'success' });
    await loadBookings();
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModal) return;
    const res = await fetch('/api/admin/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'record',
        bookingId: paymentModal.id,
        paymentCategory: payCategory,
        method: payMethod,
        amountBdt: Number(payAmount),
        referenceNumber: payRef,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Payment Failed', description: data.error, variant: 'error' });
      return;
    }
    toast({ title: 'Payment Recorded', variant: 'success' });
    setPaymentModal(null);
    setPayAmount('');
    setPayRef('');
    await loadBookings();
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedModal) return;
    const res = await fetch(`/api/bookings/${reschedModal.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reschedule',
        pickupDatetime: new Date(newPickup).toISOString(),
        returnDatetime: new Date(newReturn).toISOString(),
        reason: 'Admin rescheduled with availability revalidation',
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Reschedule Rejected', description: data.error, variant: 'error' });
      return;
    }
    toast({ title: 'Dates Rescheduled', variant: 'success' });
    setReschedModal(null);
    await loadBookings();
  };

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bookings &amp; Approvals</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Every confirmation revalidates availability inside a locked PostgreSQL transaction.
        </p>
      </div>

      <CrystalCard elevated className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div className="sm:col-span-2">
          <CrystalField label="Search Booking Code, Customer or Mobile">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <CrystalInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="SM-202612-... or customer phone"
                className="pl-10"
              />
            </div>
          </CrystalField>
        </div>
        <CrystalField label="Status Filter">
          <CrystalSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="under_review">Under Review</option>
            <option value="approved">Approved</option>
            <option value="confirmed">Confirmed</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </CrystalSelect>
        </CrystalField>
      </CrystalCard>

      {loading ? (
        <CrystalCard className="p-6 text-sm text-[var(--text-muted)]">Loading bookings...</CrystalCard>
      ) : bookings.length === 0 ? (
        <CrystalCard className="p-6 text-sm text-[var(--text-muted)]">No matching bookings found.</CrystalCard>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const tone =
              b.status === 'confirmed' || b.status === 'active' || b.status === 'completed'
                ? 'success'
                : b.status === 'rejected' || b.status === 'cancelled'
                  ? 'danger'
                  : 'warning';

            return (
              <CrystalCard key={b.id} elevated className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-base">{b.booking_code}</span>
                      <CrystalBadge tone={tone}>{b.status.toUpperCase()}</CrystalBadge>
                      {b.hold_active && b.hold_expires_at ? (
                        <CrystalBadge tone="info">
                          HOLD → {new Date(b.hold_expires_at).toLocaleTimeString()}
                        </CrystalBadge>
                      ) : null}
                    </div>
                    <div className="text-sm font-semibold mt-1">
                      {b.vehicle_name_en} ({b.vehicle_registration})
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {b.customer_name} • {b.customer_phone} • {b.pickup_location}
                      {b.dropoff_location ? ` → ${b.dropoff_location}` : ''}
                    </div>
                    {b.customer_notes ? (
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {b.customer_notes}
                      </div>
                    ) : null}
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">
                      {new Date(b.pickup_datetime).toLocaleString()} →{' '}
                      {new Date(b.return_datetime).toLocaleString()}
                    </div>
                  </div>

                  <div className="text-right space-y-0.5">
                    <div className="text-lg font-bold">
                      ৳{Number(b.final_total_bdt).toLocaleString()}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Paid: ৳{Number(b.paid_rental_bdt).toLocaleString()} | Deposit: ৳
                      {Number(b.paid_deposit_bdt).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--glass-border-subtle)]">
                  {['pending', 'under_review'].includes(b.status) ? (
                    <>
                      <CrystalButton
                        size="sm"
                        variant="primary"
                        onClick={() => handleTransition(b.id, 'confirmed', 'Confirmed by Admin')}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve &amp; Confirm</span>
                      </CrystalButton>
                      <CrystalButton size="sm" onClick={() => handleExtendHold(b.id)}>
                        <Clock className="w-3.5 h-3.5" />
                        <span>+30m Hold</span>
                      </CrystalButton>
                      <CrystalButton
                        size="sm"
                        variant="destructive"
                        onClick={() => handleTransition(b.id, 'rejected', 'Rejected by Admin')}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </CrystalButton>
                    </>
                  ) : null}

                  {b.status === 'confirmed' || b.status === 'approved' ? (
                    <CrystalButton
                      size="sm"
                      variant="primary"
                      onClick={() => handleTransition(b.id, 'active', 'Vehicle handed over')}
                    >
                      Start Rental
                    </CrystalButton>
                  ) : null}

                  {b.status === 'active' ? (
                    <CrystalButton
                      size="sm"
                      variant="primary"
                      onClick={() => handleTransition(b.id, 'completed', 'Vehicle returned cleanly')}
                    >
                      Complete Rental
                    </CrystalButton>
                  ) : null}

                  {!['completed', 'cancelled', 'rejected'].includes(b.status) ? (
                    <>
                      <CrystalButton
                        size="sm"
                        onClick={() => {
                          setReschedModal(b);
                          setNewPickup(new Date(b.pickup_datetime).toISOString().slice(0, 16));
                          setNewReturn(new Date(b.return_datetime).toISOString().slice(0, 16));
                        }}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Reschedule</span>
                      </CrystalButton>
                      <CrystalButton
                        size="sm"
                        variant="outline"
                        onClick={() => handleTransition(b.id, 'cancelled', 'Cancelled by Admin')}
                      >
                        Cancel
                      </CrystalButton>
                    </>
                  ) : null}

                  <CrystalButton
                    size="sm"
                    onClick={() => {
                      setPaymentModal(b);
                      setPayAmount(
                        String(Math.max(0, Number(b.final_total_bdt) - Number(b.paid_rental_bdt)))
                      );
                    }}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Record Payment</span>
                  </CrystalButton>

                  <a
                    href={`/api/bookings/${b.id}/invoice?type=invoice`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-interactive min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Invoice PDF</span>
                  </a>
                </div>
              </CrystalCard>
            );
          })}
        </div>
      )}

      {/* Payment Modal */}
      <CrystalModal
        open={paymentModal !== null}
        onClose={() => setPaymentModal(null)}
        title={`Record Payment — ${paymentModal?.booking_code}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <CrystalField label="Payment Category">
            <CrystalSelect
              value={payCategory}
              onChange={(e) => setPayCategory(e.target.value as PaymentCategory)}
            >
              <option value="rental">Rental Fee (Revenue)</option>
              <option value="security_deposit">Security Deposit (Tracked Separately)</option>
              <option value="late_fee">Late Return Fee</option>
              <option value="damage_charge">Damage Recovery</option>
            </CrystalSelect>
          </CrystalField>
          <CrystalField label="Payment Method">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(['bkash', 'nagad', 'rocket', 'cash', 'bank_transfer', 'card'] as const).map((methodOption) => {
                const selected = payMethod === methodOption;
                return (
                  <button
                    key={methodOption}
                    type="button"
                    onClick={() => setPayMethod(methodOption)}
                    className={`crystal-sheen rounded-xl border p-2.5 flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                      selected
                        ? 'glass-surface-elevated border-[var(--glass-border-strong)] ring-1 ring-emerald-400/50'
                        : 'glass-surface border-[var(--glass-border)] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <PaymentMethodBrandBadge method={methodOption} />
                  </button>
                );
              })}
            </div>
          </CrystalField>
          <CrystalField label="Amount (BDT ৳) *">
            <CrystalInput
              type="number"
              min="1"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              required
            />
          </CrystalField>
          <CrystalField label="Transaction / Receipt Reference">
            <CrystalInput
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="e.g. bKash / Nagad / Rocket TrxID"
            />
          </CrystalField>
          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setPaymentModal(null)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary">
              Record Payment
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>

      {/* Reschedule Modal */}
      <CrystalModal
        open={reschedModal !== null}
        onClose={() => setReschedModal(null)}
        title={`Reschedule — ${reschedModal?.booking_code}`}
      >
        <form onSubmit={handleReschedule} className="space-y-4">
          <CrystalField label="New Pickup Date & Time">
            <CrystalInput
              type="datetime-local"
              value={newPickup}
              onChange={(e) => setNewPickup(e.target.value)}
              required
            />
          </CrystalField>
          <CrystalField label="New Return Date & Time">
            <CrystalInput
              type="datetime-local"
              value={newReturn}
              onChange={(e) => setNewReturn(e.target.value)}
              required
            />
          </CrystalField>
          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setReschedModal(null)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary">
              Revalidate &amp; Save
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
