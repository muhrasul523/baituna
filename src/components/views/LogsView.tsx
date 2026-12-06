import React, { useMemo, useState } from 'react';
import {
  Activity,
  BellRing,
  CheckCircle2,
  Play,
  Radio,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { renderNotificationTemplate } from '../../services/api';
import type { HouseholdDataset, NotificationLogEntry, SessionState } from '../../types';
import { LoadingIndicator } from '../LoadingIndicator';

interface LogsViewProps {
  dataset: HouseholdDataset;
  session: SessionState;
  onSendTestNotification: (payload: {
    channel: NotificationLogEntry['channel'];
    message: string;
    dryRun: boolean;
  }) => Promise<void>;
  onSendAdminQuotaReportNow: () => Promise<void>;
  onClearLogs: () => Promise<void>;
}

export const LogsView: React.FC<LogsViewProps> = ({
  dataset,
  session,
  onSendTestNotification,
  onSendAdminQuotaReportNow,
  onClearLogs,
}) => {
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'ALL' | NotificationLogEntry['channel']>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | NotificationLogEntry['status']>('ALL');

  // Simulation / Test Notification state
  const [testTemplateKey, setTestTemplateKey] = useState<
    | 'transactionTemplate'
    | 'shoppingStockTemplate'
    | 'planTemplate'
    | 'reminderTemplate'
    | 'adminQuotaTemplate'
  >('transactionTemplate');
  const [testChannel, setTestChannel] =
    useState<NotificationLogEntry['channel']>('WA_GRUP_KELUARGA');
  const [sending, setSending] = useState(false);
  const [sendingQuota, setSendingQuota] = useState(false);

  if (session.role !== 'ADMIN') {
    return (
      <div className="rk-card p-8 max-w-lg mx-auto text-center space-y-3">
        <ShieldAlert className="w-10 h-10 mx-auto" style={{ color: 'var(--warning)' }} />
        <h1 className="text-xl font-bold font-display">Akses Khusus Admin</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Halaman Log Notifikasi, Monitoring Kuota, dan Uji Kirim hanya tersedia untuk role{' '}
          <strong>ADMIN</strong>.
        </p>
      </div>
    );
  }

  const integ = dataset.config.integrations;
  const diag = dataset.diagnostics;
  const dailyLimit = Math.max(1, integ.dailyWaQuotaLimit || 500);
  const usagePct = Math.min(100, Math.round((diag.waSentToday / dailyLimit) * 100));

  const previewText = useMemo(() => {
    const rawTpl = integ.templates[testTemplateKey] || '';
    const today = new Date().toISOString().slice(0, 10);
    return renderNotificationTemplate(rawTpl, {
      appName: dataset.config.copy.appName,
      type: 'PENGELUARAN',
      title:
        testTemplateKey === 'shoppingStockTemplate'
          ? 'Gas LPG 12 kg'
          : testTemplateKey === 'planTemplate'
            ? 'Rihlah Keluarga ke Puncak & Taman Safari'
            : testTemplateKey === 'reminderTemplate'
              ? 'Alarm Bayar SPP & Iuran RT'
              : 'Belanja Dapur Mingguan',
      amount: testTemplateKey === 'planTemplate' ? 'Rp2.500.000' : 'Rp350.000',
      category:
        testTemplateKey === 'planTemplate' ? 'Rencana Rihlah' : 'Belanja Dapur & Sembako',
      priority: 'TINGGI',
      date: today,
      time: '07:00',
      user: session.userName,
      assignee: 'Bersama',
      status: 'MENIPIS',
      notes: 'Simulasi uji template dari panel Admin',
      provider: integ.waProvider.toUpperCase(),
      waSentToday: diag.waSentToday,
      dailyLimit,
      pct: usagePct,
      emailSentToday: diag.emailSentToday,
      failedToday: diag.failedToday,
    });
  }, [integ, testTemplateKey, dataset.config.copy.appName, session.userName, diag, dailyLimit, usagePct]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.notificationLogs
      .filter((l) => (channelFilter === 'ALL' ? true : l.channel === channelFilter))
      .filter((l) => (statusFilter === 'ALL' ? true : l.status === statusFilter))
      .filter((l) =>
        !q
          ? true
          : l.title.toLowerCase().includes(q) ||
            l.messagePreview.toLowerCase().includes(q) ||
            l.target.toLowerCase().includes(q) ||
            l.triggeredBy.toLowerCase().includes(q)
      );
  }, [dataset.notificationLogs, search, channelFilter, statusFilter]);

  const handleRunTest = async (dryRun: boolean) => {
    setSending(true);
    try {
      await onSendTestNotification({
        channel: testChannel,
        message: previewText,
        dryRun,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">{dataset.config.copy.logHeader}</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Pantau kuota harian WA/Email, diagnostik webhook masuk, uji simulasi template, dan audit log pengiriman.
          </p>
        </div>
        <button
          type="button"
          disabled={sendingQuota}
          onClick={async () => {
            setSendingQuota(true);
            try {
              await onSendAdminQuotaReportNow();
            } finally {
              setSendingQuota(false);
            }
          }}
          className="rk-btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 min-h-[44px] whitespace-nowrap shrink-0"
        >
          {sendingQuota ? (
            <LoadingIndicator variant="spinner" size="xs" color="#FFFFFF" />
          ) : (
            <BellRing className="w-4 h-4" />
          )}
          <span>
            {sendingQuota ? 'Mengirim Laporan...' : 'Kirim Laporan Kuota ke Grup Admin'}
          </span>
        </button>
      </div>

      {/* Quota KPI Strip (Modul 07 & 08) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rk-card p-4 space-y-2">
          <p className="text-xs text-[var(--text-muted)]">WA Terkirim Hari Ini</p>
          <p className="text-2xl font-bold font-mono-num">
            {diag.waSentToday} <span className="text-xs font-normal text-[var(--text-muted)]">/ {dailyLimit}</span>
          </p>
          <div className="h-1.5 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${usagePct}%`,
                background: usagePct >= integ.quotaLowThresholdPct ? 'var(--warning)' : 'var(--accent)',
              }}
            />
          </div>
        </div>

        <div className="rk-card p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Email Terkirim Hari Ini</p>
          <p className="text-2xl font-bold font-mono-num" style={{ color: 'var(--accent)' }}>
            {diag.emailSentToday}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">Via Google MailApp</p>
        </div>

        <div className="rk-card p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Pengiriman Gagal</p>
          <p
            className="text-2xl font-bold font-mono-num"
            style={{ color: diag.failedToday > 0 ? 'var(--danger)' : 'var(--success)' }}
          >
            {diag.failedToday}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">Provider: {integ.waProvider.toUpperCase()}</p>
        </div>

        <div className="rk-card p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Total WA Sepanjang Waktu</p>
          <p className="text-2xl font-bold font-mono-num">{diag.waTotalAllTime}</p>
          <p className="text-[11px] text-[var(--text-muted)]">Tanggal WITA: {diag.dateWita}</p>
        </div>
      </section>

      {/* Uji Template & Diagnostik Webhook 3-Jalur (Modul 09) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 rk-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Play className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-bold font-display">Uji Kirim &amp; Simulasi Template</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Pilih Template Pesan
              </label>
              <select
                value={testTemplateKey}
                onChange={(e) =>
                  setTestTemplateKey(
                    e.target.value as
                      | 'transactionTemplate'
                      | 'shoppingStockTemplate'
                      | 'planTemplate'
                      | 'reminderTemplate'
                      | 'adminQuotaTemplate'
                  )
                }
                className="rk-input w-full px-3 py-2.5 text-xs min-h-[42px]"
              >
                <option value="transactionTemplate">Notifikasi Input Keuangan</option>
                <option value="shoppingStockTemplate">Notifikasi Belanja &amp; Stok Menipis</option>
                <option value="planTemplate">Notifikasi Rencana Rihlah &amp; Belanja Barang</option>
                <option value="reminderTemplate">Pengingat Alarm &amp; Agenda</option>
                <option value="adminQuotaTemplate">Laporan Cek Kuota Grup Admin</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Saluran Tujuan Uji
              </label>
              <select
                value={testChannel}
                onChange={(e) =>
                  setTestChannel(e.target.value as NotificationLogEntry['channel'])
                }
                className="rk-input w-full px-3 py-2.5 text-xs min-h-[42px]"
              >
                <option value="WA_GRUP_KELUARGA">
                  Grup WA Keluarga ({integ.familyGroupName || 'Belum diisi'})
                </option>
                <option value="WA_GRUP_ADMIN">
                  Grup WA Admin ({integ.adminGroupName || 'Belum diisi'})
                </option>
                <option value="WA_JAPRI">Japri WA ({integ.waRecipientSuami})</option>
                <option value="EMAIL">Email ({integ.notificationEmails || 'Belum diisi'})</option>
                <option value="APP_HP">Notifikasi Aplikasi HP (Perangkat Ini)</option>
              </select>
            </div>
          </div>

          <div className="rk-card-muted p-4 space-y-1.5">
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">
              Pratinjau Pesan yang Akan Dikirim:
            </p>
            <pre className="text-xs whitespace-pre-wrap font-sans leading-relaxed text-[var(--text-primary)]">
              {previewText}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleRunTest(true)}
              className="rk-btn-secondary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 min-h-[44px]"
            >
              <Activity className="w-4 h-4" />
              <span>Simulasi Log (Tanpa Kirim WA)</span>
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleRunTest(false)}
              className="rk-btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 min-h-[44px]"
            >
              {sending ? (
                <LoadingIndicator variant="dots" size="xs" color="#FFFFFF" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{sending ? 'Mengirim...' : 'Kirim Uji Nyata Sekarang'}</span>
            </button>
          </div>
          {sending && (
            <LoadingIndicator
              variant="bar"
              size="sm"
              label="Mengirim pesan uji melalui gateway aktif..."
            />
          )}
        </div>

        {/* 3 Jejak Diagnostik Webhook Terpisah (Modul 09) */}
        <div className="lg:col-span-5 rk-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-bold font-display">Diagnostik Webhook Masuk (3 Jalur)</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Event status (ack/receipt) disimpan terpisah agar tidak menimpa jejak perintah cek kuota di Grup Admin.
          </p>

          <div className="space-y-3 text-xs">
            {(
              [
                ['1. Perintah Diproses (lastWebhook)', diag.lastWebhook],
                ['2. Pesan Diabaikan (lastWebhookTrace)', diag.lastWebhookTrace],
                ['3. Event Status Sistem (lastStatusWebhook)', diag.lastStatusWebhook],
              ] as const
            ).map(([label, trace]) => (
              <div key={label} className="rk-card-muted p-3 space-y-1">
                <p className="font-semibold text-[var(--text-primary)]">{label}</p>
                {trace ? (
                  <div className="text-[11px] text-[var(--text-secondary)] space-y-0.5">
                    <p>
                      {trace.timestamp} · <strong>{trace.status}</strong> ({trace.reason})
                    </p>
                    {trace.textPreview && <p className="truncate">Teks: {trace.textPreview}</p>}
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)]">Belum ada aktivitas tercatat.</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Audit Log Pengiriman */}
      <section className="rk-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold font-display">Riwayat Log Notifikasi</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari log..."
                className="rk-input pl-8 pr-3 py-2 text-xs min-h-[38px] w-44"
              />
            </div>
            <select
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value as 'ALL' | NotificationLogEntry['channel'])
              }
              className="rk-input px-3 py-2 text-xs min-h-[38px]"
            >
              <option value="ALL">Semua Saluran</option>
              <option value="WA_GRUP_KELUARGA">Grup WA Keluarga</option>
              <option value="WA_GRUP_ADMIN">Grup WA Admin</option>
              <option value="WA_JAPRI">Japri WA</option>
              <option value="EMAIL">Email</option>
              <option value="APP_HP">Notifikasi HP</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | NotificationLogEntry['status'])
              }
              className="rk-input px-3 py-2 text-xs min-h-[38px]"
            >
              <option value="ALL">Semua Status</option>
              <option value="SENT">Terkirim</option>
              <option value="SIMULATED">Simulasi</option>
              <option value="FAILED">Gagal</option>
            </select>
            {dataset.notificationLogs.length > 0 && (
              <button
                type="button"
                onClick={() => void onClearLogs()}
                className="rk-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1 min-h-[38px]"
                style={{ color: 'var(--danger)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan</span>
              </button>
            )}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] py-6 text-center">
            Belum ada riwayat notifikasi yang sesuai filter.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredLogs.map((log) => (
              <div key={log.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {log.status === 'FAILED' ? (
                      <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--danger)' }} />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--success)' }} />
                    )}
                    <span className="text-sm font-semibold truncate">{log.title}</span>
                  </div>
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {new Date(log.timestamp).toLocaleString('id-ID')} · {log.responseMs}ms
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {log.channel} → {log.target} · Provider: {log.provider} · Pemicu: {log.triggeredBy} ·{' '}
                  <strong
                    style={{
                      color: log.status === 'FAILED' ? 'var(--danger)' : 'var(--success)',
                    }}
                  >
                    {log.status}
                  </strong>
                </p>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                  {log.messagePreview}
                </p>
                {log.errorDetail && (
                  <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                    Error: {log.errorDetail}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
