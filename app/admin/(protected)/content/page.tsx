'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalCard } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput, CrystalSelect, CrystalTextarea } from '@/components/glass/CrystalInput';

type SectionMap = Record<
  string,
  { content_en: Record<string, unknown>; content_bn: Record<string, unknown> }
>;

const EDITABLE_SECTIONS = ['brand', 'hero', 'about', 'faq', 'policies', 'footer'];

export default function AdminContentCmsPage() {
  const { toast } = useApp();
  const [sections, setSections] = useState<SectionMap>({});
  const [activeKey, setActiveKey] = useState('brand');
  const [enJson, setEnJson] = useState('');
  const [bnJson, setBnJson] = useState('');
  const [brandName, setBrandName] = useState('Ventures Travel');
  const [brandPhone, setBrandPhone] = useState('');
  const [brandWhatsapp, setBrandWhatsapp] = useState('');
  const [brandAddress, setBrandAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/cms');
    if (res.ok) {
      const json = (await res.json()) as { content: SectionMap };
      setSections(json.content);
      const sec = json.content[activeKey];
      if (sec) {
        setEnJson(JSON.stringify(sec.content_en, null, 2));
        setBnJson(JSON.stringify(sec.content_bn, null, 2));
      }
      if (json.content.brand) {
        const b = json.content.brand.content_en;
        setBrandName(String(b.name || 'Ventures Travel'));
        setBrandPhone(String(b.phone || ''));
        setBrandWhatsapp(String(b.whatsapp || ''));
        setBrandAddress(String(b.address || ''));
      }
    }
  }, [activeKey]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSectionSelect = (key: string) => {
    setActiveKey(key);
    const sec = sections[key];
    if (sec) {
      setEnJson(JSON.stringify(sec.content_en, null, 2));
      setBnJson(JSON.stringify(sec.content_bn, null, 2));
    }
  };

  const handleQuickBrandSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const currentEn = { ...(sections.brand?.content_en || {}), name: brandName, phone: brandPhone, whatsapp: brandWhatsapp, address: brandAddress };
      const currentBn = { ...(sections.brand?.content_bn || {}), name: brandName, whatsapp: brandWhatsapp };
      const res = await fetch('/api/admin/cms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionKey: 'brand', contentEn: currentEn, contentBn: currentBn }),
      });
      if (res.ok) {
        toast({ title: 'Brand Settings Saved', variant: 'success' });
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleJsonSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedEn = JSON.parse(enJson) as Record<string, unknown>;
      const parsedBn = JSON.parse(bnJson) as Record<string, unknown>;
      const res = await fetch('/api/admin/cms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionKey: activeKey, contentEn: parsedEn, contentBn: parsedBn }),
      });
      if (res.ok) {
        toast({ title: `Updated CMS Section: ${activeKey}`, variant: 'success' });
        await load();
      } else {
        toast({ title: 'Save Failed', variant: 'error' });
      }
    } catch {
      toast({ title: 'Invalid JSON syntax', variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bilingual Website CMS (English &amp; বাংলা)</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Control Ventures Travel brand settings, hero messaging, FAQs, policies, and contact info live.
        </p>
      </div>

      {/* Quick Brand Identity Editor */}
      <CrystalCard elevated className="p-5 space-y-4">
        <h2 className="text-base font-semibold">Quick Brand &amp; Concierge Details</h2>
        <form onSubmit={handleQuickBrandSave} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <CrystalField label="Business Name">
            <CrystalInput value={brandName} onChange={(e) => setBrandName(e.target.value)} required />
          </CrystalField>
          <CrystalField label="Phone">
            <CrystalInput value={brandPhone} onChange={(e) => setBrandPhone(e.target.value)} required />
          </CrystalField>
          <CrystalField label="WhatsApp Number">
            <CrystalInput value={brandWhatsapp} onChange={(e) => setBrandWhatsapp(e.target.value)} required />
          </CrystalField>
          <CrystalField label="Hub / Office Address">
            <CrystalInput value={brandAddress} onChange={(e) => setBrandAddress(e.target.value)} required />
          </CrystalField>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <CrystalButton type="submit" variant="primary" loading={saving}>
              <Save className="w-4 h-4" />
              <span>Save Brand Identity</span>
            </CrystalButton>
          </div>
        </form>
      </CrystalCard>

      {/* Bilingual Section JSON Editor */}
      <CrystalCard elevated className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Section Editor</h2>
          <div className="w-56">
            <CrystalSelect value={activeKey} onChange={(e) => handleSectionSelect(e.target.value)}>
              {EDITABLE_SECTIONS.map((k) => (
                <option key={k} value={k}>
                  {k.toUpperCase()}
                </option>
              ))}
            </CrystalSelect>
          </div>
        </div>

        <form onSubmit={handleJsonSave} className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CrystalField label="English Content (JSON)">
              <CrystalTextarea
                value={enJson}
                onChange={(e) => setEnJson(e.target.value)}
                className="min-h-[280px] font-mono text-xs"
              />
            </CrystalField>
            <CrystalField label="Bangla Content (JSON)">
              <CrystalTextarea
                value={bnJson}
                onChange={(e) => setBnJson(e.target.value)}
                className="min-h-[280px] font-mono text-xs"
              />
            </CrystalField>
          </div>
          <div className="flex justify-end">
            <CrystalButton type="submit" variant="primary" loading={saving}>
              <Save className="w-4 h-4" />
              <span>Save {activeKey.toUpperCase()} Section</span>
            </CrystalButton>
          </div>
        </form>
      </CrystalCard>
    </div>
  );
}
