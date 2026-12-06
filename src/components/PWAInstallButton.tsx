import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
  appName?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  appName = 'RumahKita',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`rk-btn-secondary inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 min-h-[44px] ${
          compact ? 'px-3 py-2 text-xs' : 'w-full px-4 py-2.5 text-sm'
        }`}
      >
        {isIOS ? <Smartphone className="w-4 h-4" /> : <Download className="w-4 h-4" />}
        <span>{isInstallable ? `Instal ${appName}` : 'Pasang di Layar Utama'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan Instalasi Aplikasi di HP"
        >
          <div className="rk-card w-full max-w-sm p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-display">
                  Pasang {appName} di Layar Utama
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Buka langsung seperti aplikasi tanpa bilah alamat browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)]"
                aria-label="Tutup panduan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[var(--text-secondary)] list-decimal pl-5">
                <li>
                  Buka halaman ini menggunakan browser <strong>Safari</strong> di iPhone/iPad.
                </li>
                <li>
                  Ketuk ikon <strong>Bagikan (Share)</strong> di bagian bawah layar.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>Ketuk <strong>Tambah</strong> untuk selesai.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-[var(--text-secondary)] list-decimal pl-5">
                <li>
                  Buka aplikasi ini di browser <strong>Chrome</strong> atau <strong>Edge</strong>.
                </li>
                <li>
                  Ketuk menu titik tiga <strong>(&#8942;)</strong> di pojok kanan atas.
                </li>
                <li>
                  Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                </li>
                <li>Ikon {appName} akan muncul langsung di layar utama HP Anda.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="rk-btn-primary w-full py-2.5 px-4 text-sm font-semibold min-h-[44px]"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-sm z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl text-xs font-medium shadow-lg"
      style={{
        background: 'var(--warning)',
        color: '#FFFFFF',
      }}
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode Offline — Menampilkan data tersimpan di perangkat ini.</span>
    </div>
  );
};
