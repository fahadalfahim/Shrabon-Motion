'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard, CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect } from '@/components/glass/CrystalInput';
import { PaymentMethodBrandBadge } from '@/components/payments/PaymentMethodIcons';
import type { PaymentMethod } from '@/types';

interface PaymentRow {
  id: string;
  booking_id: string;
  booking_code: string;
  customer_name: string;
  payment_category: string;
  method: PaymentMethod;
  amount_bdt: string;
  status: string;
  receipt_number: string;
  reference_number: string | null;
  paid_at: string;
}

interface RefundRow {
  id: string;
  booking_code: string;
  receipt_number: string;
  amount_bdt: string;
  refund_type: string;
  method: string;
  reason: string;
  processed_at: string;
}

export default function AdminPaymentsPage() {
  const { toast } = useApp();
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [refunds, setRefunds] = useState<RefundRow[]>([]);
  const [refundTarget, setRefundTarget] = useState<PaymentRow | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundType, setRefundType] = useState<'security_deposit_return' | 'booking_cancellation' | 'overpayment' | 'adjustment'>('security_deposit_return');
  const [refundReason, setRefundReason] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/payments');
    if (res.ok) {
      const json = (await res.json()) as { payments: PaymentRow[]; refunds: RefundRow[] };
      setPayments(json.payments);
      setRefunds(json.refunds);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    const res = await fetch('/api/admin/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'refund',
        paymentId: refundTarget.id,
        amountBdt: Number(refundAmount),
        refundType,
        method: refundTarget.method,
        reason: refundReason,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ title: 'Refund Rejected', description: data.error, variant: 'error' });
      return;
    }
    toast({ title: 'Refund Processed', variant: 'success' });
    setRefundTarget(null);
    setRefundReason('');
    await load();
  };

  const handleVerify = async (paymentId: string, approve: boolean) => {
    if (verifyingId) return;
    setVerifyingId(paymentId);
    try {
      const res = await fetch('/api/admin/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          paymentId,
          approve,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          title: 'Verification Failed',
          description: data.error || 'Could not update payment status.',
          variant: 'error',
        });
        return;
      }
      toast({
        title: approve ? 'Payment Verified & Credited' : 'Payment Marked Rejected',
        variant: approve ? 'success' : 'default',
      });
      await load();
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments &amp; Security Deposit Ledger</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Cash, bKash, Nagad, Rocket, Bank Transfer, and verified gateway records. Security deposits are segregated from rental revenue.
        </p>
      </div>

      <CrystalCard elevated className="p-5 space-y-3">
        <h2 className="text-base font-semibold">Payment Transactions ({payments.length})</h2>
        {payments.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No payments recorded yet. Record payments from Bookings.</p>
        ) : (
          <div className="space-y-2.5">
            {payments.map((p) => (
              <div
                key={p.id}
                className="glass-surface rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold">{p.receipt_number}</span>
                    <CrystalBadge tone={p.payment_category === 'security_deposit' ? 'info' : 'success'}>
                      {p.payment_category.replace('_', ' ').toUpperCase()}
                    </CrystalBadge>
                    <PaymentMethodBrandBadge method={p.method} />
                    <CrystalBadge
                      tone={
                        p.status === 'pending'
                          ? 'warning'
                          : p.status === 'failed'
                            ? 'danger'
                            : p.status === 'refunded'
                              ? 'neutral'
                              : 'success'
                      }
                    >
                      {p.status.toUpperCase()}
                    </CrystalBadge>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {p.booking_code} • {p.customer_name} {p.reference_number ? `• Ref: ${p.reference_number}` : ''}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {new Date(p.paid_at).toLocaleString()} • Status: {p.status}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="text-lg font-bold">৳{Number(p.amount_bdt).toLocaleString()}</div>
                  {p.status === 'pending' ? (
                    <>
                      <CrystalButton
                        size="sm"
                        variant="primary"
                        disabled={verifyingId === p.id}
                        loading={verifyingId === p.id}
                        onClick={() => handleVerify(p.id, true)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify &amp; Credit</span>
                      </CrystalButton>
                      <CrystalButton
                        size="sm"
                        variant="destructive"
                        disabled={verifyingId === p.id}
                        onClick={() => handleVerify(p.id, false)}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </CrystalButton>
                    </>
                  ) : null}
                  {p.status === 'completed' ? (
                    <CrystalButton
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRefundTarget(p);
                        setRefundAmount(String(p.amount_bdt));
                        setRefundType(
                          p.payment_category === 'security_deposit'
                            ? 'security_deposit_return'
                            : 'booking_cancellation'
                        );
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Refund</span>
                    </CrystalButton>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CrystalCard>

      {refunds.length > 0 ? (
        <CrystalCard className="p-5 space-y-3">
          <h2 className="text-base font-semibold">Refund Ledger ({refunds.length})</h2>
          <div className="space-y-2">
            {refunds.map((r) => (
              <div key={r.id} className="glass-surface rounded-xl p-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold">
                    {r.booking_code} ({r.receipt_number}) — {r.refund_type.replace('_', ' ')}
                  </div>
                  <div className="text-[var(--text-muted)]">{r.reason}</div>
                </div>
                <div className="font-bold">-৳{Number(r.amount_bdt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </CrystalCard>
      ) : null}

      <CrystalModal
        open={refundTarget !== null}
        onClose={() => setRefundTarget(null)}
        title={`Process Refund — ${refundTarget?.receipt_number}`}
      >
        <form onSubmit={handleRefund} className="space-y-4">
          <CrystalField label="Refund Type">
            <CrystalSelect
              value={refundType}
              onChange={(e) => setRefundType(e.target.value as typeof refundType)}
            >
              <option value="security_deposit_return">Security Deposit Return</option>
              <option value="booking_cancellation">Booking Cancellation</option>
              <option value="overpayment">Overpayment</option>
              <option value="adjustment">Adjustment</option>
            </CrystalSelect>
          </CrystalField>
          <CrystalField label="Amount (BDT ৳) *">
            <CrystalInput
              type="number"
              min="1"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              required
            />
          </CrystalField>
          <CrystalField label="Reason *">
            <CrystalInput
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="e.g. Clean post-return inspection completed"
              required
            />
          </CrystalField>
          <div className="flex justify-end gap-2">
            <CrystalButton type="button" variant="outline" onClick={() => setRefundTarget(null)}>
              Cancel
            </CrystalButton>
            <CrystalButton type="submit" variant="primary">
              Confirm Refund
            </CrystalButton>
          </div>
        </form>
      </CrystalModal>
    </div>
  );
}
