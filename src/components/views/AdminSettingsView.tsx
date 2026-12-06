import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellRing,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderCog,
  History,
  Paintbrush,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
  WalletCards,
} from 'lucide-react';
import codeGsSource from '../../../Code.gs?raw';
import { DEFAULT_TEMPLATES } from '../../data/defaults';
import type {
  AppConfig,
  BudgetCategory,
  HouseholdDataset,
  IntegrationConfig,
  SessionState,
  UserAccount,
  UserRole,
  WaGroupInfo,
  WaProviderId,
} from '../../types';
import {
  formatPhone628,
  formatRibuanInput,
  parseRibuanInput,
  readFileAsBase64,
} from '../../utils/format';
import { GroupListSkeleton, LoadingIndicator } from '../LoadingIndicator';
import { RoleAvatar } from '../RoleAvatar';

interface AdminSettingsViewProps {
  dataset: HouseholdDataset;
  session: SessionState;
  onSaveConfig: (config: AppConfig) => Promise<void>;
  onUploadLogo: (payload: {
    fileBase64: string;
    fileName: string;
    mimeType: string;
  }) => Promise<string | null>;
  onSaveUsers: (users: UserAccount[]) => Promise<void>;
  onSaveCategories: (categories: BudgetCategory[]) => Promise<void>;
  onTestBackendConnection: (gasUrl: string) => Promise<void>;
  onTestReminderNow: () => Promise<void>;
  onFetchWaGroups: (integrations: IntegrationConfig) => Promise<{
    ok: boolean;
    groups: WaGroupInfo[];
    message: string;
    warning?: string;
  }>;
}

type AdminTab =
  | 'branding'
  | 'users'
  | 'categories'
  | 'integrations'
  | 'templates'
  | 'history'
  | 'codegs';

