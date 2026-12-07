import Link from 'next/link';
import { ArrowLeft, Car, Home } from 'lucide-react';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';

export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center px-4 py-12">
      <CrystalCard elevated className="max-w-lg w-full p-8 sm:p-10 text-center space-y-5">
        <div className="flex justify-center">
          <ShrabonLogo brandName="Ventures Travel" showSubtitleOnMobile />
        </div>
        <CrystalBadge tone="warning">404 • Page Not Found</CrystalBadge>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Route Not Found
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          The page or vehicle link you requested could not be found. Return to the Ventures Travel
          homepage or explore our active Bangladesh fleet.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            style={{
              backgroundColor: 'var(--cta-primary-bg)',
              color: 'var(--cta-primary-text)',
            }}
            className="min-h-[44px] px-5 rounded-xl inline-flex items-center gap-2 text-sm font-semibold"
          >
            <Home className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <Link
            href="/cars"
            className="glass-interactive min-h-[44px] px-5 rounded-xl inline-flex items-center gap-2 text-sm font-medium"
          >
            <Car className="w-4 h-4" />
            <span>Explore Fleet</span>
          </Link>
          <Link
            href="/contact"
            className="glass-interactive min-h-[44px] px-4 rounded-xl inline-flex items-center gap-1.5 text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Contact Us</span>
          </Link>
        </div>
      </CrystalCard>
    </main>
  );
}
