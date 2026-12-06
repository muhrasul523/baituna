import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

export type LoaderVariant = 'spinner' | 'bar' | 'infinity' | 'dots' | 'orbit' | 'skeleton';
export type LoaderSize = 'xs' | 'sm' | 'md' | 'lg';

interface LoadingIndicatorProps {
  variant?: LoaderVariant;
  size?: LoaderSize;
  label?: string;
  className?: string;
  color?: string;
}

const SIZE_MAP: Record<LoaderSize, { box: number; stroke: number; dot: number }> = {
  xs: { box: 14, stroke: 2.2, dot: 4 },
  sm: { box: 18, stroke: 2.4, dot: 5 },
  md: { box: 28, stroke: 2.8, dot: 6 },
  lg: { box: 44, stroke: 3.2, dot: 8 },
};

export const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  variant = 'spinner',
  size = 'sm',
  label,
  className = '',
  color,
}) => {
  const dim = SIZE_MAP[size];
  const strokeColor = color || 'currentColor';

  if (variant === 'bar') {
    const heightClass =
      size === 'xs' ? 'h-0.5' : size === 'sm' ? 'h-1' : size === 'md' ? 'h-1.5' : 'h-2';
    return (
      <div className={`w-full ${className}`} role="status" aria-live="polite">
        <div
          className={`relative w-full ${heightClass} rounded-full overflow-hidden`}
          style={{ background: 'var(--accent-soft)' }}
        >
          <span
            className="rk-anim-bar-1 absolute inset-y-0 left-0 w-1/2 rounded-full"
            style={{ background: color || 'var(--accent)' }}
          />
          <span
            className="rk-anim-bar-2 absolute inset-y-0 left-0 w-1/3 rounded-full opacity-70"
            style={{ background: color || 'var(--accent)' }}
          />
        </div>
        {label && (
          <p className="text-[11px] text-[var(--text-muted)] mt-1.5 font-medium">{label}</p>
        )}
      </div>
    );
  }

  if (variant === 'infinity') {
    const w = size === 'xs' ? 24 : size === 'sm' ? 32 : size === 'md' ? 48 : 68;
    const h = Math.round(w * 0.5);
    return (
      <span
        className={`inline-flex items-center gap-2 ${className}`}
        role="status"
        aria-live="polite"
      >
        <svg
          width={w}
          height={h}
          viewBox="0 0 120 60"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M30,10 C12,10 12,50 30,50 C48,50 72,10 90,10 C108,10 108,50 90,50 C72,50 48,10 30,10 Z"
            stroke={color || 'var(--accent)'}
            strokeOpacity="0.2"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M30,10 C12,10 12,50 30,50 C48,50 72,10 90,10 C108,10 108,50 90,50 C72,50 48,10 30,10 Z"
            stroke={color || 'var(--accent)'}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="rk-anim-infinity"
          />
        </svg>
        {label && <span className="text-xs font-medium">{label}</span>}
      </span>
    );
  }

  if (variant === 'dots') {
    const dotStyle: React.CSSProperties = {
      width: dim.dot,
      height: dim.dot,
      background: color || 'currentColor',
    };
    return (
      <span
        className={`inline-flex items-center gap-2 ${className}`}
        role="status"
        aria-live="polite"
      >
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          <span className="rounded-full rk-anim-dot-1" style={dotStyle} />
          <span className="rounded-full rk-anim-dot-2" style={dotStyle} />
          <span className="rounded-full rk-anim-dot-3" style={dotStyle} />
        </span>
        {label && <span className="text-xs font-medium">{label}</span>}
      </span>
    );
  }

  if (variant === 'orbit') {
    return (
      <span
        className={`inline-flex items-center gap-2 ${className}`}
        role="status"
        aria-live="polite"
      >
        <svg
          width={dim.box}
          height={dim.box}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <g className="rk-anim-spin-slow" style={{ transformOrigin: '18px 18px' }}>
            <circle
              cx="18"
              cy="18"
              r="14"
              stroke={color || 'var(--accent)'}
              strokeOpacity="0.22"
              strokeWidth="2.5"
            />
            <path
              d="M18 4 A14 14 0 0 1 32 18"
              stroke={color || 'var(--accent)'}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
          <g className="rk-anim-spin-reverse" style={{ transformOrigin: '18px 18px' }}>
            <circle
              cx="18"
              cy="18"
              r="8"
              stroke={color || 'var(--accent)'}
              strokeOpacity="0.25"
              strokeWidth="2"
            />
            <path
              d="M18 26 A8 8 0 0 1 10 18"
              stroke={color || 'var(--accent)'}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
          <circle cx="18" cy="18" r="2.2" fill={color || 'var(--accent)'} />
        </svg>
        {label && <span className="text-xs font-medium">{label}</span>}
      </span>
    );
  }

  if (variant === 'skeleton') {
    const h = size === 'xs' ? 'h-3' : size === 'sm' ? 'h-4' : size === 'md' ? 'h-8' : 'h-12';
    return (
      <div
        className={`rk-skeleton-box w-full ${h} rounded-lg ${className}`}
        role="status"
        aria-label={label || 'Memuat data'}
      />
    );
  }

  // Default: precision dual-arc spinner
  return (
    <span
      className={`inline-flex items-center gap-2 ${className}`}
      role="status"
      aria-live="polite"
    >
      <svg
        width={dim.box}
        height={dim.box}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="rk-anim-spin shrink-0"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke={strokeColor}
          strokeOpacity="0.22"
          strokeWidth={dim.stroke}
        />
        <path
          d="M12 3a9 9 0 0 1 9 9"
          stroke={strokeColor}
          strokeWidth={dim.stroke}
          strokeLinecap="round"
        />
      </svg>
      {label && <span className="text-xs font-medium">{label}</span>}
    </span>
  );
};

export const TopProgressBar: React.FC<{ active: boolean; label?: string }> = ({
  active,
  label,
}) => (
  <AnimatePresence>
    {active && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed top-0 left-0 right-0 z-[70] pointer-events-none"
        aria-label={label || 'Memproses sinkronisasi'}
      >
        <div className="relative w-full h-[3px] overflow-hidden bg-transparent">
          <span
            className="rk-anim-bar-1 absolute inset-y-0 left-0 w-1/2 rounded-full"
            style={{ background: 'var(--accent)' }}
          />
          <span
            className="rk-anim-bar-2 absolute inset-y-0 left-0 w-1/3 rounded-full opacity-75"
            style={{ background: 'var(--accent)' }}
          />
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const SyncStatusChip: React.FC<{ active: boolean; label?: string }> = ({
  active,
  label = 'Menyinkronkan Google Sheets...',
}) => (
  <AnimatePresence>
    {active && (
      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.96 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="fixed top-3 right-3 sm:right-6 z-[65] rk-card px-3.5 py-2 flex items-center gap-2.5 shadow-lg pointer-events-none"
        role="status"
        aria-live="polite"
      >
        <LoadingIndicator variant="infinity" size="sm" />
        <span className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
          {label}
        </span>
      </motion.div>
    )}
  </AnimatePresence>
);

export const GroupListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-2.5" aria-busy="true" aria-label="Memuat daftar grup WhatsApp">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="p-3 rounded-xl border border-[var(--border-subtle)] flex items-center justify-between gap-3"
      >
        <div className="space-y-2 flex-1 min-w-0">
          <div className="rk-skeleton-box h-3.5 w-2/5 rounded-md" />
          <div className="rk-skeleton-box h-2.5 w-3/5 rounded-md" />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="rk-skeleton-box h-8 w-24 rounded-lg" />
          <div className="rk-skeleton-box h-8 w-24 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);
