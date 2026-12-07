'use client';

import { useEffect } from 'react';
import { trackEvent } from '@/lib/analytics/gtag';

export function BookingSuccessTracker({
  bookingCode,
  vehicleName,
  totalBdt,
}: {
  bookingCode: string;
  vehicleName: string;
  totalBdt: number;
}) {
  useEffect(() => {
    const key = `ventures-tracked-booking:${bookingCode}`;
    try {
      if (window.sessionStorage.getItem(key) === '1') return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // Proceed even if sessionStorage is restricted
    }

    trackEvent('generate_lead', {
      transaction_id: bookingCode,
      value: totalBdt,
      currency: 'BDT',
      item_name: vehicleName,
    });
    trackEvent('purchase', {
      transaction_id: bookingCode,
      value: totalBdt,
      currency: 'BDT',
      item_name: vehicleName,
    });
  }, [bookingCode, vehicleName, totalBdt]);

  return null;
}
