import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlarmClock,
  Bell,
  BellRing,
  CheckCheck,
  Compass,
  ShoppingBasket,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { PhoneNotifPermission } from '../services/notifications';
import type { InAppNotification, TabKey } from '../types';

interface NotificationCenterModalProps {
  open: boolean;
  onClose: () => void;
  appName: string;
  permission: PhoneNotifPermission;
  notifications: InAppNotification[];
  onRequestPermission: () => Promise<void>;
  onTestPhoneNotification: () => Promise<void>;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onNavigateTab: (tab: TabKey) => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  open,
  onClose,
  appName,
  permission,
  notifications,
  onRequestPermission,
  onTestPhoneNotification,
  onMarkAllRead,
  onClearAll,
  onNavigateTab,
}) => {
  const getCategoryIcon = (cat: InAppNotification['category']) => {
    if (cat === 'ALARM') return <AlarmClock className="w-4 h-4" />;
    if (cat === 'KEUANGAN') return <Wallet className="w-4 h-4" />;
    if (cat === 'RENCANA') return <Compass className="w-4 h-4" />;
    if (cat === 'BELANJA') return <ShoppingBasket className="w-4 h-4" />;
    return <Bell className="w-4 h-4" />;
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Pusat Notifikasi App HP"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md h-full flex flex-col border-l border-[var(--border-subtle)] shadow-2xl"
            style={{ background: 'var(--bg-surface)' }}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <BellRing className="w-5 h-5 text-[var(--accent)]" />
                <div>
                  <h2 className="text-base font-bold font-display">Notifikasi {appName}</h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Notifikasi langsung di HP &amp; riwayat peringatan perangkat ini
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)]"
                aria-label="Tutup pusat notifikasi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Phone OS Notification Permission & Test Box */}
            <div className="p-4 border-b border-[var(--border-subtle)] space-y-2.5 shrink-0">
              <div className="rk-card-muted p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">Status Notifikasi HP / Browser</span>
                  <span
                    className="font-bold"
                    style={{
                      color:
                        permission === 'granted'
                          ? 'var(--success)'
                          : permission === 'denied'
                            ? 'var(--danger)'
                            : 'var(--warning)',
                    }}
                  >
                    {permission === 'granted'
                      ? 'Aktif'
                      : permission === 'denied'
                        ? 'Diblokir Browser'
                        : permission === 'unsupported'
                          ? 'Tidak Didukung'
                          : 'Belum Diaktifkan'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  {permission === 'granted'
                    ? 'Notifikasi alarm, keuangan baru, stok menipis, dan rencana akan langsung muncul di layar HP Anda.'
                    : permission === 'denied'
                      ? 'Buka Pengaturan Situs (Site Settings) pada browser HP Anda lalu ubah izin Notifications menjadi Izinkan (Allow).'
                      : 'Aktifkan izin notifikasi agar pengingat dan kabar keluarga muncul langsung di layar HP Anda.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {permission !== 'granted' && permission !== 'unsupported' && (
                    <button
                      type="button"
                      onClick={() => void onRequestPermission()}
                      className="rk-btn-primary px-3.5 py-2 text-xs font-semibold min-h-[40px] flex-1"
                    >
                      Aktifkan Notifikasi HP
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onTestPhoneNotification()}
                    className="rk-btn-secondary px-3.5 py-2 text-xs font-semibold min-h-[40px] flex-1"
                  >
                    Uji Munculkan di HP
                  </button>
                </div>
              </div>

              {notifications.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-xs font-semibold text-[var(--accent)] inline-flex items-center gap-1 min-h-[36px]"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Tandai Semua Dibaca</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger)] inline-flex items-center gap-1 min-h-[36px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Bersihkan</span>
                  </button>
                </div>
              )}
            </div>

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {notifications.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <Bell className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-50" />
                  <p className="text-sm font-medium text-[var(--text-secondary)]">
                    Belum ada notifikasi di perangkat ini.
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Klik &ldquo;Uji Munculkan di HP&rdquo; atau catat aktivitas baru untuk melihat notifikasi muncul.
                  </p>
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (n.tabTarget) onNavigateTab(n.tabTarget);
                      onClose();
                    }}
                    className="w-full text-left rk-card-muted p-3.5 flex items-start gap-3 transition-colors hover:border-[var(--accent)]"
                    style={{
                      opacity: n.read ? 0.78 : 1,
                      borderLeft: !n.read ? '3px solid var(--accent)' : undefined,
                    }}
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      {getCategoryIcon(n.category)}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold truncate">{n.title}</p>
                        <span className="text-[10px] font-mono-num text-[var(--text-muted)] shrink-0">
                          {new Date(n.timestamp).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed break-words">
                        {n.body}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
