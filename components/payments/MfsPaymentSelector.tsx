'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Banknote, CheckCircle2, Smartphone } from 'lucide-react';
import { CrystalField, CrystalInput } from '@/components/glass/CrystalInput';
import {
  BkashLogo,
  MFS_PROVIDER_INFO,
  NagadLogo,
  RocketLogo,
} from '@/components/payments/PaymentMethodIcons';

export type SelectedCheckoutMethod = 'pay_later' | 'bkash' | 'nagad' | 'rocket';

export function MfsPaymentSelector({
  method,
  onMethodChange,
  senderPhone,
  onSenderPhoneChange,
  transactionId,
  onTransactionIdChange,
  amountBdt,
  onAmountBdtChange,
  paymentCategory,
  onPaymentCategoryChange,
  suggestedRentalBdt,
  suggestedDepositBdt,
  locale = 'en',
  allowPayLater = true,
}: {
  method: SelectedCheckoutMethod;
  onMethodChange: (m: SelectedCheckoutMethod) => void;
  senderPhone: string;
  onSenderPhoneChange: (v: string) => void;
  transactionId: string;
  onTransactionIdChange: (v: string) => void;
  amountBdt: string;
  onAmountBdtChange: (v: string) => void;
  paymentCategory: 'rental' | 'security_deposit';
  onPaymentCategoryChange: (c: 'rental' | 'security_deposit') => void;
  suggestedRentalBdt: number;
  suggestedDepositBdt: number;
  locale?: 'en' | 'bn';
  allowPayLater?: boolean;
}) {
  const options: Array<{
    id: SelectedCheckoutMethod;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    accent?: string;
  }> = [
    ...(allowPayLater
      ? [
          {
            id: 'pay_later' as const,
            title: locale === 'bn' ? 'হ্যান্ডওভারে নগদ / পেমেন্ট' : 'Cash / Pay on Handover',
            subtitle: locale === 'bn' ? 'গাড়ি হস্তান্তরের সময় পরিশোধ' : 'Confirm request first, pay at handover',
            icon: (
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl glass-surface-elevated shrink-0">
                <Banknote className="w-5 h-5" />
              </span>
            ),
          },
        ]
      : []),
    {
      id: 'bkash',
      title: 'bKash',
      subtitle: locale === 'bn' ? 'মার্চেন্ট / পার্সোনাল *247#' : 'Instant MFS (*247#)',
      icon: <BkashLogo iconOnly />,
      accent: MFS_PROVIDER_INFO.bkash.accentBorder,
    },
    {
      id: 'nagad',
      title: 'Nagad',
      subtitle: locale === 'bn' ? 'মার্চেন্ট / পার্সোনাল *167#' : 'Instant MFS (*167#)',
      icon: <NagadLogo iconOnly />,
      accent: MFS_PROVIDER_INFO.nagad.accentBorder,
    },
    {
      id: 'rocket',
      title: 'Rocket',
      subtitle: locale === 'bn' ? 'DBBL রকেট *322#' : 'DBBL Mobile (*322#)',
      icon: <RocketLogo iconOnly />,
      accent: MFS_PROVIDER_INFO.rocket.accentBorder,
    },
  ];

  const activeMfs =
    method === 'bkash' || method === 'nagad' || method === 'rocket'
      ? MFS_PROVIDER_INFO[method]
      : null;

  return (
    <div className="space-y-4">
      <div className={`grid grid-cols-1 ${allowPayLater ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2.5`}>
        {options.map((opt) => {
          const selected = method === opt.id;
          return (
            <motion.button
              key={opt.id}
              type="button"
              whileHover={{ y: -3, scale: 1.015 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onClick={() => onMethodChange(opt.id)}
              style={{
                borderColor: selected ? opt.accent || 'var(--glass-border-strong)' : 'var(--glass-border)',
                boxShadow: selected
                  ? `0 0 0 1px ${opt.accent || 'var(--glass-border-strong)'}, var(--glass-shadow-sm)`
                  : 'var(--glass-shadow-sm)',
                backdropFilter: 'none',
                WebkitBackdropFilter: 'none',
              }}
              className={`crystal-sheen text-left rounded-2xl border p-3.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                selected ? 'glass-surface-elevated' : 'glass-surface'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {opt.icon}
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{opt.title}</div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">{opt.subtitle}</div>
                </div>
              </div>
              {selected ? (
                <motion.span
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="shrink-0 text-emerald-400"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </motion.span>
              ) : null}
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {activeMfs ? (
          <motion.div
            key={method}
            initial={{ opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            style={{
              borderColor: activeMfs.accentBorder,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 10px 28px ${activeMfs.accentGlow}`,
              backdropFilter: 'none',
              WebkitBackdropFilter: 'none',
            }}
            className="glass-surface-elevated rounded-2xl border p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--glass-border-subtle)]">
              <div className="space-y-0.5">
                <div className="text-xs font-bold">
                  {locale === 'bn' ? activeMfs.labelBn : activeMfs.label}
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {locale === 'bn' ? 'অ্যাকাউন্ট নম্বর:' : 'Account Number:'}{' '}
                  <span className="font-mono font-bold text-[var(--text-primary)]">
                    {activeMfs.accountNo}
                  </span>{' '}
                  • <span className="text-[11px] text-[var(--text-muted)]">{activeMfs.accountType}</span>
                </div>
              </div>
              <span className="skeuo-bezel px-2.5 py-1 rounded-full text-[11px] font-mono">
                Dial {activeMfs.ussd}
              </span>
            </div>

            {/* Category + Preset Amount Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl p-1 skeuo-bezel gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onPaymentCategoryChange('rental');
                    if (suggestedRentalBdt > 0) onAmountBdtChange(String(suggestedRentalBdt));
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    paymentCategory === 'rental'
                      ? 'skeuo-dial'
                      : 'text-[var(--skeuo-bezel-muted)]'
                  }`}
                >
                  {locale === 'bn' ? 'ভাড়া পেমেন্ট' : 'Rental Fee'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPaymentCategoryChange('security_deposit');
                    if (suggestedDepositBdt > 0) onAmountBdtChange(String(suggestedDepositBdt));
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    paymentCategory === 'security_deposit'
                      ? 'skeuo-dial'
                      : 'text-[var(--skeuo-bezel-muted)]'
                  }`}
                >
                  {locale === 'bn' ? 'সিকিউরিটি ডিপোজিট' : 'Security Deposit'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Advance ৳1,000', val: 1000 },
                  ...(suggestedRentalBdt > 0
                    ? [{ label: `Full ৳${suggestedRentalBdt.toLocaleString()}`, val: suggestedRentalBdt }]
                    : []),
                ].map((preset) => (
                  <motion.button
                    key={preset.label}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onAmountBdtChange(String(preset.val))}
                    className="glass-interactive px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer"
                  >
                    {preset.label}
                  </motion.button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <CrystalField label={locale === 'bn' ? 'প্রেরকের নম্বর *' : 'Sender Mobile *'}>
                <div className="relative">
                  <Smartphone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <CrystalInput
                    value={senderPhone}
                    onChange={(e) => onSenderPhoneChange(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="pl-9"
                    required
                  />
                </div>
              </CrystalField>
              <CrystalField label={locale === 'bn' ? 'ট্রানজ্যাকশন আইডি (TrxID) *' : 'Transaction ID (TrxID) *'}>
                <CrystalInput
                  value={transactionId}
                  onChange={(e) => onTransactionIdChange(e.target.value.toUpperCase())}
                  placeholder={method === 'bkash' ? 'e.g. BL93X8K21P' : 'e.g. TXN8829104'}
                  className="uppercase font-mono"
                  required
                />
              </CrystalField>
              <CrystalField label={locale === 'bn' ? 'পরিমাণ (BDT ৳) *' : 'Amount Paid (৳) *'}>
                <CrystalInput
                  type="number"
                  min="1"
                  value={amountBdt}
                  onChange={(e) => onAmountBdtChange(e.target.value)}
                  required
                />
              </CrystalField>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
