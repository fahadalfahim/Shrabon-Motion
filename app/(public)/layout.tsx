import React from 'react';
import { SiteHeader } from '@/components/navigation/SiteHeader';
import { SiteFooter } from '@/components/navigation/SiteFooter';
import { CustomerMobileDock } from '@/components/navigation/CustomerMobileDock';
import { getRequestLocale } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';

export const dynamic = 'force-dynamic';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getRequestLocale();
  const cms = await loadPublicCms(locale);

  return (
    <div className="min-h-dvh flex flex-col">
      <SiteHeader brandName={cms.brand.name} whatsappNumber={cms.brand.whatsapp} />
      <main className="flex-1 w-full">{children}</main>
      <SiteFooter
        brandName={cms.brand.name}
        phone={cms.brand.phone}
        email={cms.brand.email}
        address={cms.brand.address}
        founderName={cms.brand.founderName}
        founderTitle={cms.brand.founderTitle}
      />
      <CustomerMobileDock whatsappNumber={cms.brand.whatsapp} />
    </div>
  );
}
