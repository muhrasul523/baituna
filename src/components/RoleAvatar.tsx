import React from 'react';
import type { UserRole } from '../types';

interface RoleAvatarProps {
  role: UserRole;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Faceless minimalist Muslim & Muslimah character avatars:
 * - SUAMI : Kopiah/peci & modest koko collar (strictly faceless)
 * - ISTRI : Graceful modest hijab headscarf (strictly faceless)
 * - ADMIN : Minimalist architectural shield/home emblem
 */
export const RoleAvatar: React.FC<RoleAvatarProps> = ({ role, size = 'md' }) => {
  const dim =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';

  if (role === 'ISTRI') {
    return (
      <div
        className={`${dim} rounded-2xl shrink-0 overflow-hidden flex items-center justify-center`}
        style={{
          background: 'linear-gradient(145deg, #F3E5D4 0%, #E7D2B9 100%)',
          border: '1px solid rgba(120, 90, 60, 0.16)',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
          {/* Flowing hijab outer veil */}
          <path
            d="M14 58C14 43 18 22 32 14C46 22 50 43 50 58H14Z"
            fill="#A67B5B"
          />
          {/* Inner hijab drape */}
          <path
            d="M20 58C20 45 23 32 32 29C41 32 44 45 44 58H20Z"
            fill="#C39A79"
          />
          {/* Faceless oval silhouette framed cleanly by hijab */}
          <ellipse cx="32" cy="28" rx="9" ry="11" fill="#F2CFAF" />
          {/* Hijab front fold shadow under chin */}
          <path
            d="M22.5 31C25 36.5 28.5 39 32 39C35.5 39 39 36.5 41.5 31C42.5 36 40.5 43 32 45C23.5 43 21.5 36 22.5 31Z"
            fill="#986D4E"
          />
          {/* Hijab top curve */}
          <path
            d="M21 25C22 17 26.5 13 32 13C37.5 13 42 17 43 25C39.5 19.5 35.8 18 32 18C28.2 18 24.5 19.5 21 25Z"
            fill="#8D6345"
          />
        </svg>
      </div>
    );
  }

  if (role === 'SUAMI') {
    return (
      <div
        className={`${dim} rounded-2xl shrink-0 overflow-hidden flex items-center justify-center`}
        style={{
          background: 'linear-gradient(145deg, #DCEAE4 0%, #C3DDD3 100%)',
          border: '1px solid rgba(15, 118, 110, 0.18)',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
          {/* Modest baju koko shoulders */}
          <path
            d="M12 60C13 47 21 41 32 41C43 41 51 47 52 60H12Z"
            fill="#4D7C5B"
          />
          {/* Koko standing mandarin collar + subtle placket */}
          <path
            d="M26 41H38L36 46H28L26 41Z"
            fill="#3B6147"
          />
          <line x1="32" y1="46" x2="32" y2="55" stroke="#DDECE2" strokeWidth="1.8" strokeLinecap="round" />
          {/* Neck */}
          <rect x="28.5" y="36" width="7" height="7" rx="3" fill="#E6BE98" />
          {/* Faceless head oval */}
          <ellipse cx="32" cy="27.5" rx="9.5" ry="11" fill="#F2CFAF" />
          {/* Hair sides */}
          <path
            d="M22.5 25C22.5 20.5 24.5 19 25.5 20.5V26.5C24 27 22.8 26.2 22.5 25Z"
            fill="#27272A"
          />
          <path
            d="M41.5 25C41.5 20.5 39.5 19 38.5 20.5V26.5C40 27 41.2 26.2 41.5 25Z"
            fill="#27272A"
          />
          {/* Neat dark Indonesian kopiah / peci */}
          <path
            d="M22 21.5L23.2 12.5C23.5 11.2 24.6 10.5 26 10.5H38C39.4 10.5 40.5 11.2 40.8 12.5L42 21.5C38.8 20.4 35.4 19.9 32 19.9C28.6 19.9 25.2 20.4 22 21.5Z"
            fill="#1F2937"
          />
        </svg>
      </div>
    );
  }

  // ADMIN minimalist architectural shield emblem
  return (
    <div
      className={`${dim} rounded-2xl shrink-0 overflow-hidden flex items-center justify-center`}
      style={{
        background: 'linear-gradient(145deg, #0F766E 0%, #115E59 100%)',
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className="w-7 h-7">
        <path
          d="M32 11L49 18.5V31.5C49 42.5 41.8 50.8 32 54.5C22.2 50.8 15 42.5 15 31.5V18.5L32 11Z"
          stroke="#FFFBEB"
          strokeWidth="3.6"
          strokeLinejoin="round"
        />
        <path
          d="M24.5 32.5L32 26L39.5 32.5V41H24.5V32.5Z"
          fill="#F59E0B"
        />
      </svg>
    </div>
  );
};
