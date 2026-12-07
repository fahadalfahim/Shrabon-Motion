'use client';

import React from 'react';
import { trackEvent } from '@/lib/analytics/gtag';

export function TrackedExternalLink({
  href,
  eventName,
  eventParams,
  className,
  style,
  children,
}: {
  href: string;
  eventName: string;
  eventParams?: Record<string, string | number | boolean | undefined>;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={style}
      className={className}
      onClick={() => trackEvent(eventName, eventParams)}
    >
      {children}
    </a>
  );
}
