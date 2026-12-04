'use client';

import React from 'react';
import { PlusSquare, Share, Smartphone } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalButton } from '@/components/glass/CrystalButton';

export function InstallPromptSheet() {
  const {
    messages,
    iosGuideOpen,
    setIosGuideOpen,
    canInstallAndroid,
    isIosSafari,
    isStandalone,
    promptInstall,
  } = useApp();

  return (
    <>
      <CrystalModal
        open={iosGuideOpen}
        onClose={() => setIosGuideOpen(false)}
        title={messages.pwa.iosGuideTitle}
      >
        <div className="space-y-4">
          <div className="glass-surface rounded-2xl p-4 flex items-center gap-3">
            <img
              src="/icons/apple-touch-icon.png"
              alt="Shrabon Motion App Icon"
              className="w-12 h-12 rounded-xl border border-[var(--glass-border)] shrink-0"
            />
            <div className="min-w-0">
              <div className="font-semibold text-sm">Shrabon Motion</div>
              <div className="text-xs text-[var(--text-secondary)]">
                Short Name: Shrabon • Standalone Web App
              </div>
            </div>
          </div>

          <ol className="space-y-2.5 text-sm">
            {messages.pwa.iosSteps.map((step, idx) => (
              <li
                key={idx}
                className="glass-surface rounded-xl px-3.5 py-2.5 flex items-start gap-3"
              >
                <span className="w-6 h-6 rounded-full border border-[var(--glass-border-strong)] flex items-center justify-center text-xs font-semibold shrink-0">
                  {idx + 1}
                </span>
                <span className="text-[var(--text-secondary)] leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>

          <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] pt-1">
            <Share className="w-4 h-4 shrink-0" />
            <span>Look for Safari&apos;s Share button, then choose</span>
            <PlusSquare className="w-4 h-4 shrink-0" />
            <span>Add to Home Screen.</span>
          </div>

          {!isIosSafari && canInstallAndroid && !isStandalone ? (
            <CrystalButton variant="primary" className="w-full" onClick={promptInstall}>
              <Smartphone className="w-4 h-4" />
              <span>{messages.pwa.installAndroid}</span>
            </CrystalButton>
          ) : (
            <CrystalButton variant="secondary" className="w-full" onClick={() => setIosGuideOpen(false)}>
              Got it
            </CrystalButton>
          )}
        </div>
      </CrystalModal>
    </>
  );
}
