'use client';

import {
  MfsPaymentSelector,
  type SelectedCheckoutMethod,
} from '@/components/payments/MfsPaymentSelector';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { toSafeIso } from '@/lib/date/dhaka';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import {
  CrystalField,
  CrystalInput,
  CrystalSelect,
  CrystalTextarea,
} from '@/components/glass/CrystalInput';
import type { AvailabilityCheckResult, PriceBreakdown, Vehicle } from '@/types';

function defaultInput(hoursAhead: number): string {
  const d = new Date(Date.now() + hoursAhead * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function BookingWizardClient({
  vehicle,
  initialPickup,
  initialReturn,
  defaultPickupLocations,
  bookingSettings,
}: {
  vehicle: Vehicle;
  initialPickup?: string;
  initialReturn?: string;
  defaultPickupLocations: string[];
  bookingSettings: {
    requireEmail: boolean;
    requireDrivingLicense: boolean;
    enableCouponField: boolean;
    enableDeliveryChoice: boolean;
    enableSelfDriveOption: boolean;
  };
}) {
  const router = useRouter();
  const { locale, messages, toast } = useApp();

  const [pickup, setPickup] = useState(initialPickup || defaultInput(3));
  const [ret, setRet] = useState(initialReturn || defaultInput(27));
  const [deliveryPreference, setDeliveryPreference] = useState<
    'pickup_hub' | 'dhaka_delivery' | 'airport_pickup' | 'chauffeur_included'
  >('pickup_hub');
  const [driveMode, setDriveMode] = useState<'with_driver' | 'self_drive'>('with_driver');
  const [pickupLocation, setPickupLocation] = useState(
    defaultPickupLocations[0] || 'Banani Hub — Road 11, Dhaka'
  );
  const [dropoffLocation, setDropoffLocation] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [drivingLicenseDetails, setDrivingLicenseDetails] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [checkoutMethod, setCheckoutMethod] = useState<SelectedCheckoutMethod>('pay_later');
  const [mfsSenderPhone, setMfsSenderPhone] = useState('');
  const [mfsTransactionId, setMfsTransactionId] = useState('');
  const [mfsAmountBdt, setMfsAmountBdt] = useState('1000');
  const [mfsCategory, setMfsCategory] = useState<'rental' | 'security_deposit'>('rental');

  const [avail, setAvail] = useState<AvailabilityCheckResult | null>(null);
  const [price, setPrice] = useState<PriceBreakdown | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const name = locale === 'bn' ? vehicle.name_bn : vehicle.name_en;
  const primaryImg = vehicle.images?.[0]?.url || '/images/cars/axio-main.webp';

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const pIso = toSafeIso(pickup);
      const rIso = toSafeIso(ret);
      if (!pIso || !rIso) {
        setAvail(null);
        setPrice(null);
        return;
      }
      setChecking(true);
      try {
        const res = await fetch('/api/availability/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vehicleId: vehicle.id,
            pickupDatetime: pIso,
            returnDatetime: rIso,
            deliveryPreference,
            driveMode,
            couponCode: couponCode.trim() || null,
          }),
        });
        if (!cancelled && res.ok) {
          const data = (await res.json()) as {
            availability: AvailabilityCheckResult;
            price: PriceBreakdown | null;
          };
          setAvail(data.availability);
          setPrice(data.price);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    };
    const timer = setTimeout(check, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [vehicle.id, pickup, ret, deliveryPreference, driveMode, couponCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    const pIso = toSafeIso(pickup);
    const rIso = toSafeIso(ret);
    if (!avail?.available || !pIso || !rIso) {
      setSubmitError(avail?.reason || messages.booking.unavailableMsg);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: vehicle.id,
          pickupDatetime: pIso,
          returnDatetime: rIso,
          pickupLocation,
          dropoffLocation: dropoffLocation || undefined,
          deliveryPreference,
          driveMode,
          customerName,
          customerPhone,
          customerEmail: customerEmail || undefined,
          drivingLicenseDetails: drivingLicenseDetails || undefined,
          customerNotes: customerNotes || undefined,
          couponCode: couponCode.trim() || undefined,
          mfsPayment:
            checkoutMethod !== 'pay_later' && mfsSenderPhone.trim() && mfsTransactionId.trim()
              ? {
                  method: checkoutMethod,
                  paymentCategory: mfsCategory,
                  amountBdt: Math.max(1, Number(mfsAmountBdt) || 1000),
                  senderPhone: mfsSenderPhone.trim(),
                  transactionId: mfsTransactionId.trim(),
                }
              : undefined,
        }),
      });

      const payload = (await res.json()) as {
        error?: string;
        bookingCode?: string;
        trackingToken?: string;
      };

      if (!res.ok || !payload.bookingCode || !payload.trackingToken) {
        const msg = payload.error || 'Unable to submit booking request.';
        setSubmitError(msg);
        toast({ title: 'Booking Rejected', description: msg, variant: 'error' });
        return;
      }

      // Only transition to /booking/success after confirmed backend DB persistence
      router.push(
        `/booking/success?code=${encodeURIComponent(payload.bookingCode)}&token=${encodeURIComponent(
          payload.trackingToken
        )}`
      );
    } catch {
      setSubmitError('Network error while connecting to Shrabon Motion server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Form Steps */}
      <div className="lg:col-span-7 space-y-5 min-w-0">
        {/* Step 1: Schedule & Availability */}
        <CrystalCard elevated className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-semibold">{messages.booking.stepDates}</h2>
            <CrystalBadge tone="info">{messages.booking.guestBadge}</CrystalBadge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CrystalField label={messages.home.pickupLabel}>
              <CrystalInput
                type="datetime-local"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                required
              />
            </CrystalField>
            <CrystalField label={messages.home.returnLabel}>
              <CrystalInput
                type="datetime-local"
                value={ret}
                onChange={(e) => setRet(e.target.value)}
                required
              />
            </CrystalField>
          </div>

          {checking ? (
            <div className="text-xs text-[var(--text-muted)]">Verifying database schedule locks...</div>
          ) : avail ? (
            avail.available ? (
              <div
                style={{
                  backgroundColor: 'var(--status-success-bg)',
                  borderColor: 'var(--status-success-border)',
                  color: 'var(--status-success-text)',
                }}
                className="rounded-xl border p-3 text-xs flex items-center gap-2 font-medium"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{messages.booking.availableMsg}</span>
              </div>
            ) : (
              <div
                style={{
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger-border)',
                  color: 'var(--status-danger-text)',
                }}
                className="rounded-xl border p-3 text-xs space-y-1"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{messages.booking.unavailableMsg}</span>
                </div>
                <div>{avail.reason}</div>
              </div>
            )
          ) : null}
        </CrystalCard>

        {/* Step 2: Guest Details */}
        <CrystalCard elevated className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-semibold">{messages.booking.stepDetails}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CrystalField label={`${messages.booking.fullName} *`}>
              <CrystalInput
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Tariq Mahmud"
                required
              />
            </CrystalField>
            <CrystalField label={`${messages.booking.mobileNumber} *`}>
              <CrystalInput
                type="tel"
                inputMode="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+880 17XX-XXXXXX"
                required
              />
            </CrystalField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CrystalField label={`${messages.booking.pickupLocation} *`}>
              <CrystalInput
                list="shrabon-pickup-locations"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                required
              />
              <datalist id="shrabon-pickup-locations">
                {defaultPickupLocations.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </CrystalField>
            <CrystalField label={messages.booking.dropoffLocation}>
              <CrystalInput
                value={dropoffLocation}
                onChange={(e) => setDropoffLocation(e.target.value)}
                placeholder="Same as pickup or specify"
              />
            </CrystalField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {bookingSettings.enableDeliveryChoice ? (
              <CrystalField label={messages.booking.deliveryPreference}>
                <CrystalSelect
                  value={deliveryPreference}
                  onChange={(e) =>
                    setDeliveryPreference(e.target.value as typeof deliveryPreference)
                  }
                >
                  <option value="pickup_hub">Banani Hub Pickup (৳0)</option>
                  <option value="dhaka_delivery">
                    Dhaka City Delivery (+৳{vehicle.delivery_charge_bdt.toLocaleString()})
                  </option>
                  <option value="airport_pickup">
                    Shahjalal Airport Pickup (+৳{vehicle.delivery_charge_bdt.toLocaleString()})
                  </option>
                  <option value="chauffeur_included">Chauffeur Direct Dispatch (৳0)</option>
                </CrystalSelect>
              </CrystalField>
            ) : null}

            <CrystalField label={messages.booking.driveMode}>
              <CrystalSelect
                value={driveMode}
                onChange={(e) => setDriveMode(e.target.value as typeof driveMode)}
              >
                <option value="with_driver">{messages.booking.withDriver}</option>
                {bookingSettings.enableSelfDriveOption && vehicle.self_drive_available ? (
                  <option value="self_drive">{messages.booking.selfDrive}</option>
                ) : null}
              </CrystalSelect>
            </CrystalField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CrystalField
              label={
                bookingSettings.requireEmail
                  ? 'Email Address *'
                  : messages.booking.emailOptional
              }
            >
              <CrystalInput
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="name@example.com"
                required={bookingSettings.requireEmail}
              />
            </CrystalField>
            <CrystalField
              label={
                bookingSettings.requireDrivingLicense
                  ? 'Driving License *'
                  : messages.booking.licenseDetails
              }
            >
              <CrystalInput
                value={drivingLicenseDetails}
                onChange={(e) => setDrivingLicenseDetails(e.target.value)}
                placeholder="BD-DL-XXXXXXX"
                required={bookingSettings.requireDrivingLicense}
              />
            </CrystalField>
          </div>

          {bookingSettings.enableCouponField ? (
            <CrystalField label={messages.booking.couponCode} hint="Try SHRABON5 for 5% courtesy">
              <div className="relative">
                <Tag className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <CrystalInput
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="SHRABON5"
                  className="pl-10 uppercase"
                />
              </div>
            </CrystalField>
          ) : null}

          <CrystalField label={messages.booking.notes}>
            <CrystalTextarea
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="Flight number, preferred chauffeur language, or custom stops..."
            />
          </CrystalField>
        </CrystalCard>

        {/* Step 3: Payment Option (bKash / Nagad / Rocket or Cash) */}
        <CrystalCard elevated className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-semibold">
              {locale === 'bn'
                ? '৩. পেমেন্ট মাধ্যম (বিকাশ / নগদ / রকেট বা নগদ)'
                : '3. Payment Option (bKash / Nagad / Rocket or Cash)'}
            </h2>
            <CrystalBadge tone="neutral">
              {locale === 'bn' ? 'অ্যাডমিন ভেরিফাইড' : 'Admin Verified MFS'}
            </CrystalBadge>
          </div>
          <MfsPaymentSelector
            method={checkoutMethod}
            onMethodChange={(nextMethod) => {
              setCheckoutMethod(nextMethod);
              if (nextMethod !== 'pay_later' && !mfsSenderPhone && customerPhone) {
                setMfsSenderPhone(customerPhone);
              }
            }}
            senderPhone={mfsSenderPhone}
            onSenderPhoneChange={setMfsSenderPhone}
            transactionId={mfsTransactionId}
            onTransactionIdChange={setMfsTransactionId}
            amountBdt={mfsAmountBdt}
            onAmountBdtChange={setMfsAmountBdt}
            paymentCategory={mfsCategory}
            onPaymentCategoryChange={setMfsCategory}
            suggestedRentalBdt={price?.rental_total_bdt ?? vehicle.base_daily_rate_bdt}
            suggestedDepositBdt={vehicle.security_deposit_bdt}
            locale={locale}
            allowPayLater
          />
        </CrystalCard>
      </div>

      {/* Right: Sticky Car Summary + Server Price Review & Submit */}
      <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24 min-w-0">
        <CrystalCard elevated className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-3.5 pb-4 border-b border-[var(--glass-border-subtle)]">
            <img
              src={primaryImg}
              alt={name}
              className="w-24 aspect-video rounded-xl object-cover shrink-0 border border-[var(--glass-border)]"
            />
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                {vehicle.brand} • {vehicle.category}
              </div>
              <div className="text-base font-bold truncate">{name}</div>
              <div className="text-xs text-[var(--text-secondary)]">
                ৳{vehicle.base_daily_rate_bdt.toLocaleString()} {messages.cars.perDay}
              </div>
            </div>
          </div>

          <h2 className="text-base font-semibold">{messages.booking.stepReview}</h2>

          {price ? (
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">
                  {messages.booking.breakdown.rentalSubtotal} ({price.duration_days}d
                  {price.extra_hours > 0 ? ` + ${price.extra_hours}h` : ''})
                </span>
                <span className="font-medium">৳{price.base_subtotal_bdt.toLocaleString()}</span>
              </div>
              {price.seasonal_adjustment_bdt !== 0 ? (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {messages.booking.breakdown.seasonal}
                  </span>
                  <span className="font-medium">
                    {price.seasonal_adjustment_bdt > 0 ? '+' : ''}৳
                    {price.seasonal_adjustment_bdt.toLocaleString()}
                  </span>
                </div>
              ) : null}
              {price.delivery_charge_bdt > 0 ? (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {messages.booking.breakdown.delivery}
                  </span>
                  <span className="font-medium">৳{price.delivery_charge_bdt.toLocaleString()}</span>
                </div>
              ) : null}
              {price.discount_bdt > 0 ? (
                <div className="flex justify-between gap-2 text-[var(--status-success-text)]">
                  <span>
                    {messages.booking.breakdown.discount} ({price.coupon_code})
                  </span>
                  <span>-৳{price.discount_bdt.toLocaleString()}</span>
                </div>
              ) : null}

              <div className="pt-3 border-t border-[var(--glass-border-subtle)] flex justify-between items-baseline gap-2">
                <span className="font-semibold">{messages.booking.breakdown.estimatedTotal}</span>
                <span className="text-2xl font-bold tracking-tight">
                  ৳{price.rental_total_bdt.toLocaleString()}
                </span>
              </div>

              <div className="glass-surface rounded-xl p-3 flex justify-between items-center text-xs">
                <span className="text-[var(--text-secondary)]">
                  {messages.booking.breakdown.securityDeposit}
                </span>
                <span className="font-semibold">
                  ৳{price.security_deposit_bdt.toLocaleString()}
                </span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[var(--text-muted)]">Select valid pickup and return times to preview pricing.</div>
          )}

          {submitError ? (
            <div
              style={{
                backgroundColor: 'var(--status-danger-bg)',
                borderColor: 'var(--status-danger-border)',
                color: 'var(--status-danger-text)',
              }}
              className="rounded-xl border p-3 text-xs"
            >
              {submitError}
            </div>
          ) : null}

          <CrystalButton
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            disabled={!avail?.available || submitting}
            className="w-full"
          >
            <Lock className="w-4 h-4" />
            <span>
              {submitting ? messages.booking.submitting : messages.booking.submitRequest}
            </span>
          </CrystalButton>

          <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Prices validated server-side. No customer account or login required.</span>
          </p>
        </CrystalCard>
      </div>
    </form>
  );
}
