import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Link2,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { FACELESS_ILLUSTRATION_URL } from '../data/defaults';
import type { ColorMode, ThemeId, UserAccount, UserRole, WhiteLabelCopy } from '../types';
import { BrandLogo } from './BrandLogo';
import { LoadingIndicator } from './LoadingIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { RoleAvatar } from './RoleAvatar';

interface LoginScreenProps {
  copy: WhiteLabelCopy;
  users: UserAccount[];
  gasUrl: string;
  onSaveGasUrl: (url: string) => void;
  onLogin: (role: UserRole, pin: string) => Promise<{ ok: boolean; error?: string }>;
  activeTheme: ThemeId;
  activeMode: ColorMode;
  onToggleMode: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  copy,
  users,
  gasUrl,
  onSaveGasUrl,
  onLogin,
  activeMode,
  onToggleMode,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('SUAMI');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showBackendSetup, setShowBackendSetup] = useState(false);
  const [draftGasUrl, setDraftGasUrl] = useState(gasUrl);
  const [urlSavedMsg, setUrlSavedMsg] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const roleCards: Array<{
    role: UserRole;
    label: string;
    deviceNote: string;
  }> = [
    {
      role: 'SUAMI',
      label: users.find((u) => u.role === 'SUAMI')?.name || 'Suami',
      deviceNote: 'HP · Login sekali',
    },
    {
      role: 'ISTRI',
      label: users.find((u) => u.role === 'ISTRI')?.name || 'Istri',
      deviceNote: 'HP · Login sekali',
    },
    {
      role: 'ADMIN',
      label: users.find((u) => u.role === 'ADMIN')?.name || 'Admin',
      deviceNote: 'Khusus Web',
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Masukkan PIN akses terlebih dahulu.');
      return;
    }
    setError('');
    setLoading(true);
    const res = await onLogin(selectedRole, pin.trim());
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'PIN tidak sesuai.');
    }
  };

  const handleSaveBackend = () => {
    onSaveGasUrl(draftGasUrl.trim());
    setUrlSavedMsg(
      draftGasUrl.trim()
        ? 'URL Google Apps Script tersimpan.'
        : 'Mode penyimpanan lokal perangkat aktif.'
    );
    setTimeout(() => setUrlSavedMsg(''), 3000);
  };

  return (
    <div className="min-h-dvh flex flex-col justify-between px-4 py-6 sm:py-10">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandLogo logoUrl={copy.logoUrl} appName={copy.appName} size="md" />
          <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap">
            {copy.appName}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMode}
          className="rk-btn-secondary min-w-[44px] min-h-[44px] px-3 flex items-center justify-center gap-2 text-xs font-medium"
          aria-label="Ubah mode terang atau gelap"
        >
          {activeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span className="hidden sm:inline">
            {activeMode === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
          </span>
        </button>
      </div>

      <motion.main
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
      >
        {/* Left Muslim Family Editorial Showcase */}
        <section className="lg:col-span-6 space-y-5">
          {!imgFailed && (
            <div className="rk-card overflow-hidden relative aspect-[16/9]">
              <img
                src={FACELESS_ILLUSTRATION_URL}
                alt="Ilustrasi keluarga Muslim dan Muslimah berhijab bergaya faceless minimalis"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <p className="text-xs font-medium text-white/85">
                  {copy.greetingPrefix} · Keluarga Sakinah &amp; Teratur
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h1 className="text-3xl sm:text-4xl font-bold font-display leading-tight tracking-tight">
              {copy.tagline}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-xl">
              Rekap keuangan keluarga, belanja bersama, stok dapur, jadwal menu harian, tugas
              &amp; alarm pengingat Grup WA / Japri / Email, serta brankas arsip keluarga.
            </p>
          </div>

          <div className="max-w-xs">
            <PWAInstallButton appName={copy.appName} />
          </div>
        </section>

        {/* Right Login Card with Muslim & Muslimah Faceless Avatars */}
        <section className="lg:col-span-6">
          <div className="rk-card p-6 sm:p-8 space-y-6 max-w-md mx-auto lg:ml-auto lg:mr-0">
            <div className="space-y-1">
              <h2 className="text-xl font-bold font-display">Masuk ke {copy.appName}</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Pilih akun perangkat ini lalu masukkan PIN akses Anda.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Pilih Akun / Role
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {roleCards.map((item) => {
                    const active = selectedRole === item.role;
                    return (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => {
                          setSelectedRole(item.role);
                          setError('');
                        }}
                        className="p-3 rounded-2xl flex flex-col items-center justify-center gap-2 text-center transition-all"
                        style={{
                          background: active ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                          border: active
                            ? '1.5px solid var(--accent)'
                            : '1px solid var(--border-subtle)',
                          color: active ? 'var(--accent)' : 'var(--text-primary)',
                        }}
                      >
                        <RoleAvatar role={item.role} size="md" />
                        <div className="min-w-0 w-full">
                          <span className="block text-xs font-bold truncate">{item.label}</span>
                          <span className="block text-[10px] text-[var(--text-muted)] leading-tight mt-0.5">
                            {item.deviceNote}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedRole === 'ADMIN' && (
                <div
                  className="p-3 rounded-xl text-xs flex items-start gap-2.5"
                  style={{ background: 'var(--accent-soft)', color: 'var(--text-primary)' }}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent)]" />
                  <span>
                    Mode <strong>ADMIN</strong> untuk pengaturan white-label, PIN, Dual Gateway WA,
                    Grup Keluarga/Admin, template pesan, dan log kuota.
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="login-pin"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  PIN Akses
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="current-password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Masukkan PIN (mis. 1111)"
                    className="rk-input w-full pl-10 pr-4 py-3 text-base font-mono-num tracking-widest min-h-[48px]"
                  />
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  PIN bawaan awal: Suami <span className="font-mono-num font-semibold">1111</span> ·
                  Istri <span className="font-mono-num font-semibold">2222</span> · Admin{' '}
                  <span className="font-mono-num font-semibold">0000</span>
                </p>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-medium px-3 py-2.5 rounded-xl"
                  style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                >
                  {error}
                </p>
              )}

              {loading && (
                <LoadingIndicator
                  variant="bar"
                  size="sm"
                  label="Memverifikasi PIN & menyinkronkan data dari Google Sheets..."
                />
              )}

              <button
                type="submit"
                disabled={loading}
                className="rk-btn-primary w-full py-3 px-4 text-sm font-semibold min-h-[48px] inline-flex items-center justify-center gap-2.5 disabled:opacity-80"
              >
                {loading ? (
                  <>
                    <LoadingIndicator variant="infinity" size="sm" color="#FFFFFF" />
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  `Masuk sebagai ${roleCards.find((r) => r.role === selectedRole)?.label}`
                )}
              </button>
            </form>

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setShowBackendSetup((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] py-2 min-h-[40px]"
              >
                <span className="flex items-center gap-2">
                  <Link2 className="w-3.5 h-3.5" />
                  Hubungkan URL Google Apps Script (Opsional)
                </span>
                {showBackendSetup ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showBackendSetup && (
                <div className="mt-2 space-y-2.5">
                  <input
                    type="url"
                    value={draftGasUrl}
                    onChange={(e) => setDraftGasUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="rk-input w-full px-3 py-2.5 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Kosongkan jika ingin mencoba mode lokal terlebih dahulu.
                    </span>
                    <button
                      type="button"
                      onClick={handleSaveBackend}
                      className="rk-btn-secondary px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px]"
                    >
                      Simpan URL
                    </button>
                  </div>
                  {urlSavedMsg && (
                    <p className="text-[11px] font-medium" style={{ color: 'var(--success)' }}>
                      {urlSavedMsg}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </motion.main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-[var(--text-muted)] pt-4">
        {copy.appName} · Data pribadi keluarga tersimpan aman di Google Sheets &amp; Google Drive Anda.
      </footer>
    </div>
  );
};
