'use client';

import React from 'react';
import { motion } from 'framer-motion';

export function AnimatedSuccessCheck() {
  const particles = Array.from({ length: 12 }, (_, i) => i);

  return (
    <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
      {particles.map((idx) => {
        const angle = (idx / particles.length) * Math.PI * 2;
        const x = Math.cos(angle) * 44;
        const y = Math.sin(angle) * 44;
        return (
          <motion.span
            key={idx}
            initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
            animate={{ opacity: [0, 0.9, 0], scale: [0.3, 1, 0.2], x, y }}
            transition={{ duration: 0.9, delay: 0.15, ease: 'easeOut' }}
            className="absolute w-1.5 h-1.5 rounded-full bg-white/80 pointer-events-none"
          />
        );
      })}
      <motion.div
        initial={{ scale: 0.65, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        className="glass-surface-elevated w-20 h-20 rounded-full flex items-center justify-center"
      >
        <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
          <motion.path
            d="M12 24.5L20.5 33L36 16"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.3, delay: 0.05, ease: 'easeOut' }}
          />
        </svg>
      </motion.div>
    </div>
  );
}
