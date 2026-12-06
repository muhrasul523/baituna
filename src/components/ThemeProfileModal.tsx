import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BellRing, Check, LogOut, Moon, RefreshCw, Shield, Sun, X } from 'lucide-react';
import { THEME_OPTIONS } from '../data/defaults';
import type { PhoneNotifPermission } from '../services/notifications';
import type { ColorMode, SessionState, ThemeId } from '../types';
import { LoadingIndicator } from './LoadingIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { RoleAvatar } from './RoleAvatar';

interface ThemeProfileModalProps {
  open: boolean;
  onClose: () => void;
  session: SessionState;
  appName: string;
  activeTheme: ThemeId;
  activeMode: ColorMode;
  notifPermission: PhoneNotifPermission;
  onRequestPhoneNotif: () => Promise<void>;
  onTestPhoneNotif: () => Promise<void>;
  onChangeTheme: (themeId: ThemeId) => void;
  onChangeMode: (mode: ColorMode) => void;
  onSyncNow: () => void;
  syncing: boolean;
  gasConnected: boolean;
  onOpenAdminSettings?: () => void;
  onLogout: () => void;
}

export const ThemeProfileModal: React.FC<ThemeProfileModalProps> = ({
  open,
  onClose,
  session,
  appName,
  activeTheme,
  activeMode,
  notifPermission,
  onRequestPhoneNotif,
  onTestPhoneNotif,
  onChangeTheme,
  onChangeMode,
  onSyncNow,
  syncing,
  gasConnected,
  onOpenAdminSettings,
  onLogout,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Profil dan Pengaturan Tampilan"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="rk-card w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-b-none sm:rounded-b-[var(--card-radius)] p-5 sm:p-6 space-y-6"
          >
            <div className="w-10 h-1.5 rounded-full bg-[var(--border-strong)] mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <RoleAvatar role={session.role} size="md" />
                <div>
                  <h2 className="text-lg font-bold font-display">Tampilan &amp; Akun Anda</h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    <strong>{session.userName}</strong> ({session.role}) · Tersimpan permanen di HP
                    &amp; akun Anda tanpa mengganggu pengguna lain.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)]"
                aria-label="Tutup panel tampilan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Light / Dark Segmented Switch */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Mode Warna ({session.userName})
              </p>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onChangeMode('light')}
                  className="min-h-[44px] rounded-lg flex items-center justify-center gap-2 text-sm font-semibold transition-all"
                  style={{
                    background: activeMode === 'light' ? 'var(--bg-surface)' : 'transparent',
                    color: activeMode === 'light' ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: activeMode === 'light' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  <Sun className="w-4 h-4" />
                  <span>Terang</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMode('dark')}
                  className="min-h-[44px] rounded-lg flex items-center justify-center gap-2 text-sm font-semibold transition-all"
                  style={{
                    background: activeMode === 'dark' ? 'var(--bg-surface)' : 'transparent',
                    color: activeMode === 'dark' ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: activeMode === 'dark' ? '0 1px 4px rgba(0,0,0,0.22)' : 'none',
                  }}
                >
                  <Moon className="w-4 h-4" />
                  <span>Gelap</span>
                </button>
              </div>
            </div>

            {/* 7 Theme Visual Picker */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Pilih Tema Visual (7 Karakter Berbeda)
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">Tersimpan permanen</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {THEME_OPTIONS.map((t) => {
                  const selected = activeTheme === t.id;
                  const swatches = activeMode === 'dark' ? t.swatchDark : t.swatchLight;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeTheme(t.id)}
                      className="text-left p-3 rounded-xl transition-all flex items-start gap-3 min-h-[68px]"
                      style={{
                        background: selected ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                        border: selected
                          ? '1.5px solid var(--accent)'
                          : '1px solid var(--border-subtle)',
                      }}
                    >
                      <div className="flex flex-col gap-1 shrink-0 pt-0.5">
                        <div className="flex items-center gap-1">
                          {swatches.map((hex, idx) => (
                            <span
                              key={idx}
                              className="w-3.5 h-3.5 rounded-sm border border-black/20"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <span className="text-[9px] font-bold font-mono-num text-[var(--accent)]">
                          {t.styleTag}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold truncate">{t.name}</span>
                          {selected && <Check className="w-4 h-4 shrink-0 text-[var(--accent)]" />}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">
                          {t.shortDesc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Phone Notification Quick Action */}
            <div className="rk-card-muted p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold inline-flex items-center gap-1.5">
                  <BellRing className="w-4 h-4 text-[var(--accent)]" />
                  <span>Notifikasi di HP Ini</span>
                </span>
                <span
                  className="font-bold"
                  style={{
                    color:
                      notifPermission === 'granted'
                        ? 'var(--success)'
                        : notifPermission === 'denied'
                          ? 'var(--danger)'
                          : 'var(--warning)',
                  }}
                >
                  {notifPermission === 'granted'
                    ? 'Aktif'
                    : notifPermission === 'denied'
                      ? 'Diblokir'
                      : 'Belum Aktif'}
                </span>
              </div>
              <div className="flex gap-2">
                {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={() => void onRequestPhoneNotif()}
                    className="rk-btn-primary flex-1 py-2 px-3 text-xs font-semibold min-h-[40px]"
                  >
                    Aktifkan Notifikasi HP
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onTestPhoneNotif()}
                  className="rk-btn-secondary flex-1 py-2 px-3 text-xs font-semibold min-h-[40px]"
                >
                  Uji Notifikasi HP
                </button>
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
              <PWAInstallButton appName={appName} />

              {gasConnected && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncing}
                  className="rk-btn-secondary w-full py-2.5 px-4 text-sm font-medium flex items-center justify-center gap-2 min-h-[44px]"
                >
                  {syncing ? (
                    <LoadingIndicator variant="infinity" size="sm" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  <span>{syncing ? 'Menyinkronkan Google Sheets...' : 'Sinkronkan Data Sekarang'}</span>
                </button>
              )}

              {session.role === 'ADMIN' && onOpenAdminSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminSettings();
                  }}
                  className="rk-btn-secondary w-full py-2.5 px-4 text-sm font-medium flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <Shield className="w-4 h-4 text-[var(--accent)]" />
                  <span>Buka Panel Pengaturan Admin</span>
                </button>
              )}

              <button
                type="button"
                onClick={onLogout}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-xl flex items-center justify-center gap-2 min-h-[44px]"
                style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar / Ganti Akun Perangkat Ini</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
