'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Send } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { trackEvent } from '@/lib/analytics/gtag';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { CrystalButton } from '@/components/glass/CrystalButton';
import {
  MfsPaymentSelector,
  type SelectedCheckoutMethod,
} from '@/components/payments/MfsPaymentSelector';

export function GuestPaymentSubmitCard({
  token,
  bookingCode,
  balanceDueBdt,
  securityDepositBdt,
  bookingStatus,
}: {
  token: string;
  bookingCode: string;
  balanceDueBdt: number;
  securityDepositBdt: number;
  bookingStatus?: string;
}) {
  const { locale, toast } = useApp();
  const router = useRouter();

  const [method, setMethod] = useState<'bkash' | 'nagad' | 'rocket'>('bkash');
  const [paymentCategory, setPaymentCategory] = useState<'rental' | 'security_deposit'>(
    balanceDueBdt > 0 ? 'rental' : 'security_deposit'
  );
  const [senderPhone, setSenderPhone] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [amountBdt, setAmountBdt] = useState(() =>
    String(Math.max(500, balanceDueBdt > 0 ? balanceDueBdt : securityDepositBdt || 1000))
  );
  const [submitting, setSubmitting] = useState(false);
  const [companyWebsite, setCompanyWebsite] = useState('');

  if (bookingStatus === 'cancelled' || bookingStatus === 'rejected') {
    return null;
  }

  const handleMethodChange = (next: SelectedCheckoutMethod) => {
    if (next === 'bkash' || next === 'nagad' || next === 'rocket') {
      setMethod(next);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const numericAmount = Number(amountBdt);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast({
        title: locale === 'bn' ? 'সঠিক পরিমাণ দিন' : 'Invalid Amount',
        description: locale === 'bn' ? 'অনুগ্রহ করে ১ টাকার বেশি লিখুন।' : 'Please enter a valid BDT amount.',
        variant: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/bookings/track/${encodeURIComponent(token)}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method,
          paymentCategory,
          amountBdt: numericAmount,
          senderPhone: senderPhone.trim(),
          transactionId: transactionId.trim(),
          companyWebsite: companyWebsite || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string; receiptNumber?: string };
      if (!res.ok) {
        toast({
          title: locale === 'bn' ? 'পেমেন্ট জমা ব্যর্থ হয়েছে' : 'Payment Submission Failed',
          description: data.error || 'Could not submit payment details.',
          variant: 'error',
        });
        return;
      }

      setTransactionId('');
      trackEvent('submit_mfs_payment', {
        method,
        payment_category: paymentCategory,
        value: numericAmount,
        currency: 'BDT',
      });
      toast({
        title: locale === 'bn' ? 'পেমেন্ট তথ্য জমা হয়েছে' : 'MFS Payment Submitted',
        description:
          locale === 'bn'
            ? `রসিদ ${data.receiptNumber || ''} যাচাইয়ের জন্য পাঠানো হয়েছে।`
            : `Receipt ${data.receiptNumber || ''} queued for admin verification.`,
        variant: 'success',
      });
      router.refresh();
    } catch {
      toast({
        title: 'Network Error',
        description: 'Could not submit payment right now. Please try again.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CrystalCard elevated className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">
            {locale === 'bn'
              ? 'অনলাইন MFS পেমেন্ট জমা দিন (বিকাশ / নগদ / রকেট)'
              : 'Pay Online via bKash, Nagad, or Rocket'}
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {locale === 'bn'
              ? 'টাকা পাঠিয়ে আপনার TrxID ও প্রেরকের নম্বর লিখুন — অ্যাডমিন যাচাই করে ব্যালেন্স আপডেট করবেন।'
              : 'Send your rental advance, balance, or security deposit and enter the TrxID for verification.'}
          </p>
        </div>
        <CrystalBadge tone="info">{bookingCode}</CrystalBadge>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="mfs-company-website">Website</label>
          <input
            id="mfs-company-website"
            name="companyWebsite"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={companyWebsite}
            onChange={(e) => setCompanyWebsite(e.target.value)}
          />
        </div>
        <MfsPaymentSelector
          method={method}
          onMethodChange={handleMethodChange}
          senderPhone={senderPhone}
          onSenderPhoneChange={setSenderPhone}
          transactionId={transactionId}
          onTransactionIdChange={setTransactionId}
          amountBdt={amountBdt}
          onAmountBdtChange={setAmountBdt}
          paymentCategory={paymentCategory}
          onPaymentCategoryChange={setPaymentCategory}
          suggestedRentalBdt={Math.max(0, balanceDueBdt)}
          suggestedDepositBdt={Math.max(0, securityDepositBdt)}
          locale={locale}
          allowPayLater={false}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--glass-border-subtle)]">
          <div className="text-xs text-[var(--text-muted)]">
            {balanceDueBdt > 0
              ? `Outstanding rental balance: ৳${balanceDueBdt.toLocaleString()}`
              : `Security deposit target: ৳${securityDepositBdt.toLocaleString()}`}
          </div>
          <CrystalButton type="submit" variant="primary" loading={submitting} disabled={submitting}>
            <Send className="w-4 h-4" />
            <span>
              {locale === 'bn' ? 'পেমেন্ট যাচাইয়ের জন্য পাঠান' : 'Submit MFS Payment'}
            </span>
          </CrystalButton>
        </div>
      </form>
    </CrystalCard>
  );
}
