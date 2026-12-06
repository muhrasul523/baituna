import React, { useState } from 'react';

interface BrandLogoProps {
  logoUrl?: string;
  appName: string;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  appName,
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : 'w-9 h-9 rounded-xl';

  if (logoUrl && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${appName}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} object-cover shrink-0 border border-[var(--border-subtle)] bg-[var(--bg-surface)]`}
      />
    );
  }

  return (
    <div
      className={`${dims} shrink-0 flex items-center justify-center`}
      style={{
        background: 'linear-gradient(135deg, #0F766E 0%, #115E59 100%)',
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={size === 'lg' ? 'w-9 h-9' : 'w-5 h-5'}
      >
        <path
          d="M14 31.5L32 16.5L50 31.5"
          stroke="#FFFBEB"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M19.5 29V47.5H44.5V29"
          stroke="#FFFBEB"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M27 47.5V37.5C27 34.74 29.24 32.5 32 32.5C34.76 32.5 37 34.74 37 37.5V47.5"
          stroke="#F59E0B"
          strokeWidth="4.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