function formatTimestampId(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  dataset,
  session,
  onSaveConfig,
  onUploadLogo,
  onSaveUsers,
  onSaveCategories,
  onTestBackendConnection,
  onTestReminderNow,
  onFetchWaGroups,
}) => {
  const [tab, setTab] = useState<AdminTab>('branding');
  const [draftConfig, setDraftConfig] = useState<AppConfig>(dataset.config);
  const [draftUsers, setDraftUsers] = useState<UserAccount[]>(dataset.users);
  const [draftCategories, setDraftCategories] = useState<BudgetCategory[]>(dataset.categories);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState('');
  const [testingBackend, setTestingBackend] = useState(false);
  const [testingReminder, setTestingReminder] = useState(false);

  // Connected WhatsApp Group Discovery state
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [waGroups, setWaGroups] = useState<WaGroupInfo[]>([]);
  const [groupsNotice, setGroupsNotice] = useState('');
  const [groupsIsError, setGroupsIsError] = useState(false);
  const [groupSearch, setGroupSearch] = useState('');

  // History filter states
  const [historyRole, setHistoryRole] = useState<'ALL' | UserRole>('ALL');
  const [historyModule, setHistoryModule] = useState<string>('ALL');
  const [historyQuery, setHistoryQuery] = useState('');

  // Code.gs copy state
  const [copiedCodeGs, setCopiedCodeGs] = useState(false);

  const filteredWaGroups = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    if (!q) return waGroups;
    return waGroups.filter(
      (g) => g.name.toLowerCase().includes(q) || g.id.toLowerCase().includes(q)
    );
  }, [waGroups, groupSearch]);

  const handleLoadConnectedGroups = async () => {
    setLoadingGroups(true);
    setGroupsNotice('');
    setGroupsIsError(false);
    try {
      const res = await onFetchWaGroups(draftConfig.integrations);
      setWaGroups(res.groups || []);
      setGroupsNotice(res.warning ? `${res.message} (${res.warning})` : res.message);
      setGroupsIsError(!res.ok && (!res.groups || res.groups.length === 0));
    } finally {
      setLoadingGroups(false);
    }
  };

  const historyModules = useMemo(() => {
    const set = new Set<string>();
    dataset.editHistory.forEach((h) => {
      if (h.module) set.add(h.module);
    });
    return Array.from(set).sort();
  }, [dataset.editHistory]);

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return dataset.editHistory
      .filter((h) => (historyRole === 'ALL' ? true : h.actorRole === historyRole))
      .filter((h) => (historyModule === 'ALL' ? true : h.module === historyModule))
      .filter((h) => {
        if (!q) return true;
        return (
          h.itemTitle.toLowerCase().includes(q) ||
          h.detail.toLowerCase().includes(q) ||
          h.actorName.toLowerCase().includes(q) ||
          h.module.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [dataset.editHistory, historyRole, historyModule, historyQuery]);

  const lastEditByRole = useMemo(() => {
    const roles: UserRole[] = ['SUAMI', 'ISTRI', 'ADMIN'];
    return roles.map((role) => {
      const entries = dataset.editHistory
        .filter((h) => h.actorRole === role)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      const userObj = dataset.users.find((u) => u.role === role);
      return {
        role,
        name: userObj?.name || role,
        totalEdits: entries.length,
        latest: entries[0] || null,
      };
    });
  }, [dataset.editHistory, dataset.users]);

  const codeLineCount = useMemo(() => codeGsSource.split('\n').length, []);

  if (session.role !== 'ADMIN') {
    return (
      <div className="rk-card p-8 max-w-lg mx-auto text-center space-y-3">
        <ShieldAlert className="w-10 h-10 mx-auto" style={{ color: 'var(--warning)' }} />
        <h1 className="text-xl font-bold font-display">Akses Khusus Admin Web</h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          Menu Pengaturan Sistem, White-Label, PIN Pengguna, Grup WA, Template Notifikasi, Riwayat
          Edit, dan Salin Code.gs hanya dapat diakses menggunakan akun <strong>ADMIN</strong>.
        </p>
      </div>
    );
  }

  const notifySaved = (msg: string) => {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(''), 3500);
  };

  const handleLogoFileChange = async (file: File | null) => {
    if (!file) return;
    setSaving(true);
    try {
      const encoded = await readFileAsBase64(file);
      const uploadedUrl = await onUploadLogo({
        fileBase64: encoded.base64,
        fileName: encoded.name,
        mimeType: encoded.mimeType,
      });
      if (uploadedUrl) {
        const nextConfig: AppConfig = {
          ...draftConfig,
          copy: { ...draftConfig.copy, logoUrl: uploadedUrl },
        };
        setDraftConfig(nextConfig);
        await onSaveConfig(nextConfig);
        notifySaved('Logo berhasil diperbarui secara real-time.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfigSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const normalized: AppConfig = {
        copy: draftConfig.copy,
        integrations: {
          ...draftConfig.integrations,
          waRecipientSuami: formatPhone628(draftConfig.integrations.waRecipientSuami),
          waRecipientIstri: formatPhone628(draftConfig.integrations.waRecipientIstri),
        },
      };
      setDraftConfig(normalized);
      await onSaveConfig(normalized);
      notifySaved('Pengaturan tersimpan dan langsung diterapkan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUsersSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const normalized = draftUsers.map((u) => ({
        ...u,
        whatsapp: formatPhone628(u.whatsapp),
      }));
      setDraftUsers(normalized);
      await onSaveUsers(normalized);
      notifySaved('Akun pengguna & PIN berhasil diperbarui.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategoriesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveCategories(draftCategories);
      notifySaved('Kategori & batas anggaran bulanan tersimpan.');
    } finally {
      setSaving(false);
    }
  };

  const addCategoryRow = () => {
    setDraftCategories((prev) => [
      ...prev,
      {
        id: 'cat-' + Date.now(),
        name: 'Kategori Baru',
        type: 'PENGELUARAN',
        monthlyLimit: 500000,
      },
    ]);
  };

  const handleCopyCodeGs = async () => {
    try {
      await navigator.clipboard.writeText(codeGsSource);
      setCopiedCodeGs(true);
      notifySaved('Seluruh kode Code.gs berhasil disalin ke clipboard!');
      setTimeout(() => setCopiedCodeGs(false), 2600);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = codeGsSource;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedCodeGs(true);
      notifySaved('Seluruh kode Code.gs berhasil disalin!');
      setTimeout(() => setCopiedCodeGs(false), 2600);
    }
  };

  const handleDownloadCodeGs = () => {
    const blob = new Blob([codeGsSource], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notifySaved('File Code.gs berhasil diunduh.');
  };

  const integ = draftConfig.integrations;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display">Panel Pengaturan Admin</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Pusat kendali White-Label, pengguna, anggaran, Dual Gateway WA, Grup Keluarga/Admin,
            template, riwayat pengeditan Suami/Istri/Admin, dan salin cepat Code.gs.
          </p>
        </div>
        {savedBanner && (
          <div
            role="status"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold"
            style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
          >
            <Check className="w-4 h-4" />
            <span>{savedBanner}</span>
          </div>
        )}
      </div>

      {/* Sub-navigation buttons */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'branding', label: 'White-Label & Teks', icon: <Paintbrush className="w-4 h-4" /> },
            { id: 'users', label: 'Pengguna & PIN', icon: <Users className="w-4 h-4" /> },
            { id: 'categories', label: 'Kategori & Anggaran', icon: <WalletCards className="w-4 h-4" /> },
            { id: 'integrations', label: 'Gateway WA, Grup & Drive', icon: <FolderCog className="w-4 h-4" /> },
            { id: 'templates', label: 'Template Notifikasi', icon: <FileText className="w-4 h-4" /> },
            { id: 'history', label: 'Riwayat Edit', icon: <History className="w-4 h-4" /> },
            { id: 'codegs', label: 'Salin Code.gs', icon: <Code2 className="w-4 h-4" /> },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 min-h-[44px] whitespace-nowrap shrink-0 transition-all"
              style={{
                background: active ? 'var(--accent)' : 'var(--bg-surface)',
                color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                border: active ? '1px solid var(--accent)' : '1px solid var(--border-subtle)',
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* TAB 1: WHITE-LABEL & REAL-TIME COPY */}
          {tab === 'branding' && (
            <form onSubmit={handleSaveConfigSubmit} className="rk-card p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-base font-bold font-display">Identitas Aplikasi &amp; Teks UI Real-Time</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Ubah nama aplikasi, tagline, logo, sapaan, dan label sidebar kapan saja — langsung
                  berubah seketika.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Nama Aplikasi
                  </label>
                  <input
                    type="text"
                    value={draftConfig.copy.appName}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        copy: { ...draftConfig.copy, appName: e.target.value },
                      })
                    }
                    className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Tagline Utama
                  </label>
                  <input
                    type="text"
                    value={draftConfig.copy.tagline}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        copy: { ...draftConfig.copy, tagline: e.target.value },
                      })
                    }
                    className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    URL Logo Aplikasi
                  </label>
                  <input
                    type="url"
                    value={draftConfig.copy.logoUrl}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        copy: { ...draftConfig.copy, logoUrl: e.target.value },
                      })
                    }
                    placeholder="Kosongkan untuk logo SVG bawaan"
                    className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Unggah Logo ke Google Drive
                  </label>
                  <label className="rk-input flex items-center gap-2 px-3.5 py-2.5 text-xs cursor-pointer min-h-[44px]">
                    <Upload className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    <span>Pilih gambar PNG / SVG / JPG...</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleLogoFileChange(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Sapaan Awal
                  </label>
                  <input
                    type="text"
                    value={draftConfig.copy.greetingPrefix}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        copy: { ...draftConfig.copy, greetingPrefix: e.target.value },
                      })
                    }
                    className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Judul Kartu Ringkasan Beranda
                  </label>
                  <input
                    type="text"
                    value={draftConfig.copy.homeSummaryTitle}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        copy: { ...draftConfig.copy, homeSummaryTitle: e.target.value },
                      })
                    }
                    className="rk-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                  Label Menu Sidebar &amp; Judul Halaman
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {(
                    [
                      ['menuBeranda', 'Menu Beranda'],
                      ['menuKeuangan', 'Menu Keuangan'],
                      ['menuBelanja', 'Menu Belanja'],
                      ['menuRencana', 'Menu Rencana & Rihlah'],
                      ['menuMenuHarian', 'Menu Harian'],
                      ['menuAgenda', 'Menu Tugas & Agenda'],
                      ['menuBrankas', 'Menu Brankas'],
                      ['menuLog', 'Menu Log & Uji'],
                      ['quickAddLabel', 'Tombol Catat Cepat'],
                    ] as const
                  ).map(([fieldKey, label]) => (
                    <div key={fieldKey} className="space-y-1">
                      <label className="block text-[11px] text-[var(--text-muted)]">{label}</label>
                      <input
                        type="text"
                        value={draftConfig.copy[fieldKey]}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            copy: { ...draftConfig.copy, [fieldKey]: e.target.value },
                          })
                        }
                        className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rk-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 min-h-[44px]"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan & Terapkan Seketika'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: USERS & PIN */}
          {tab === 'users' && (
            <form onSubmit={handleSaveUsersSubmit} className="rk-card p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-base font-bold font-display">Kelola Pengguna, PIN &amp; Nomor WA</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Karakter Muslim (Suami berkopiah) &amp; Muslimah (Istri berhijab) otomatis mengikuti role. Nomor WA disimpan sebagai teks 628....
                </p>
              </div>

              <div className="space-y-4">
                {draftUsers.map((user, idx) => (
                  <div key={user.id} className="rk-card-muted p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <RoleAvatar role={user.role} size="sm" />
                        <span className="text-sm font-bold font-display">Role: {user.role}</span>
                      </div>
                      <span className="text-xs text-[var(--text-muted)]">
                        Tema pribadi: {user.themeId} · {user.colorMode}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[var(--text-muted)]">Nama Tampilan</label>
                        <input
                          type="text"
                          value={user.name}
                          onChange={(e) => {
                            const next = [...draftUsers];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setDraftUsers(next);
                          }}
                          className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[var(--text-muted)]">PIN Akses</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={user.pin}
                          onChange={(e) => {
                            const next = [...draftUsers];
                            next[idx] = { ...next[idx], pin: e.target.value };
                            setDraftUsers(next);
                          }}
                          className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[var(--text-muted)]">WhatsApp (628...)</label>
                        <input
                          type="text"
                          value={user.whatsapp}
                          onChange={(e) => {
                            const next = [...draftUsers];
                            next[idx] = { ...next[idx], whatsapp: e.target.value };
                            setDraftUsers(next);
                          }}
                          className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[var(--text-muted)]">Email</label>
                        <input
                          type="email"
                          value={user.email}
                          onChange={(e) => {
                            const next = [...draftUsers];
                            next[idx] = { ...next[idx], email: e.target.value };
                            setDraftUsers(next);
                          }}
                          className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rk-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 min-h-[44px]"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan Pengguna &amp; PIN</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: CATEGORIES & MONTHLY BUDGETS */}
          {tab === 'categories' && (
            <form onSubmit={handleSaveCategoriesSubmit} className="rk-card p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold font-display">Kategori &amp; Batas Anggaran Bulanan</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Atur pos pengeluaran, pemasukan, dan target tabungan bulanan keluarga.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addCategoryRow}
                  className="rk-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 min-h-[40px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Pos</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {draftCategories.map((cat, idx) => (
                  <div
                    key={cat.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rk-card-muted p-3"
                  >
                    <input
                      type="text"
                      value={cat.name}
                      onChange={(e) => {
                        const next = [...draftCategories];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setDraftCategories(next);
                      }}
                      className="sm:col-span-5 rk-input px-3 py-2 text-xs min-h-[40px]"
                    />
                    <select
                      value={cat.type}
                      onChange={(e) => {
                        const next = [...draftCategories];
                        next[idx] = {
                          ...next[idx],
                          type: e.target.value as BudgetCategory['type'],
                        };
                        setDraftCategories(next);
                      }}
                      className="sm:col-span-3 rk-input px-3 py-2 text-xs min-h-[40px]"
                    >
                      <option value="PENGELUARAN">Pengeluaran</option>
                      <option value="PEMASUKAN">Pemasukan</option>
                      <option value="TABUNGAN">Tabungan</option>
                    </select>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatRibuanInput(String(cat.monthlyLimit || ''))}
                      onChange={(e) => {
                        const next = [...draftCategories];
                        next[idx] = { ...next[idx], monthlyLimit: parseRibuanInput(e.target.value) };
                        setDraftCategories(next);
                      }}
                      placeholder="Batas Rp/bln"
                      className="sm:col-span-3 rk-input px-3 py-2 text-xs font-mono-num min-h-[40px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftCategories((prev) => prev.filter((item) => item.id !== cat.id))
                      }
                      className="sm:col-span-1 min-h-[40px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                      aria-label={`Hapus kategori ${cat.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rk-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 min-h-[44px]"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan Anggaran</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 4: DUAL WA GATEWAY, FAMILY & ADMIN GROUPS, CHANNELS, DRIVE */}
          {tab === 'integrations' && (
            <form onSubmit={handleSaveConfigSubmit} className="space-y-5">
              {/* GAS & Drive */}
              <div className="rk-card p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-bold font-display">1. Backend Google Apps Script &amp; Google Drive</h2>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={integ.gasWebAppUrl}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        integrations: { ...integ, gasWebAppUrl: e.target.value },
                      })
                    }
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="rk-input flex-1 px-3.5 py-2.5 text-xs font-mono-num min-h-[44px]"
                  />
                  <button
                    type="button"
                    disabled={testingBackend}
                    onClick={async () => {
                      setTestingBackend(true);
                      try {
                        await onTestBackendConnection(integ.gasWebAppUrl);
                      } finally {
                        setTestingBackend(false);
                      }
                    }}
                    className="rk-btn-secondary px-4 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    {testingBackend ? (
                      <LoadingIndicator variant="spinner" size="xs" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>{testingBackend ? 'Menghubungkan...' : 'Uji & Sinkronkan'}</span>
                  </button>
                </div>

                {testingBackend && (
                  <LoadingIndicator
                    variant="bar"
                    size="sm"
                    label="Memeriksa koneksi Google Apps Script & menyinkronkan Google Sheets..."
                  />
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      ID Folder Utama Drive (Logo &amp; Root)
                    </label>
                    <input
                      type="text"
                      value={integ.driveRootFolderId}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, driveRootFolderId: e.target.value.trim() },
                        })
                      }
                      placeholder="1-wqkwUyEWG7JQFDmSghELCdeUDIpJdN4"
                      className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      ID Folder Brankas Arsip Dokumen
                    </label>
                    <input
                      type="text"
                      value={integ.driveVaultFolderId}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, driveVaultFolderId: e.target.value.trim() },
                        })
                      }
                      placeholder="Otomatis buat sub-folder per kategori"
                      className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                    />
                  </div>
                </div>
              </div>

              {/* 3-Provider WhatsApp Gateway Selector (Dynamic per Official API Docs) */}
              <div className="rk-card p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold font-display">
                    2. Pengaturan WA Gateway (Wapisender · Fonnte · MiPOS / ReChat)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Pilih provider yang Anda gunakan; form pengaturan menyesuaikan dokumentasi API resmi masing-masing tanpa menghapus kredensial provider lain.
                  </p>
                </div>

                {/* 3 Interactive Gateway Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Pilih WA Gateway">
                  {(
                    [
                      {
                        id: 'wapisender' as WaProviderId,
                        title: 'Wapisender',
                        desc: 'api_key & device_key · /api/message/send',
                        docsUrl: 'https://wapisender.id/api-docs',
                      },
                      {
                        id: 'fonnte' as WaProviderId,
                        title: 'Fonnte',
                        desc: 'Authorization Token · /send & /get-whatsapp-group',
                        docsUrl: 'https://docs.fonnte.com/',
                      },
                      {
                        id: 'rechat' as WaProviderId,
                        title: 'MiPOS / ReChat',
                        desc: 'Bearer API Key · /api/v1/messages',
                        docsUrl: 'https://www.rechat.id/account/api',
                      },
                    ]
                  ).map((gw) => {
                    const selected = integ.waProvider === gw.id;
                    return (
                      <button
                        key={gw.id}
                        type="button"
                        onClick={() =>
                          setDraftConfig({
                            ...draftConfig,
                            integrations: { ...integ, waProvider: gw.id },
                          })
                        }
                        className="text-left p-3.5 rounded-xl border transition-all min-h-[76px] flex flex-col justify-between gap-1"
                        style={{
                          background: selected ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                          borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                          boxShadow: selected ? '0 0 0 1px var(--accent)' : 'none',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-sm font-bold font-display"
                            style={{ color: selected ? 'var(--accent)' : 'var(--text-primary)' }}
                          >
                            {gw.title}
                          </span>
                          {selected && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                          {gw.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Dynamic Provider-Specific Settings Form */}
                <AnimatePresence mode="wait">
                  {integ.waProvider === 'wapisender' && (
                    <motion.div
                      key="gw-wapisender"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="rk-card-muted p-4 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            Konfigurasi Wapisender API
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Endpoint kirim: <span className="font-mono-num">POST &#123;BaseURL&#125;/message/send</span> dengan parameter <span className="font-mono-num">api_key</span> &amp; <span className="font-mono-num">device_key</span>.
                          </p>
                        </div>
                        <a
                          href="https://wapisender.id/api-docs"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-semibold text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
                        >
                          <span>API Docs Wapisender</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Base URL API
                          </label>
                          <input
                            type="url"
                            value={integ.wapisenderBaseUrl}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, wapisenderBaseUrl: e.target.value.trim() },
                              })
                            }
                            placeholder="https://wapisender.id/api"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Device Key (`device_key`)
                          </label>
                          <input
                            type="text"
                            value={integ.wapisenderDeviceKey}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, wapisenderDeviceKey: e.target.value.trim() },
                              })
                            }
                            placeholder="WAPI-XXXXXX"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Account API Key (`api_key`)
                          </label>
                          <input
                            type="password"
                            value={integ.wapisenderApiKey}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, wapisenderApiKey: e.target.value.trim() },
                              })
                            }
                            placeholder="API Key dari Profil Wapisender"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-5 pt-1">
                        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={integ.waSimulateTyping}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, waSimulateTyping: e.target.checked },
                              })
                            }
                            className="w-4 h-4 accent-[var(--accent)]"
                          />
                          <span>Simulasi Mengetik (`simulate_typing`)</span>
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={integ.waPriorityAdmin}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, waPriorityAdmin: e.target.checked },
                              })
                            }
                            className="w-4 h-4 accent-[var(--accent)]"
                          />
                          <span>Prioritas Antrean Admin (`is_priority`)</span>
                        </label>
                      </div>
                    </motion.div>
                  )}

                  {integ.waProvider === 'fonnte' && (
                    <motion.div
                      key="gw-fonnte"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="rk-card-muted p-4 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            Konfigurasi Fonnte API
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Autentikasi header <span className="font-mono-num">Authorization: TOKEN</span> · Kirim via <span className="font-mono-num">POST /send</span> &amp; daftar grup otomatis via <span className="font-mono-num">/fetch-group</span> → <span className="font-mono-num">/get-whatsapp-group</span>.
                          </p>
                        </div>
                        <a
                          href="https://docs.fonnte.com/"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-semibold text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
                        >
                          <span>API Docs Fonnte</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Device Token Fonnte (`Authorization`)
                          </label>
                          <input
                            type="password"
                            value={integ.fonnteToken}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, fonnteToken: e.target.value.trim() },
                              })
                            }
                            placeholder="Tempel Token Device dari Dashboard Fonnte"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Base URL API Fonnte
                          </label>
                          <input
                            type="url"
                            value={integ.fonnteBaseUrl}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, fonnteBaseUrl: e.target.value.trim() },
                              })
                            }
                            placeholder="https://api.fonnte.com"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Kode Negara (`countryCode`)
                          </label>
                          <input
                            type="text"
                            value={integ.fonnteCountryCode}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, fonnteCountryCode: e.target.value.trim() },
                              })
                            }
                            placeholder="62"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Jeda Kirim Detik (`delay`)
                          </label>
                          <input
                            type="text"
                            value={integ.fonnteDelay}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, fonnteDelay: e.target.value.trim() },
                              })
                            }
                            placeholder="1-3"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                          />
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer min-h-[40px]">
                          <input
                            type="checkbox"
                            checked={integ.fonnteTyping}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, fonnteTyping: e.target.checked },
                              })
                            }
                            className="w-4 h-4 accent-[var(--accent)]"
                          />
                          <span>Simulasi Mengetik (`typing`)</span>
                        </label>
                      </div>
                    </motion.div>
                  )}

                  {integ.waProvider === 'rechat' && (
                    <motion.div
                      key="gw-rechat"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="rk-card-muted p-4 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            Konfigurasi MiPOS / ReChat API
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Autentikasi <span className="font-mono-num">Authorization: Bearer API_KEY</span> · Mendukung format ReChat <span className="font-mono-num">/api/v1/messages</span> maupun MiPOS Gateway.
                          </p>
                        </div>
                        <a
                          href="https://www.rechat.id/account/api"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-semibold text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
                        >
                          <span>API Docs ReChat</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Endpoint Kirim Pesan
                          </label>
                          <input
                            type="url"
                            value={integ.rechatEndpointUrl}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, rechatEndpointUrl: e.target.value.trim() },
                              })
                            }
                            placeholder="https://www.rechat.id/api/v1/messages"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            API Key / Bearer Token
                          </label>
                          <input
                            type="password"
                            value={integ.rechatApiKey}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, rechatApiKey: e.target.value.trim() },
                              })
                            }
                            placeholder="API Key dari rechat.id/account/api"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Device ID / Session ID (Opsional)
                          </label>
                          <input
                            type="text"
                            value={integ.rechatDeviceId}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, rechatDeviceId: e.target.value.trim() },
                              })
                            }
                            placeholder="Isi jika menggunakan multi-device / MiPOS"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                            Endpoint Daftar Grup (Opsional)
                          </label>
                          <input
                            type="url"
                            value={integ.rechatGroupsEndpointUrl}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: { ...integ, rechatGroupsEndpointUrl: e.target.value.trim() },
                              })
                            }
                            placeholder="Kosongkan untuk auto-deteksi /api/v1/groups"
                            className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[42px]"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Grup WA Keluarga & Grup WA Admin + Pemilih Grup Terhubung */}
              <div className="rk-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold font-display">
                      3. Tujuan Grup WA Keluarga, Grup WA Admin &amp; Saluran Notifikasi
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Tarik daftar grup WhatsApp yang terhubung pada gateway aktif agar tinggal klik pilih sebagai Grup Keluarga atau Grup Admin.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingGroups}
                    onClick={() => void handleLoadConnectedGroups()}
                    className="rk-btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    {loadingGroups ? (
                      <LoadingIndicator variant="orbit" size="xs" color="#FFFFFF" />
                    ) : (
                      <Radio className="w-4 h-4" />
                    )}
                    <span>
                      {loadingGroups
                        ? 'Memindai Grup WA...'
                        : `Muat Grup Terhubung (${integ.waProvider.toUpperCase()})`}
                    </span>
                  </button>
                </div>

                {/* Live Connected WA Groups Picker Panel */}
                {(loadingGroups || waGroups.length > 0 || groupsNotice) && (
                  <div className="rk-card-muted p-4 space-y-3">
                    {loadingGroups && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--accent)]">
                          <LoadingIndicator variant="orbit" size="sm" />
                          <span>
                            Menghubungi {integ.waProvider.toUpperCase()} untuk mengambil daftar grup WhatsApp terhubung...
                          </span>
                        </div>
                        <LoadingIndicator variant="bar" size="sm" />
                        <GroupListSkeleton count={3} />
                      </div>
                    )}

                    {!loadingGroups && groupsNotice && (
                      <p
                        className="text-xs font-medium leading-relaxed"
                        style={{ color: groupsIsError ? 'var(--danger)' : 'var(--text-secondary)' }}
                      >
                        {groupsNotice}
                      </p>
                    )}

                    {!loadingGroups && waGroups.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[var(--text-primary)]">
                            Grup WhatsApp Terdeteksi ({filteredWaGroups.length} / {waGroups.length})
                          </p>
                          <div className="relative w-full sm:w-64">
                            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={groupSearch}
                              onChange={(e) => setGroupSearch(e.target.value)}
                              placeholder="Cari nama grup atau ID..."
                              className="rk-input w-full pl-8 pr-3 py-1.5 text-xs min-h-[36px]"
                            />
                          </div>
                        </div>

                        <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                          {filteredWaGroups.map((grp) => {
                            const isFamily = integ.familyGroupId === grp.id;
                            const isAdmin = integ.adminGroupId === grp.id;
                            return (
                              <div
                                key={grp.id}
                                className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                                    {grp.name}
                                  </p>
                                  <p className="text-[11px] font-mono-num text-[var(--text-muted)] truncate">
                                    {grp.id}
                                    {grp.membersCount ? ` · ${grp.membersCount} anggota` : ''}
                                    {grp.source === 'webhook_history'
                                      ? ' · Terdeteksi Webhook'
                                      : ' · API Gateway'}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDraftConfig({
                                        ...draftConfig,
                                        integrations: {
                                          ...integ,
                                          familyGroupId: grp.id,
                                          familyGroupName: grp.name,
                                        },
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors min-h-[34px] whitespace-nowrap"
                                    style={{
                                      background: isFamily ? 'var(--accent)' : 'var(--bg-surface-2)',
                                      color: isFamily ? '#FFFFFF' : 'var(--text-primary)',
                                      borderColor: isFamily ? 'var(--accent)' : 'var(--border-subtle)',
                                    }}
                                  >
                                    {isFamily ? '✓ Grup Keluarga' : 'Pilih Grup Keluarga'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDraftConfig({
                                        ...draftConfig,
                                        integrations: {
                                          ...integ,
                                          adminGroupId: grp.id,
                                          adminGroupName: grp.name,
                                        },
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors min-h-[34px] whitespace-nowrap"
                                    style={{
                                      background: isAdmin ? 'var(--accent)' : 'var(--bg-surface-2)',
                                      color: isAdmin ? '#FFFFFF' : 'var(--text-primary)',
                                      borderColor: isAdmin ? 'var(--accent)' : 'var(--border-subtle)',
                                    }}
                                  >
                                    {isAdmin ? '✓ Grup Admin' : 'Pilih Grup Admin'}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rk-card-muted p-4 space-y-3">
                    <p className="text-xs font-bold text-[var(--accent)]">
                      Grup WA Keluarga (Hasil Inputan &amp; Alarm Pengingat)
                    </p>
                    <input
                      type="text"
                      value={integ.familyGroupName}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, familyGroupName: e.target.value },
                        })
                      }
                      placeholder="Nama Grup Keluarga"
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                    <input
                      type="text"
                      value={integ.familyGroupId}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, familyGroupId: e.target.value.trim() },
                        })
                      }
                      placeholder="ID Grup WA (mis. 120363012345678901@g.us)"
                      className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                    />
                  </div>

                  <div className="rk-card-muted p-4 space-y-3">
                    <p className="text-xs font-bold text-[var(--accent)]">
                      Grup WA Admin Terpusat (Cek Kuota &amp; Notifikasi Sistem)
                    </p>
                    <input
                      type="text"
                      value={integ.adminGroupName}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, adminGroupName: e.target.value },
                        })
                      }
                      placeholder="Nama Grup Admin"
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                    <input
                      type="text"
                      value={integ.adminGroupId}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, adminGroupId: e.target.value.trim() },
                        })
                      }
                      placeholder="ID Grup Admin (mis. 120363098765432109@g.us)"
                      className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                    />
                  </div>
                </div>

                {/* Quota & Japri / Email Recipients */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Kata Kunci Cek Kuota di Grup Admin
                    </label>
                    <input
                      type="text"
                      value={integ.quotaCheckKeywords}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, quotaCheckKeywords: e.target.value },
                        })
                      }
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Batas Kuota WA Harian
                    </label>
                    <input
                      type="number"
                      min={10}
                      value={integ.dailyWaQuotaLimit}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: {
                            ...integ,
                            dailyWaQuotaLimit: Math.max(10, Number(e.target.value) || 500),
                          },
                        })
                      }
                      className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Ambang Peringatan Kuota (%)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={integ.quotaLowThresholdPct}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: {
                            ...integ,
                            quotaLowThresholdPct: Math.min(100, Math.max(10, Number(e.target.value) || 80)),
                          },
                        })
                      }
                      className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      WA Japri Suami (628...)
                    </label>
                    <input
                      type="text"
                      value={integ.waRecipientSuami}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, waRecipientSuami: e.target.value },
                        })
                      }
                      className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      WA Japri Istri (628...)
                    </label>
                    <input
                      type="text"
                      value={integ.waRecipientIstri}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, waRecipientIstri: e.target.value },
                        })
                      }
                      className="rk-input w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Email Keluarga (pisahkan koma)
                    </label>
                    <input
                      type="text"
                      value={integ.notificationEmails}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, notificationEmails: e.target.value },
                        })
                      }
                      placeholder="suami@email.com, istri@email.com"
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                  </div>
                  <div className="space-y-1 md:col-span-2 lg:col-span-3">
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Email Khusus Admin (Laporan Kuota &amp; Sistem)
                    </label>
                    <input
                      type="text"
                      value={integ.adminNotificationEmail}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: { ...integ, adminNotificationEmail: e.target.value },
                        })
                      }
                      placeholder="admin@email.com"
                      className="rk-input w-full px-3 py-2 text-xs min-h-[40px]"
                    />
                  </div>
                </div>

                {/* Channel Matrix */}
                <div className="rk-card-muted p-4 space-y-3">
                  <p className="text-xs font-bold">
                    Matriks Saluran Notifikasi (Grup WA / Japri / Email)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="space-y-2">
                      <p className="font-semibold text-[var(--text-primary)]">
                        Hasil Inputan (Keuangan, Stok &amp; Rencana)
                      </p>
                      {(
                        [
                          ['inputNotifyGroup', 'Kirim ke Grup WA Keluarga'],
                          ['inputNotifyPrivate', 'Kirim Japri WA Suami/Istri'],
                          ['inputNotifyEmail', 'Kirim ke Email Keluarga'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <label key={k} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={integ.channels[k]}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: {
                                  ...integ,
                                  channels: { ...integ.channels, [k]: e.target.checked },
                                },
                              })
                            }
                            className="w-4 h-4 accent-[var(--accent)]"
                          />
                          <span>{lbl}</span>
                        </label>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <p className="font-semibold text-[var(--text-primary)]">
                        Alarm, Tugas &amp; Agenda
                      </p>
                      {(
                        [
                          ['reminderNotifyGroup', 'Kirim ke Grup WA Keluarga'],
                          ['reminderNotifyPrivate', 'Kirim Japri WA PIC'],
                          ['reminderNotifyEmail', 'Kirim ke Email Keluarga'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <label key={k} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={integ.channels[k]}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: {
                                  ...integ,
                                  channels: { ...integ.channels, [k]: e.target.checked },
                                },
                              })
                            }
                            className="w-4 h-4 accent-[var(--accent)]"
                          />
                          <span>{lbl}</span>
                        </label>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <p className="font-semibold text-[var(--text-primary)]">
                        Notifikasi Admin &amp; Cek Kuota
                      </p>
                      {(
                        [
                          ['adminNotifyGroup', 'Kirim ke Grup WA Admin'],
                          ['adminNotifyEmail', 'Kirim ke Email Admin'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <label key={k} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={integ.channels[k]}
                            onChange={(e) =>
                              setDraftConfig({
                                ...draftConfig,
                                integrations: {
                                  ...integ,
                                  channels: { ...integ.channels, [k]: e.target.checked },
                                },
                              })
                            }
                            className="w-4 h-4 accent-[var(--accent)]"
                          />
                          <span>{lbl}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    disabled={testingReminder}
                    onClick={async () => {
                      setTestingReminder(true);
                      try {
                        await onTestReminderNow();
                      } finally {
                        setTestingReminder(false);
                      }
                    }}
                    className="rk-btn-secondary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 min-h-[44px]"
                  >
                    {testingReminder ? (
                      <LoadingIndicator variant="dots" size="xs" />
                    ) : (
                      <BellRing className="w-4 h-4 text-[var(--accent)]" />
                    )}
                    <span>
                      {testingReminder
                        ? 'Menjalankan Trigger...'
                        : 'Jalankan Pengingat Agenda Sekarang'}
                    </span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rk-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 min-h-[44px]"
                  >
                    {saving ? (
                      <LoadingIndicator variant="spinner" size="xs" color="#FFFFFF" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{saving ? 'Menyimpan...' : 'Simpan Integrasi & Grup WA'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 5: EDITABLE NOTIFICATION TEMPLATES */}
          {tab === 'templates' && (
            <form onSubmit={handleSaveConfigSubmit} className="rk-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold font-display">Template Pesan WA &amp; Email</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Sesuaikan format pesan otomatis untuk Keuangan, Belanja/Stok, Rencana Rihlah,
                    Alarm Agenda, dan Cek Kuota Admin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraftConfig({
                      ...draftConfig,
                      integrations: { ...integ, templates: { ...DEFAULT_TEMPLATES } },
                    })
                  }
                  className="rk-btn-secondary px-3 py-2 text-xs font-semibold min-h-[40px]"
                >
                  Reset ke Default
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(
                  [
                    {
                      key: 'transactionTemplate',
                      label: 'Template Input Keuangan',
                      vars: '{appName}, {type}, {title}, {amount}, {category}, {date}, {user}, {notes}',
                    },
                    {
                      key: 'shoppingStockTemplate',
                      label: 'Template Belanja & Stok Menipis/Habis',
                      vars: '{appName}, {title}, {status}, {notes}, {user}',
                    },
                    {
                      key: 'planTemplate',
                      label: 'Template Rencana Rihlah & Belanja Barang',
                      vars: '{appName}, {category}, {title}, {amount}, {priority}, {date}, {user}, {notes}',
                    },
                    {
                      key: 'reminderTemplate',
                      label: 'Template Pengingat Alarm & Agenda',
                      vars: '{appName}, {title}, {date}, {time}, {assignee}, {notes}',
                    },
                    {
                      key: 'adminQuotaTemplate',
                      label: 'Template Cek Kuota Grup WA Admin',
                      vars: '{appName}, {date}, {time}, {provider}, {waSentToday}, {dailyLimit}, {pct}, {emailSentToday}, {failedToday}',
                    },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="rk-card-muted p-4 space-y-2">
                    <label className="block text-xs font-bold">{item.label}</label>
                    <p className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      Variabel: {item.vars}
                    </p>
                    <textarea
                      rows={6}
                      value={integ.templates[item.key]}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          integrations: {
                            ...integ,
                            templates: { ...integ.templates, [item.key]: e.target.value },
                          },
                        })
                      }
                      className="rk-input w-full p-3 text-xs font-mono-num leading-relaxed"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rk-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 min-h-[44px]"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan Semua Template</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 6: RIWAYAT PENGEDITAN SUAMI, ISTRI, ADMIN */}
          {tab === 'history' && (
            <div className="space-y-5">
              {/* Summary Last Edited per Role */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {lastEditByRole.map((item) => (
                  <div key={item.role} className="rk-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <RoleAvatar role={item.role} size="sm" />
                        <div>
                          <p className="text-sm font-bold font-display">{item.name}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">Role: {item.role}</p>
                        </div>
                      </div>
                      <span className="text-xs font-bold font-mono-num px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                        {item.totalEdits} aksi
                      </span>
                    </div>

                    {item.latest ? (
                      <div className="rk-card-muted p-3 space-y-1 text-xs">
                        <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
                          Terakhir edit: {formatTimestampId(item.latest.timestamp)}
                        </p>
                        <p className="font-semibold truncate">
                          [{item.latest.action}] {item.latest.module} · {item.latest.itemTitle}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                          {item.latest.detail}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--text-muted)] rk-card-muted p-3">
                        Belum ada aktivitas pengeditan tercatat.
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Filterable Edit History Log */}
              <div className="rk-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold font-display">
                      Riwayat Pengeditan Lengkap (Suami · Istri · Admin)
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Menampilkan kapan terakhir mengedit, siapa pelakunya, modul apa, dan rincian perubahannya.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        value={historyQuery}
                        onChange={(e) => setHistoryQuery(e.target.value)}
                        placeholder="Cari riwayat..."
                        className="rk-input pl-8 pr-3 py-2 text-xs min-h-[40px] w-44"
                      />
                    </div>
                    <select
                      value={historyRole}
                      onChange={(e) => setHistoryRole(e.target.value as 'ALL' | UserRole)}
                      className="rk-input px-3 py-2 text-xs min-h-[40px]"
                    >
                      <option value="ALL">Semua Pengguna</option>
                      <option value="SUAMI">Suami</option>
                      <option value="ISTRI">Istri</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                    <select
                      value={historyModule}
                      onChange={(e) => setHistoryModule(e.target.value)}
                      className="rk-input px-3 py-2 text-xs min-h-[40px]"
                    >
                      <option value="ALL">Semua Modul</option>
                      {historyModules.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredHistory.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)] text-center py-8">
                    Tidak ada riwayat pengeditan yang cocok dengan filter ini.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {filteredHistory.map((h) => {
                      const badgeColor =
                        h.action === 'HAPUS'
                          ? 'var(--danger)'
                          : h.action === 'TAMBAH'
                            ? 'var(--success)'
                            : h.action === 'PENGATURAN'
                              ? 'var(--warning)'
                              : 'var(--accent)';
                      return (
                        <div
                          key={h.id}
                          className="py-3.5 first:pt-1 last:pb-0 flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <RoleAvatar role={h.actorRole} size="sm" />
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold">{h.actorName}</span>
                                <span
                                  className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                                  style={{ background: 'var(--bg-surface-2)', color: badgeColor }}
                                >
                                  {h.action}
                                </span>
                                <span className="text-[11px] font-semibold text-[var(--accent)]">
                                  {h.module}
                                </span>
                              </div>
                              <p className="text-sm font-semibold truncate">{h.itemTitle}</p>
                              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                {h.detail}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono-num text-[var(--text-muted)] whitespace-nowrap shrink-0">
                            {formatTimestampId(h.timestamp)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: SALIN FILE CODE.GS LANGSUNG DARI HALAMAN ADMIN */}
          {tab === 'codegs' && (
            <div className="rk-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold font-display">
                    Kode Backend Google Apps Script (`Code.gs`) Siap Copas
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Langsung disalin utuh tanpa potongan ({codeLineCount.toLocaleString('id-ID')}{' '}
                    baris). Selalu sinkron otomatis dengan versi aplikasi terbaru.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCodeGs()}
                    className="rk-btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 min-h-[44px]"
                  >
                    {copiedCodeGs ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCodeGs ? 'Berhasil Disalin!' : 'Salin Semua Code.gs'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCodeGs}
                    className="rk-btn-secondary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 min-h-[44px]"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh Code.gs</span>
                  </button>
                </div>
              </div>

              <div className="rk-card-muted p-4 text-xs text-[var(--text-secondary)] space-y-1.5">
                <p className="font-bold text-[var(--text-primary)]">Langkah Cepat Pasang ke Google Apps Script:</p>
                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                  <li>Klik tombol <strong>Salin Semua Code.gs</strong> di atas.</li>
                  <li>Buka Google Sheets database Anda → klik <strong>Extensions → Apps Script</strong> → hapus isi lama lalu tempel (Paste) kode ini dan simpan.</li>
                  <li>Jalankan fungsi <code>initializeDatabase</code> sekali agar sheet <code>Rencana</code>, <code>EditHistory</code>, <code>NotificationLogs</code>, dan <code>QuotaUsage</code> dibuat otomatis.</li>
                  <li>Klik <strong>Deploy → Manage deployments → Edit → New version → Deploy</strong> (akses: Anyone) agar pembaruan aktif.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--bg-surface-2)] border-b border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="font-mono-num font-semibold">Code.gs (BAITUNA Backend v2.1)</span>
                  <span className="font-mono-num text-[var(--text-muted)]">
                    {codeLineCount} baris · {(codeGsSource.length / 1024).toFixed(1)} KB
                  </span>
                </div>
                <pre className="p-4 text-[11px] leading-relaxed font-mono-num overflow-auto max-h-[520px] bg-[var(--bg-input)] text-[var(--text-primary)] select-all">
                  <code>{codeGsSource}</code>
                </pre>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
