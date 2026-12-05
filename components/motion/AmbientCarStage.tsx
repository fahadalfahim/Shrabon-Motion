'use client';

import React from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { useApp } from '@/components/providers/AppProvider';

export function AmbientCarStage() {
  const { resolvedTheme } = useApp();
  const isLight = resolvedTheme === 'light';

  const { scrollYProgress } = useScroll();
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 26,
    mass: 0.6,
  });

  const stageY = useTransform(smoothScroll, [0, 1], ['0%', '-5%']);
  const carCruiseX = useTransform(smoothScroll, [0, 1], ['-2%', '3.5%']);
  const silhouetteY = useTransform(smoothScroll, [0, 1], ['0px', '-24px']);

  const strokePrimary = isLight ? 'rgba(15, 23, 42, 0.34)' : 'rgba(255, 255, 255, 0.36)';
  const strokeSecondary = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)';
  const beamColor = isLight ? 'rgba(30, 41, 59, 0.16)' : 'rgba(255, 255, 255, 0.24)';

  return (
    <div
      id="ambient-car-stage"
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      style={{
        backgroundColor: isLight ? '#edf1f7' : '#040406',
        backgroundImage: isLight
          ? 'radial-gradient(ellipse 85% 58% at 50% -10%, rgba(255, 255, 255, 0.96), transparent 68%), radial-gradient(ellipse 75% 55% at 50% 108%, rgba(148, 163, 184, 0.28), transparent 70%)'
          : 'radial-gradient(ellipse 85% 58% at 50% -8%, rgba(255, 255, 255, 0.11), transparent 68%), radial-gradient(ellipse 70% 50% at 50% 105%, rgba(148, 163, 184, 0.08), transparent 70%)',
      }}
    >
      {/* 1. Architectural Perspective Floor Grid */}
      <div
        className="absolute inset-0 opacity-75"
        style={{
          backgroundImage: `linear-gradient(to right, var(--bg-grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--bg-grid-line) 1px, transparent 1px)`,
          backgroundSize: '68px 68px',
          backgroundPosition: 'center top',
        }}
      />

      {/* 2. Kinetic Full-Viewport Studio Car Backdrop (Zero Blur, Crisp Crystal Visibility) */}
      <motion.div
        style={{ y: stageY, x: carCruiseX }}
        className="absolute inset-0 flex items-center justify-center"
      >
        <motion.div
          animate={{
            scale: [1.03, 1.09, 1.03],
            x: ['-1.2%', '1.2%', '-1.2%'],
          }}
          transition={{
            duration: 22,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="w-[118vw] max-w-[1720px] aspect-[16/9] relative"
          style={{
            maskImage:
              'radial-gradient(ellipse 86% 74% at 50% 52%, black 26%, rgba(0,0,0,0.45) 56%, transparent 82%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 86% 74% at 50% 52%, black 26%, rgba(0,0,0,0.45) 56%, transparent 82%)',
          }}
        >
          <img
            src="/images/hero-car.webp"
            alt=""
            className={`w-full h-full object-cover transition-opacity duration-500 ${
              isLight
                ? 'opacity-[0.22] grayscale contrast-[1.15] mix-blend-multiply'
                : 'opacity-[0.38] brightness-[0.86] contrast-[1.14]'
            }`}
          />
        </motion.div>
      </motion.div>

      {/* 3. Continuous Animated Flagship Executive Silhouette, Rotating Wheels & Light Trails */}
      <motion.div
        style={{ y: silhouetteY }}
        className="absolute inset-x-0 bottom-[6%] sm:bottom-[4%] flex items-end justify-center opacity-95"
      >
        <svg
          viewBox="0 0 1440 420"
          className="w-[125vw] sm:w-full max-w-[1680px] h-auto overflow-visible"
          fill="none"
        >
          <defs>
            <linearGradient id="headlightSweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={beamColor} />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
            <linearGradient id="bodySheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="transparent" />
              <stop offset="45%" stopColor={strokePrimary} />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
          </defs>

          {/* Moving Infinite Highway Telemetry Dashes */}
          <motion.g
            animate={{ x: [0, -320] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'linear' }}
          >
            {[0, 320, 640, 960, 1280, 1600].map((offset) => (
              <g key={offset} transform={`translate(${offset}, 0)`}>
                <line
                  x1="0"
                  y1="352"
                  x2="210"
                  y2="352"
                  stroke={strokeSecondary}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1="70"
                  y1="376"
                  x2="290"
                  y2="376"
                  stroke={strokeSecondary}
                  strokeWidth="1.2"
                  strokeDasharray="16 20"
                />
              </g>
            ))}
          </motion.g>

          {/* Stationary Horizon Ground Plane */}
          <line x1="-200" y1="336" x2="1640" y2="336" stroke={strokeSecondary} strokeWidth="1.5" />

          {/* Sweeping Crystal Light Streak Ribbons */}
          <motion.path
            d="M-120 220 C 260 198, 520 245, 860 224 C 1120 208, 1340 232, 1620 212"
            stroke="url(#bodySheen)"
            strokeWidth="1.4"
            animate={{ pathOffset: [0, 1] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.path
            d="M-160 258 C 220 278, 590 230, 940 256 C 1200 276, 1380 248, 1640 264"
            stroke={strokeSecondary}
            strokeWidth="1"
          />

          {/* Floating Dynamic Executive Car Body */}
          <motion.g
            animate={{
              x: [-18, 18, -18],
              y: [0, -3.5, 0],
            }}
            transition={{
              duration: 9,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            {/* Pulsing Headlight Beam Cones (Right-facing aerodynamic cruiser) */}
            <motion.polygon
              points="1062,248 1440,210 1440,305 1062,262"
              fill="url(#headlightSweep)"
              animate={{ opacity: [0.35, 0.72, 0.35] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
            />

            {/* Main Aerodynamic Sedan / Gran Coupe Roofline & Silhouette */}
            <path
              d="M275 278 L286 244 C308 232, 372 220, 444 214 L558 164 C638 136, 770 134, 862 162 L978 212 C1028 218, 1068 232, 1076 254 L1076 286 C1062 296, 1036 298, 1014 298 L996 298 A58 58 0 0 0 880 298 L516 298 A58 58 0 0 0 400 298 L314 298 C286 298, 272 290, 275 278 Z"
              stroke={strokePrimary}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Interior Window Greenhouse Line */}
            <path
              d="M476 212 L572 174 C644 150, 758 148, 844 172 L942 212 Z"
              stroke={strokeSecondary}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <line x1="698" y1="154" x2="690" y2="212" stroke={strokeSecondary} strokeWidth="1.4" />

            {/* Shoulder Character Crest & Air Intake Accent */}
            <motion.path
              d="M322 250 C 480 242, 740 242, 1020 250"
              stroke={strokePrimary}
              strokeWidth="1.3"
              strokeLinecap="round"
              animate={{ opacity: [0.4, 0.9, 0.4] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            />

            {/* Front Precision Alloy Wheel (Center: 938, 298) */}
            <g transform="translate(938, 298)">
              <circle cx="0" cy="0" r="46" stroke={strokePrimary} strokeWidth="2.4" />
              <circle cx="0" cy="0" r="32" stroke={strokeSecondary} strokeWidth="1.5" />
              <motion.g
                animate={{ rotate: 360 }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'linear' }}
              >
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <line
                    key={deg}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="-31"
                    stroke={strokePrimary}
                    strokeWidth="1.7"
                    transform={`rotate(${deg})`}
                  />
                ))}
              </motion.g>
              <circle cx="0" cy="0" r="7" fill={strokePrimary} />
            </g>

            {/* Rear Precision Alloy Wheel (Center: 458, 298) */}
            <g transform="translate(458, 298)">
              <circle cx="0" cy="0" r="46" stroke={strokePrimary} strokeWidth="2.4" />
              <circle cx="0" cy="0" r="32" stroke={strokeSecondary} strokeWidth="1.5" />
              <motion.g
                animate={{ rotate: 360 }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'linear' }}
              >
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <line
                    key={deg}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="-31"
                    stroke={strokePrimary}
                    strokeWidth="1.7"
                    transform={`rotate(${deg})`}
                  />
                ))}
              </motion.g>
              <circle cx="0" cy="0" r="7" fill={strokePrimary} />
            </g>

            {/* Undercarriage Specular Reflection Glow */}
            <ellipse
              cx="690"
              cy="342"
              rx="390"
              ry="9"
              fill={isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)'}
            />
          </motion.g>
        </svg>
      </motion.div>

      {/* 4. Subtle Reading Contrast Veil (Keeps Animated Car Clear Without Washing Text Out) */}
      <div
        className="absolute inset-0"
        style={{
          background: isLight
            ? 'linear-gradient(180deg, rgba(238,242,247,0.45) 0%, rgba(238,242,247,0.18) 45%, rgba(238,242,247,0.52) 100%)'
            : 'linear-gradient(180deg, rgba(4,4,6,0.48) 0%, rgba(4,4,6,0.22) 45%, rgba(4,4,6,0.58) 100%)',
        }}
      />
    </div>
  );
}
