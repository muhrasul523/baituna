import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlarmClock,
  Bell,
  Compass,
  FolderLock,
  Home,
  Menu,
  Palette,
  Plus,
  Settings,
  ShoppingBasket,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { SyncStatusChip, TopProgressBar } from './components/LoadingIndicator';
import { LoginScreen } from './components/LoginScreen';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import { OfflineBanner } from './components/PWAInstallButton';
import { QuickAddSheet, type QuickAddMode } from './components/QuickAddSheet';
import { RoleAvatar } from './components/RoleAvatar';
import { ThemeProfileModal } from './components/ThemeProfileModal';
import { AdminSettingsView } from './components/views/AdminSettingsView';
import { AgendaView } from './components/views/AgendaView';
import { FinanceView } from './components/views/FinanceView';
import { HomeView } from './components/views/HomeView';
import { LogsView } from './components/views/LogsView';
import { MenuView } from './components/views/MenuView';
import { PlansView } from './components/views/PlansView';
import { ShoppingView } from './components/views/ShoppingView';
import { VaultView } from './components/views/VaultView';
import {
  applyThemeToDocument,
  callGasApi,
  clearSession,
  getSavedGasUrl,
  getSavedSession,
  getUserThemePref,
  hasSavedUserThemePref,
  loadCachedDataset,
  renderNotificationTemplate,
  saveCachedDataset,
  saveGasUrl,
  saveSession,
  saveUserThemePref,
} from './services/api';
import {
  getPhoneNotificationPermission,
  hasAlarmFiredLocally,
  loadInAppNotifications,
  markAlarmFiredLocally,
  requestPhoneNotificationPermission,
  saveInAppNotifications,
  sendDeviceNotification,
  type PhoneNotifPermission,
} from './services/notifications';
import type {
  ApiResponse,
  AppConfig,
  BudgetCategory,
  ColorMode,
  EditActionType,
  EditHistoryEntry,
  FamilyAgenda,
  FamilyPlan,
  FinanceTransaction,
  HouseholdDataset,
  InAppNotification,
  IntegrationConfig,
  NotificationLogEntry,
  PantryStock,
  PlanStatus,
  RecurringBill,
  SessionState,
  ShoppingItem,
  StockStatus,
  TabKey,
  ThemeId,
  UserAccount,
  UserRole,
  WaGroupInfo,
  WeeklyMenu,
} from './types';
import { formatRupiah } from './utils/format';

interface ToastState {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

const TAB_ORDER: TabKey[] = [
  'beranda',
  'keuangan',
  'belanja',
  'rencana',
  'menu',
  'agenda',
  'brankas',
  'log',
  'pengaturan',
];

function getTodayDateLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentHHmmLocal(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export default function App() {
  const [dataset, setDataset] = useState<HouseholdDataset>(() => loadCachedDataset());
  const [session, setSession] = useState<SessionState | null>(() => getSavedSession());
  const [activeTab, setActiveTab] = useState<TabKey>('beranda');
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifCenterOpen, setNotifCenterOpen] = useState(false);
  const [quickAddState, setQuickAddState] = useState<{
    open: boolean;
    mode: QuickAddMode;
  }>({ open: false, mode: 'KEUANGAN' });
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Phone / PWA notification state
  const [notifPermission, setNotifPermission] = useState<PhoneNotifPermission>(() =>
    getPhoneNotificationPermission()
  );
  const [inAppNotifs, setInAppNotifs] = useState<InAppNotification[]>(() =>
    loadInAppNotifications()
  );

  // Per-user independent & permanently persisted theme state (initialized synchronously)
  const initialPref = useMemo(() => {
    const savedSess = getSavedSession();
    const role: UserRole = savedSess?.role || 'ADMIN';
    const userRecord = dataset.users.find((u) => u.role === role);
    return getUserThemePref(
      role,
      userRecord ? { themeId: userRecord.themeId, colorMode: userRecord.colorMode } : undefined
    );
  }, []);

  const [activeTheme, setActiveTheme] = useState<ThemeId>(initialPref.themeId);
  const [activeMode, setActiveMode] = useState<ColorMode>(initialPref.colorMode);

  const showToast = useCallback((text: string, type: ToastState['type'] = 'success') => {
    const id = Date.now();
    setToast({ id, text, type });
    setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 4200);
  }, []);

  const navigateTab = useCallback(
    (nextTab: TabKey) => {
      if (nextTab === activeTab) {
        setDrawerOpen(false);
        return;
      }
      const prevIdx = TAB_ORDER.indexOf(activeTab);
      const nextIdx = TAB_ORDER.indexOf(nextTab);
      setSlideDir(nextIdx >= prevIdx ? 1 : -1);
      setActiveTab(nextTab);
      setDrawerOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeTab]
  );

  useEffect(() => {
    document.title = `${dataset.config.copy.appName} — ${dataset.config.copy.tagline}`;
  }, [dataset.config.copy.appName, dataset.config.copy.tagline]);

  // Apply theme immediately on mount & whenever session role changes without overwriting saved local pref
  useEffect(() => {
    const role: UserRole = session?.role || 'ADMIN';
    const userRecord = dataset.users.find((u) => u.role === role);
    const pref = getUserThemePref(
      role,
      userRecord ? { themeId: userRecord.themeId, colorMode: userRecord.colorMode } : undefined
    );
    setActiveTheme(pref.themeId);
    setActiveMode(pref.colorMode);
    applyThemeToDocument(pref.themeId, pref.colorMode);
  }, [session?.role]);

  const updateDataset = useCallback((updater: (prev: HouseholdDataset) => HouseholdDataset) => {
    setDataset((prev) => {
      const next = updater(prev);
      saveCachedDataset(next);
      return next;
    });
  }, []);

  // ============================================================================
  // EDIT HISTORY AUDIT TRACKER (SUAMI, ISTRI, ADMIN)
  // ============================================================================
  const recordLocalEditHistory = useCallback(
    (action: EditActionType, module: string, itemTitle: string, detail: string) => {
      if (!session) return;
      const entry: EditHistoryEntry = {
        id: 'edh-' + Date.now() + '-' + Math.floor(Math.random() * 999),
        timestamp: new Date().toISOString(),
        actorRole: session.role,
        actorName: session.userName,
        action,
        module,
        itemTitle,
        detail,
      };
      updateDataset((prev) => ({
        ...prev,
        editHistory: [entry, ...(prev.editHistory || [])].slice(0, 200),
      }));
    },
    [session, updateDataset]
  );

  const appendLocalNotificationLog = useCallback(
    (entry: Omit<NotificationLogEntry, 'id' | 'timestamp'>) => {
      const full: NotificationLogEntry = {
        id: 'log-' + Date.now() + '-' + Math.floor(Math.random() * 999),
        timestamp: new Date().toISOString(),
        ...entry,
      };
      updateDataset((prev) => ({
        ...prev,
        notificationLogs: [full, ...prev.notificationLogs].slice(0, 140),
        diagnostics: {
          ...prev.diagnostics,
          waSentToday:
            entry.channel !== 'EMAIL' && entry.channel !== 'APP_HP' && entry.status !== 'FAILED'
              ? prev.diagnostics.waSentToday + 1
              : prev.diagnostics.waSentToday,
          emailSentToday:
            entry.channel === 'EMAIL' && entry.status !== 'FAILED'
              ? prev.diagnostics.emailSentToday + 1
              : prev.diagnostics.emailSentToday,
          failedToday:
            entry.status === 'FAILED'
              ? prev.diagnostics.failedToday + 1
              : prev.diagnostics.failedToday,
          waTotalAllTime:
            entry.channel !== 'EMAIL' && entry.channel !== 'APP_HP' && entry.status !== 'FAILED'
              ? prev.diagnostics.waTotalAllTime + 1
              : prev.diagnostics.waTotalAllTime,
        },
      }));
    },
    [updateDataset]
  );

  // ============================================================================
  // REAL PHONE / PWA NOTIFICATION DISPATCHER
  // ============================================================================
  const pushPhoneAndInAppNotification = useCallback(
    (payload: {
      title: string;
      body: string;
      category: InAppNotification['category'];
      tabTarget?: TabKey;
      tag?: string;
      logChannel?: boolean;
    }) => {
      const item: InAppNotification = {
        id: 'notif-' + Date.now() + '-' + Math.floor(Math.random() * 999),
        title: payload.title,
        body: payload.body,
        category: payload.category,
        timestamp: new Date().toISOString(),
        read: false,
        tabTarget: payload.tabTarget,
      };
      setInAppNotifs((prev) => {
        const next = [item, ...prev].slice(0, 60);
        saveInAppNotifications(next);
        return next;
      });
      void sendDeviceNotification(payload.title, payload.body, {
        tag: payload.tag || item.id,
      }).then((shownOnOs) => {
        if (payload.logChannel && session) {
          appendLocalNotificationLog({
            eventType: payload.category === 'ALARM' ? 'REMINDER' : 'INPUT',
            channel: 'APP_HP',
            target: `Perangkat ${session.userName}`,
            title: payload.title,
            messagePreview: payload.body.slice(0, 180),
            status: shownOnOs ? 'SENT' : 'SIMULATED',
            provider: shownOnOs ? 'PWA Notification' : 'In-App Center',
            responseMs: 12,
            triggeredBy: session.userName,
          });
        }
      });
    },
    [appendLocalNotificationLog, session]
  );

  const handleRequestPhoneNotif = useCallback(async () => {
    const perm = await requestPhoneNotificationPermission(dataset.config.copy.appName);
    setNotifPermission(perm);
    if (perm === 'granted') {
      showToast('Alhamdulillah! Notifikasi HP aktif di perangkat ini.');
    } else if (perm === 'denied') {
      showToast(
        'Izin notifikasi ditolak browser. Aktifkan melalui Pengaturan Situs di browser HP Anda.',
        'error'
      );
    } else {
      showToast('Browser perangkat ini belum mendukung Push Notification langsung.', 'info');
    }
  }, [dataset.config.copy.appName, showToast]);

  const handleTestPhoneNotif = useCallback(async () => {
    const appName = dataset.config.copy.appName;
    const title = `${appName} — Uji Notifikasi HP`;
    const body = `Assalamu'alaikum ${session?.userName || 'Keluarga'}! Notifikasi aplikasi HP berfungsi normal.`;
    pushPhoneAndInAppNotification({
      title,
      body,
      category: 'SISTEM',
      tabTarget: 'beranda',
      tag: 'baituna-test-hp',
      logChannel: true,
    });
    if (notifPermission !== 'granted') {
      showToast(
        'Notifikasi dicatat di Pusat Notifikasi. Aktifkan izin notifikasi agar muncul di layar kunci HP.',
        'info'
      );
    } else {
      showToast('Notifikasi uji telah dikirim ke layar HP Anda!');
    }
  }, [dataset.config.copy.appName, notifPermission, pushPhoneAndInAppNotification, session?.userName, showToast]);

  const handleMarkAllNotifsRead = useCallback(() => {
    setInAppNotifs((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      saveInAppNotifications(next);
      return next;
    });
  }, []);

  const handleClearInAppNotifs = useCallback(() => {
    setInAppNotifs([]);
    saveInAppNotifications([]);
  }, []);

  // ============================================================================
  // LIVE 30-SECOND LOCAL ALARM WATCHER (GUARANTEES PHONE ALERTS FIRE ON TIME)
  // ============================================================================
  useEffect(() => {
    if (!session) return;

    const checkDueAlarms = () => {
      const today = getTodayDateLocal();
      const nowHHmm = getCurrentHHmmLocal();
      const appName = dataset.config.copy.appName;

      dataset.agendas.forEach((agd) => {
        if (agd.done || agd.date !== today) return;
        const targetTime = (agd.time || '07:00').slice(0, 5);
        const alarmKey = `${agd.id}_${agd.date}_${targetTime}`;
        if (nowHHmm >= targetTime && !hasAlarmFiredLocally(alarmKey)) {
          markAlarmFiredLocally(alarmKey);
          const title = `Alarm ${appName}: ${agd.title}`;
          const body = `Jadwal pukul ${targetTime} · PJ: ${agd.assignee}${agd.notes ? ` · ${agd.notes}` : ''}`;
          pushPhoneAndInAppNotification({
            title,
            body,
            category: 'ALARM',
            tabTarget: 'agenda',
            tag: `alarm-${agd.id}`,
            logChannel: true,
          });
          showToast(`Pengingat: ${agd.title} (${targetTime})`, 'info');
        }
      });
    };

    checkDueAlarms();
    const timer = window.setInterval(checkDueAlarms, 30000);
    return () => window.clearInterval(timer);
  }, [dataset.agendas, dataset.config.copy.appName, pushPhoneAndInAppNotification, session, showToast]);

  // Helper to interpret real WA/Email delivery summary from Code.gs v2.1
  const reportGasNotifyResult = useCallback(
    (
      baseSuccessText: string,
      res: ApiResponse<unknown> | null,
      fallbackLogMeta?: {
        title: string;
        preview: string;
        channel: NotificationLogEntry['channel'];
        target: string;
      }
    ) => {
      const gasConnected = Boolean(getSavedGasUrl());
      if (gasConnected && res?.notifySummary) {
        const s = res.notifySummary;
        if (s.attempted > 0 && s.sent > 0 && s.failed === 0) {
          showToast(`${baseSuccessText} Notifikasi terkirim (${s.channels.join(', ')}).`);
          return;
        }
        if (s.attempted > 0 && s.failed > 0 && s.sent > 0) {
          showToast(
            `${baseSuccessText} Sebagian notifikasi gagal: ${s.errors[0] || 'cek Log Admin'}.`,
            'info'
          );
          return;
        }
        if (s.attempted > 0 && s.sent === 0 && s.failed > 0) {
          showToast(
            `${baseSuccessText} Namun WA/Email GAGAL terkirim: ${s.errors[0] || 'periksa API Key / ID Grup di Pengaturan Admin'}.`,
            'error'
          );
          return;
        }
      }

      if (!gasConnected && fallbackLogMeta && session) {
        appendLocalNotificationLog({
          eventType: 'INPUT',
          channel: fallbackLogMeta.channel,
          target: fallbackLogMeta.target,
          title: fallbackLogMeta.title,
          messagePreview: fallbackLogMeta.preview.slice(0, 180),
          status: 'SIMULATED',
          provider: dataset.config.integrations.waProvider,
          responseMs: 24,
          triggeredBy: session.userName,
        });
      }

      showToast(baseSuccessText);
    },
    [appendLocalNotificationLog, dataset.config.integrations.waProvider, session, showToast]
  );

  const syncWithBackend = useCallback(
    async (silent = false) => {
      const gasUrl = getSavedGasUrl();
      if (!gasUrl || !session) return;
      setSyncing(true);
      try {
        const res = await callGasApi<HouseholdDataset>('bootstrap', {}, session.token, gasUrl);
        if (res && res.status === 'success' && res.data) {
          const remote = res.data;
          updateDataset((prev) => ({
            ...prev,
            ...remote,
            plans: Array.isArray(remote.plans) ? remote.plans : prev.plans || [],
            editHistory: Array.isArray(remote.editHistory)
              ? remote.editHistory
              : prev.editHistory || [],
            config: {
              copy: { ...prev.config.copy, ...(remote.config?.copy || {}) },
              integrations: {
                ...prev.config.integrations,
                ...(remote.config?.integrations || {}),
                gasWebAppUrl: gasUrl,
                channels: {
                  ...prev.config.integrations.channels,
                  ...(remote.config?.integrations?.channels || {}),
                },
                templates: {
                  ...prev.config.integrations.templates,
                  ...(remote.config?.integrations?.templates || {}),
                },
              },
            },
          }));
          if (!silent) showToast('Data berhasil disinkronkan dari Google Sheets.');
        } else if (res && res.status === 'error' && !silent) {
          showToast(res.message, 'error');
        }
      } finally {
        setSyncing(false);
      }
    },
    [session, updateDataset, showToast]
  );

  useEffect(() => {
    if (session && getSavedGasUrl()) {
      void syncWithBackend(true);
    }
  }, [session?.token]);

  const handleLogin = async (
    role: UserRole,
    pin: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const gasUrl = getSavedGasUrl();
    if (gasUrl) {
      const res = await callGasApi<{
        session: SessionState;
        themePreference?: { themeId: ThemeId; colorMode: ColorMode };
        dataset?: HouseholdDataset;
      }>('login', { role, pin }, '', gasUrl);

      if (res && res.status === 'success' && res.data?.session) {
        const nextSession = res.data.session;
        saveSession(nextSession);
        setSession(nextSession);

        if (res.data.dataset) {
          const remote = res.data.dataset;
          updateDataset((prev) => ({
            ...prev,
            ...remote,
            plans: Array.isArray(remote.plans) ? remote.plans : prev.plans || [],
            editHistory: Array.isArray(remote.editHistory)
              ? remote.editHistory
              : prev.editHistory || [],
            config: {
              copy: { ...prev.config.copy, ...(remote.config?.copy || {}) },
              integrations: {
                ...prev.config.integrations,
                ...(remote.config?.integrations || {}),
                gasWebAppUrl: gasUrl,
                channels: {
                  ...prev.config.integrations.channels,
                  ...(remote.config?.integrations?.channels || {}),
                },
                templates: {
                  ...prev.config.integrations.templates,
                  ...(remote.config?.integrations?.templates || {}),
                },
              },
            },
          }));
        }

        // Preserve user's locally saved theme permanently across days; only adopt remote pref if never set locally
        const pref = hasSavedUserThemePref(nextSession.role)
          ? getUserThemePref(nextSession.role)
          : getUserThemePref(nextSession.role, res.data.themePreference);
        saveUserThemePref(nextSession.role, pref);
        setActiveTheme(pref.themeId);
        setActiveMode(pref.colorMode);
        applyThemeToDocument(pref.themeId, pref.colorMode);

        setActiveTab('beranda');
        showToast(`Selamat datang, ${nextSession.userName}.`);
        return { ok: true };
      }

      if (res && res.status === 'error') {
        return { ok: false, error: res.message };
      }
    }

    const matched = dataset.users.find(
      (u) => u.role === role && String(u.pin).trim() === pin.trim()
    );
    if (!matched) {
      return { ok: false, error: `PIN tidak sesuai untuk akun ${role}.` };
    }

    const localSession: SessionState = {
      token: 'local-' + role + '-' + Date.now(),
      userId: matched.id,
      role: matched.role,
      userName: matched.name,
      loggedInAt: new Date().toISOString(),
    };
    saveSession(localSession);
    setSession(localSession);

    const pref = hasSavedUserThemePref(matched.role)
      ? getUserThemePref(matched.role)
      : getUserThemePref(matched.role, {
          themeId: matched.themeId,
          colorMode: matched.colorMode,
        });
    saveUserThemePref(matched.role, pref);
    setActiveTheme(pref.themeId);
    setActiveMode(pref.colorMode);
    applyThemeToDocument(pref.themeId, pref.colorMode);

    setActiveTab('beranda');
    showToast(`Masuk sebagai ${matched.name}. Sesi & tema tersimpan permanen di perangkat ini.`);
    return { ok: true };
  };

  const handleLogout = () => {
    clearSession();
    setSession(null);
    setProfileOpen(false);
    setDrawerOpen(false);
    setNotifCenterOpen(false);
    setActiveTab('beranda');
  };

  const handleChangeTheme = (themeId: ThemeId) => {
    setActiveTheme(themeId);
    applyThemeToDocument(themeId, activeMode);
    if (!session) {
      saveUserThemePref('ADMIN', { themeId, colorMode: activeMode });
      return;
    }
    saveUserThemePref(session.role, { themeId, colorMode: activeMode });
    updateDataset((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.role === session.role ? { ...u, themeId, colorMode: activeMode } : u
      ),
    }));
    void callGasApi('updateThemePreference', { themeId, colorMode: activeMode }, session.token);
  };

  const handleChangeMode = (colorMode: ColorMode) => {
    setActiveMode(colorMode);
    applyThemeToDocument(activeTheme, colorMode);
    if (!session) {
      saveUserThemePref('ADMIN', { themeId: activeTheme, colorMode });
      return;
    }
    saveUserThemePref(session.role, { themeId: activeTheme, colorMode });
    updateDataset((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.role === session.role ? { ...u, themeId: activeTheme, colorMode } : u
      ),
    }));
    void callGasApi('updateThemePreference', { themeId: activeTheme, colorMode }, session.token);
  };

  // ============================================================================
  // DOMAIN CRUD HANDLERS + EDIT HISTORY + REAL NOTIFICATIONS (WA, EMAIL, APP HP)
  // ============================================================================
  const handleAddTransaction = async (payload: {
    date: string;
    type: 'PEMASUKAN' | 'PENGELUARAN' | 'TABUNGAN';
    category: string;
    title: string;
    amount: number;
    notes: string;
  }) => {
    if (!session) return;
    const newTrx: FinanceTransaction = {
      id: 'trx-' + Date.now(),
      date: payload.date,
      type: payload.type,
      category: payload.category,
      title: payload.title,
      amount: payload.amount,
      notes: payload.notes,
      createdBy: session.userName,
      createdByRole: session.role,
    };

    updateDataset((prev) => ({
      ...prev,
      transactions: [newTrx, ...prev.transactions],
    }));

    recordLocalEditHistory(
      'TAMBAH',
      'Keuangan',
      newTrx.title,
      `Tambah ${newTrx.type} ${formatRupiah(newTrx.amount)} (${newTrx.category})`
    );

    const res = await callGasApi<FinanceTransaction>('saveTransaction', { ...newTrx }, session.token);

    // Fire Phone / PWA Notification
    pushPhoneAndInAppNotification({
      title: `Keuangan ${newTrx.type}: ${newTrx.title}`,
      body: `${formatRupiah(newTrx.amount)} · ${newTrx.category} · oleh ${session.userName}`,
      category: 'KEUANGAN',
      tabTarget: 'keuangan',
    });

    const integ = dataset.config.integrations;
    const preview = renderNotificationTemplate(integ.templates.transactionTemplate, {
      appName: dataset.config.copy.appName,
      type: newTrx.type,
      title: newTrx.title,
      amount: formatRupiah(newTrx.amount),
      category: newTrx.category,
      date: newTrx.date,
      user: newTrx.createdBy,
      notes: newTrx.notes || '-',
    });

    reportGasNotifyResult(
      'Transaksi berhasil dicatat.',
      res,
      integ.channels.inputNotifyGroup || integ.channels.inputNotifyPrivate || integ.channels.inputNotifyEmail
        ? {
            title: `Input Keuangan: ${newTrx.title}`,
            preview,
            channel: integ.channels.inputNotifyGroup
              ? 'WA_GRUP_KELUARGA'
              : integ.channels.inputNotifyPrivate
                ? 'WA_JAPRI'
                : 'EMAIL',
            target: integ.channels.inputNotifyGroup
              ? integ.familyGroupName || 'Grup WA Keluarga'
              : integ.waRecipientSuami,
          }
        : undefined
    );
  };

  const handleDeleteTransaction = (id: string) => {
    const existing = dataset.transactions.find((t) => t.id === id);
    updateDataset((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
    recordLocalEditHistory(
      'HAPUS',
      'Keuangan',
      existing?.title || id,
      existing ? `Hapus transaksi ${formatRupiah(existing.amount)}` : 'Hapus transaksi'
    );
    if (session) void callGasApi('deleteTransaction', { id }, session.token);
    showToast('Transaksi dihapus.');
  };

  const handleAddBill = (billData: Omit<RecurringBill, 'id' | 'status' | 'paidMonth'>) => {
    const newBill: RecurringBill = {
      id: 'bill-' + Date.now(),
      ...billData,
      status: 'BELUM',
      paidMonth: '',
    };
    updateDataset((prev) => ({ ...prev, bills: [...prev.bills, newBill] }));
    recordLocalEditHistory(
      'TAMBAH',
      'Tagihan Rutin',
      newBill.title,
      `Tambah tagihan ${formatRupiah(newBill.amount)} (tgl ${newBill.dueDay})`
    );
    if (session) void callGasApi('saveBill', { ...newBill }, session.token);
    showToast('Tagihan rutin ditambahkan.');
  };

  const handleToggleBillPaid = (bill: RecurringBill, markPaid: boolean) => {
    if (!session) return;
    const currentMonth = new Date().toISOString().slice(0, 7);
    const updated: RecurringBill = {
      ...bill,
      status: markPaid ? 'LUNAS' : 'BELUM',
      paidMonth: markPaid ? currentMonth : '',
      paidBy: markPaid ? session.userName : '',
    };
    updateDataset((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (b.id === bill.id ? updated : b)),
    }));
    recordLocalEditHistory(
      'UBAH_STATUS',
      'Tagihan Rutin',
      bill.title,
      `Status diubah menjadi ${markPaid ? 'LUNAS' : 'BELUM LUNAS'}`
    );
    void callGasApi('saveBill', { ...updated }, session.token);

    if (markPaid) {
      const expenseTrx: FinanceTransaction = {
        id: 'trx-bill-' + Date.now(),
        date: getTodayDateLocal(),
        type: 'PENGELUARAN',
        category: bill.category,
        title: `Bayar Tagihan: ${bill.title}`,
        amount: bill.amount,
        notes: `Otomatis tercatat dari Tagihan Rutin oleh ${session.userName}`,
        createdBy: session.userName,
        createdByRole: session.role,
      };
      updateDataset((prev) => ({
        ...prev,
        transactions: [expenseTrx, ...prev.transactions],
      }));
      void callGasApi('saveTransaction', { ...expenseTrx }, session.token);
      pushPhoneAndInAppNotification({
        title: `Tagihan Lunas: ${bill.title}`,
        body: `${formatRupiah(bill.amount)} ditandai lunas oleh ${session.userName}.`,
        category: 'KEUANGAN',
        tabTarget: 'keuangan',
      });
      showToast(`${bill.title} ditandai Lunas & dicatat ke Pengeluaran.`);
    } else {
      showToast(`Status ${bill.title} diubah ke Belum Lunas.`);
    }
  };

  const handleDeleteBill = (id: string) => {
    const existing = dataset.bills.find((b) => b.id === id);
    updateDataset((prev) => ({ ...prev, bills: prev.bills.filter((b) => b.id !== id) }));
    recordLocalEditHistory('HAPUS', 'Tagihan Rutin', existing?.title || id, 'Menghapus tagihan rutin');
    if (session) void callGasApi('deleteBill', { id }, session.token);
    showToast('Tagihan rutin dihapus.');
  };

  const handleAddShopping = async (payload: {
    name: string;
    qty: string;
    category: string;
    estimatedPrice: number;
  }) => {
    if (!session) return;
    const duplicate = dataset.shopping.find(
      (s) => !s.movedToExpense && s.name.toLowerCase() === payload.name.toLowerCase()
    );
    if (duplicate) {
      showToast(`"${payload.name}" sudah ada di daftar belanja aktif.`, 'info');
      return;
    }

    const item: ShoppingItem = {
      id: 'shp-' + Date.now(),
      name: payload.name,
      qty: payload.qty,
      category: payload.category,
      estimatedPrice: payload.estimatedPrice,
      checked: false,
      movedToExpense: false,
      addedBy: session.userName,
      updatedAt: getTodayDateLocal(),
    };
    updateDataset((prev) => ({ ...prev, shopping: [item, ...prev.shopping] }));
    recordLocalEditHistory(
      'TAMBAH',
      'Belanja',
      item.name,
      `Tambah item belanja (${item.qty}) estimasi ${formatRupiah(item.estimatedPrice)}`
    );
    void callGasApi('saveShoppingItem', { ...item }, session.token);
    showToast(`"${item.name}" ditambahkan ke daftar belanja.`);
  };

  const handleToggleShoppingChecked = (item: ShoppingItem) => {
    const updated = { ...item, checked: !item.checked };
    updateDataset((prev) => ({
      ...prev,
      shopping: prev.shopping.map((s) => (s.id === item.id ? updated : s)),
    }));
    recordLocalEditHistory(
      'UBAH_STATUS',
      'Belanja',
      item.name,
      updated.checked ? 'Dicentang sudah dibeli' : 'Tanda centang dibatalkan'
    );
    if (session) void callGasApi('saveShoppingItem', { ...updated }, session.token);
  };

  const handleDeleteShopping = (id: string) => {
    const existing = dataset.shopping.find((s) => s.id === id);
    updateDataset((prev) => ({
      ...prev,
      shopping: prev.shopping.filter((s) => s.id !== id),
    }));
    recordLocalEditHistory('HAPUS', 'Belanja', existing?.name || id, 'Menghapus item daftar belanja');
    if (session) void callGasApi('deleteShoppingItem', { id }, session.token);
  };

  const handleMoveCheckedToExpense = () => {
    if (!session) return;
    const checkedItems = dataset.shopping.filter((s) => s.checked && !s.movedToExpense);
    if (checkedItems.length === 0) return;

    const totalAmt = checkedItems.reduce((sum, s) => sum + s.estimatedPrice, 0);
    const names = checkedItems.map((s) => s.name).join(', ');
    const trx: FinanceTransaction = {
      id: 'trx-shp-' + Date.now(),
      date: getTodayDateLocal(),
      type: 'PENGELUARAN',
      category: 'Belanja Dapur & Sembako',
      title: `Belanja Bersama (${checkedItems.length} item)`,
      amount: totalAmt > 0 ? totalAmt : 50000,
      notes: names,
      createdBy: session.userName,
      createdByRole: session.role,
    };

    updateDataset((prev) => ({
      ...prev,
      transactions: [trx, ...prev.transactions],
      shopping: prev.shopping.map((s) =>
        s.checked && !s.movedToExpense ? { ...s, movedToExpense: true } : s
      ),
    }));

    recordLocalEditHistory(
      'TAMBAH',
      'Keuangan & Belanja',
      trx.title,
      `Memindahkan ${checkedItems.length} belanja selesai (${formatRupiah(trx.amount)}) ke pengeluaran`
    );

    void callGasApi('saveTransaction', { ...trx }, session.token);
    checkedItems.forEach((s) => {
      void callGasApi('saveShoppingItem', { ...s, movedToExpense: true }, session.token);
    });
    showToast(`${checkedItems.length} belanja selesai dipindahkan ke Pengeluaran.`);
  };

  const handleAddStock = (payload: {
    name: string;
    category: string;
    quantityNote: string;
    status: StockStatus;
  }) => {
    if (!session) return;
    const stk: PantryStock = {
      id: 'stk-' + Date.now(),
      ...payload,
      updatedBy: session.userName,
      updatedAt: getTodayDateLocal(),
    };
    updateDataset((prev) => ({ ...prev, pantry: [stk, ...prev.pantry] }));
    recordLocalEditHistory('TAMBAH', 'Stok Dapur', stk.name, `Tambah stok (status ${stk.status})`);
    void callGasApi('savePantryStock', { ...stk }, session.token);
    showToast(`Stok "${stk.name}" ditambahkan.`);
  };

  const handleUpdateStockStatus = async (stock: PantryStock, status: StockStatus) => {
    if (!session) return;
    const updated: PantryStock = {
      ...stock,
      status,
      updatedBy: session.userName,
      updatedAt: getTodayDateLocal(),
    };
    updateDataset((prev) => ({
      ...prev,
      pantry: prev.pantry.map((p) => (p.id === stock.id ? updated : p)),
    }));
    recordLocalEditHistory(
      'UBAH_STATUS',
      'Stok Dapur',
      stock.name,
      `Status stok diubah dari ${stock.status} ke ${status}`
    );

    const res = await callGasApi('savePantryStock', { ...updated }, session.token);

    if (status === 'MENIPIS' || status === 'HABIS') {
      const integ = dataset.config.integrations;
      pushPhoneAndInAppNotification({
        title: `Stok ${status}: ${stock.name}`,
        body: `${stock.quantityNote || stock.category} · diperbarui oleh ${session.userName}`,
        category: 'BELANJA',
        tabTarget: 'belanja',
      });
      reportGasNotifyResult(`Stok "${stock.name}" diubah ke ${status}.`, res, {
        title: `Stok ${status}: ${stock.name}`,
        preview: renderNotificationTemplate(integ.templates.shoppingStockTemplate, {
          appName: dataset.config.copy.appName,
          title: stock.name,
          status,
          notes: stock.quantityNote || stock.category,
          user: session.userName,
        }),
        channel: 'WA_GRUP_KELUARGA',
        target: integ.familyGroupName || 'Grup WA Keluarga',
      });
    }
  };

  const handleDeleteStock = (id: string) => {
    const existing = dataset.pantry.find((p) => p.id === id);
    updateDataset((prev) => ({ ...prev, pantry: prev.pantry.filter((p) => p.id !== id) }));
    recordLocalEditHistory('HAPUS', 'Stok Dapur', existing?.name || id, 'Menghapus item stok dapur');
    if (session) void callGasApi('deletePantryStock', { id }, session.token);
  };

  const handlePushStockToShopping = (stock: PantryStock) => {
    void handleAddShopping({
      name: stock.name,
      qty: '1',
      category: stock.category,
      estimatedPrice: 0,
    });
  };

  // ============================================================================
  // RENCANA RIHLAH & BELANJA BARANG HANDLERS
  // ============================================================================
  const handleSavePlan = async (
    payload: Omit<FamilyPlan, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>,
    editingId?: string
  ) => {
    if (!session) return;
    const isEdit = Boolean(editingId);
    const existing = editingId ? dataset.plans.find((p) => p.id === editingId) : undefined;
    const plan: FamilyPlan = {
      id: editingId || 'pln-' + Date.now(),
      ...payload,
      createdBy: existing?.createdBy || session.userName,
      updatedBy: session.userName,
      updatedAt: getTodayDateLocal(),
    };

    updateDataset((prev) => ({
      ...prev,
      plans: isEdit
        ? prev.plans.map((p) => (p.id === plan.id ? plan : p))
        : [plan, ...prev.plans],
    }));

    const catLabel = plan.category === 'RIHLAH' ? 'Rencana Rihlah' : 'Belanja Barang';
    recordLocalEditHistory(
      isEdit ? 'EDIT' : 'TAMBAH',
      catLabel,
      plan.title,
      `${isEdit ? 'Edit' : 'Tambah'} ${catLabel} · Prioritas ${plan.priority} · Estimasi ${formatRupiah(plan.estimatedCost)}`
    );

    const res = await callGasApi('savePlan', { ...plan }, session.token);

    pushPhoneAndInAppNotification({
      title: `${isEdit ? 'Diperbarui' : 'Baru'}: ${plan.title}`,
      body: `${catLabel} · Prioritas ${plan.priority} · Estimasi ${formatRupiah(plan.estimatedCost)}`,
      category: 'RENCANA',
      tabTarget: 'rencana',
    });

    const integ = dataset.config.integrations;
    reportGasNotifyResult(
      isEdit ? `Rencana "${plan.title}" diperbarui.` : `Rencana "${plan.title}" berhasil disimpan.`,
      res,
      {
        title: `${catLabel}: ${plan.title}`,
        preview: renderNotificationTemplate(integ.templates.planTemplate, {
          appName: dataset.config.copy.appName,
          category: catLabel,
          title: plan.title,
          priority: plan.priority,
          amount: formatRupiah(plan.estimatedCost),
          date: plan.targetDate || '-',
          user: session.userName,
          notes: plan.notes || '-',
        }),
        channel: 'WA_GRUP_KELUARGA',
        target: integ.familyGroupName || 'Grup WA Keluarga',
      }
    );
  };

  const handleQuickAddSavings = (plan: FamilyPlan, deltaAmount: number) => {
    if (!session || deltaAmount <= 0) return;
    const updated: FamilyPlan = {
      ...plan,
      savedAmount: plan.savedAmount + deltaAmount,
      updatedBy: session.userName,
      updatedAt: getTodayDateLocal(),
    };
    updateDataset((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === plan.id ? updated : p)),
    }));
    recordLocalEditHistory(
      'EDIT',
      plan.category === 'RIHLAH' ? 'Rencana Rihlah' : 'Belanja Barang',
      plan.title,
      `Tambah dana terkumpul +${formatRupiah(deltaAmount)} (total ${formatRupiah(updated.savedAmount)})`
    );
    void callGasApi('savePlan', { ...updated }, session.token);
    showToast(`Dana "${plan.title}" bertambah ${formatRupiah(deltaAmount)}.`);
  };

  const handleChangePlanStatus = (plan: FamilyPlan, status: PlanStatus) => {
    if (!session) return;
    const updated: FamilyPlan = {
      ...plan,
      status,
      updatedBy: session.userName,
      updatedAt: getTodayDateLocal(),
    };
    updateDataset((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === plan.id ? updated : p)),
    }));
    recordLocalEditHistory(
      'UBAH_STATUS',
      plan.category === 'RIHLAH' ? 'Rencana Rihlah' : 'Belanja Barang',
      plan.title,
      `Status rencana diubah dari ${plan.status} ke ${status}`
    );
    void callGasApi('savePlan', { ...updated }, session.token);
    showToast(`Status "${plan.title}" diubah ke ${status}.`);
  };

  const handleDeletePlan = (id: string) => {
    const existing = dataset.plans.find((p) => p.id === id);
    updateDataset((prev) => ({
      ...prev,
      plans: prev.plans.filter((p) => p.id !== id),
    }));
    recordLocalEditHistory(
      'HAPUS',
      existing?.category === 'RIHLAH' ? 'Rencana Rihlah' : 'Belanja Barang',
      existing?.title || id,
      'Menghapus rencana'
    );
    if (session) void callGasApi('deletePlan', { id }, session.token);
    showToast('Rencana dihapus.');
  };

  const handleSaveMenu = (menu: WeeklyMenu) => {
    if (!session) return;
    const updated = { ...menu, updatedBy: session.userName };
    updateDataset((prev) => ({
      ...prev,
      menus: prev.menus.map((m) => (m.id === menu.id ? updated : m)),
    }));
    recordLocalEditHistory(
      'EDIT',
      'Menu Harian',
      `Menu Hari ${menu.day}`,
      `Pagi: ${menu.breakfast || '-'} · Siang: ${menu.lunch || '-'} · Malam: ${menu.dinner || '-'}`
    );
    void callGasApi('saveWeeklyMenu', { ...updated }, session.token);
    showToast(`Menu hari ${menu.day} diperbarui.`);
  };

  const handlePushIngredientsToShopping = (day: string, ingredients: string[]) => {
    if (!session) return;
    let addedCount = 0;
    const existingNames = new Set(
      dataset.shopping.filter((s) => !s.movedToExpense).map((s) => s.name.toLowerCase())
    );
    const newItems: ShoppingItem[] = [];
    ingredients.forEach((ing, i) => {
      if (!existingNames.has(ing.toLowerCase())) {
        addedCount++;
        newItems.push({
          id: `shp-mn-${Date.now()}-${i}`,
          name: ing,
          qty: 'Secukupnya',
          category: `Bahan Menu ${day}`,
          estimatedPrice: 0,
          checked: false,
          movedToExpense: false,
          addedBy: session.userName,
          updatedAt: getTodayDateLocal(),
        });
      }
    });
    if (addedCount === 0) {
      showToast(`Semua bahan menu hari ${day} sudah ada di daftar belanja.`, 'info');
      return;
    }
    updateDataset((prev) => ({
      ...prev,
      shopping: [...newItems, ...prev.shopping],
    }));
    recordLocalEditHistory(
      'TAMBAH',
      'Belanja',
      `Bahan Menu ${day}`,
      `Mengirim ${addedCount} bahan masakan ke daftar belanja`
    );
    newItems.forEach((it) => {
      void callGasApi('saveShoppingItem', { ...it }, session.token);
    });
    showToast(`${addedCount} bahan menu ${day} dikirim ke daftar belanja.`);
  };

  const handleAddAgenda = async (payload: {
    title: string;
    date: string;
    time: string;
    assignee: string;
    type: 'TUGAS' | 'AGENDA' | 'TAGIHAN' | 'ALARM';
    remindGroupWa: boolean;
    remindPrivateWa: boolean;
    remindEmail: boolean;
    notes: string;
  }) => {
    if (!session) return;
    const agd: FamilyAgenda = {
      id: 'agd-' + Date.now(),
      ...payload,
      done: false,
      reminderSent: false,
      createdBy: session.userName,
    };
    updateDataset((prev) => ({ ...prev, agendas: [agd, ...prev.agendas] }));
    recordLocalEditHistory(
      'TAMBAH',
      'Tugas & Alarm',
      agd.title,
      `Jadwal ${agd.date} ${agd.time} · PJ: ${agd.assignee} (${agd.type})`
    );
    const res = await callGasApi('saveAgenda', { ...agd }, session.token);

    pushPhoneAndInAppNotification({
      title: `Jadwal Baru: ${agd.title}`,
      body: `${agd.date} pukul ${agd.time} · PJ: ${agd.assignee}`,
      category: 'ALARM',
      tabTarget: 'agenda',
    });

    reportGasNotifyResult('Tugas & alarm pengingat dijadwalkan.', res);
  };

  const handleToggleAgendaDone = (agd: FamilyAgenda) => {
    const updated = { ...agd, done: !agd.done };
    updateDataset((prev) => ({
      ...prev,
      agendas: prev.agendas.map((a) => (a.id === agd.id ? updated : a)),
    }));
    recordLocalEditHistory(
      'UBAH_STATUS',
      'Tugas & Alarm',
      agd.title,
      updated.done ? 'Ditandai selesai' : 'Dibuka kembali menjadi aktif'
    );
    if (session) void callGasApi('saveAgenda', { ...updated }, session.token);
  };

  const handleDeleteAgenda = (id: string) => {
    const existing = dataset.agendas.find((a) => a.id === id);
    updateDataset((prev) => ({ ...prev, agendas: prev.agendas.filter((a) => a.id !== id) }));
    recordLocalEditHistory('HAPUS', 'Tugas & Alarm', existing?.title || id, 'Menghapus tugas/alarm');
    if (session) void callGasApi('deleteAgenda', { id }, session.token);
  };

  const handleUploadVaultDocument = async (payload: {
    title: string;
    category: string;
    notes: string;
    fileBase64?: string;
    fileName: string;
    mimeType: string;
  }) => {
    if (!session) return;
    const docId = 'doc-' + Date.now();
    const res = await callGasApi<{ id: string; fileUrl: string; fileName: string }>(
      'uploadVaultDocument',
      { id: docId, ...payload },
      session.token
    );

    const fileUrl =
      res?.status === 'success' && res.data?.fileUrl
        ? res.data.fileUrl
        : payload.fileBase64 || 'https://drive.google.com';

    updateDataset((prev) => ({
      ...prev,
      vaultDocs: [
        {
          id: docId,
          title: payload.title,
          category: payload.category,
          fileName: payload.fileName,
          fileUrl,
          mimeType: payload.mimeType,
          uploadedBy: session.userName,
          uploadedAt: getTodayDateLocal(),
          notes: payload.notes,
        },
        ...prev.vaultDocs,
      ],
    }));

    recordLocalEditHistory(
      'TAMBAH',
      'Brankas',
      payload.title,
      `Unggah berkas ${payload.fileName} (${payload.category})`
    );

    showToast(
      res?.status === 'success'
        ? 'Berkas terunggah ke sub-folder Google Drive.'
        : 'Berkas tersimpan di arsip perangkat.'
    );
  };

  const handleDeleteVaultDocument = (id: string) => {
    const existing = dataset.vaultDocs.find((d) => d.id === id);
    updateDataset((prev) => ({
      ...prev,
      vaultDocs: prev.vaultDocs.filter((d) => d.id !== id),
    }));
    recordLocalEditHistory('HAPUS', 'Brankas', existing?.title || id, 'Menghapus dokumen brankas');
    if (session) void callGasApi('deleteVaultDocument', { id }, session.token);
  };

  const handleAddQuickNote = (payload: { title: string; category: string; content: string }) => {
    if (!session) return;
    const note = {
      id: 'nt-' + Date.now(),
      ...payload,
      updatedBy: session.userName,
      updatedAt: getTodayDateLocal(),
    };
    updateDataset((prev) => ({ ...prev, quickNotes: [note, ...prev.quickNotes] }));
    recordLocalEditHistory('TAMBAH', 'Catatan Cepat', note.title, `Tambah catatan (${note.category})`);
    void callGasApi('saveQuickNote', { ...note }, session.token);
    showToast('Catatan cepat disimpan.');
  };

  const handleDeleteQuickNote = (id: string) => {
    const existing = dataset.quickNotes.find((n) => n.id === id);
    updateDataset((prev) => ({
      ...prev,
      quickNotes: prev.quickNotes.filter((n) => n.id !== id),
    }));
    recordLocalEditHistory('HAPUS', 'Catatan Cepat', existing?.title || id, 'Menghapus catatan cepat');
    if (session) void callGasApi('deleteQuickNote', { id }, session.token);
  };

  // ============================================================================
  // ADMIN HANDLERS (CONFIG, USERS, CATEGORIES, TEST NOTIFICATIONS, LOGS)
  // ============================================================================
  const handleSaveAdminConfig = async (config: AppConfig) => {
    if (!session || session.role !== 'ADMIN') return;
    saveGasUrl(config.integrations.gasWebAppUrl);
    updateDataset((prev) => ({ ...prev, config }));
    recordLocalEditHistory(
      'PENGATURAN',
      'Pengaturan Admin',
      `Konfigurasi ${config.copy.appName}`,
      `Memperbarui branding, grup WA (${config.integrations.waProvider}), atau template notifikasi`
    );
    const res = await callGasApi(
      'saveAdminConfig',
      { ...config },
      session.token,
      config.integrations.gasWebAppUrl
    );
    if (res?.status === 'error') showToast(res.message, 'error');
  };

  const handleUploadBrandLogo = async (payload: {
    fileBase64: string;
    fileName: string;
    mimeType: string;
  }): Promise<string | null> => {
    if (!session || session.role !== 'ADMIN') return null;
    const res = await callGasApi<{ logoUrl: string }>('uploadBrandLogo', payload, session.token);
    if (res?.status === 'success' && res.data?.logoUrl) return res.data.logoUrl;
    return payload.fileBase64;
  };

  const handleSaveAdminUsers = async (users: UserAccount[]) => {
    if (!session || session.role !== 'ADMIN') return;
    updateDataset((prev) => ({ ...prev, users }));
    recordLocalEditHistory(
      'PENGATURAN',
      'Akun Keluarga',
      'Manajemen Pengguna & PIN',
      `Memperbarui data ${users.length} akun keluarga`
    );
    const res = await callGasApi('saveAdminUsers', { users }, session.token);
    if (res?.status === 'error') showToast(res.message, 'error');
  };

  const handleSaveAdminCategories = async (categories: BudgetCategory[]) => {
    if (!session || session.role !== 'ADMIN') return;
    updateDataset((prev) => ({ ...prev, categories }));
    recordLocalEditHistory(
      'PENGATURAN',
      'Kategori Anggaran',
      'Daftar Kategori',
      `Memperbarui ${categories.length} kategori anggaran`
    );
    const res = await callGasApi('saveAdminCategories', { categories }, session.token);
    if (res?.status === 'error') showToast(res.message, 'error');
  };

  const handleTestBackendConnection = async (gasUrl: string) => {
    const trimmed = gasUrl.trim();
    saveGasUrl(trimmed);
    updateDataset((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        integrations: { ...prev.config.integrations, gasWebAppUrl: trimmed },
      },
    }));
    if (!trimmed) {
      showToast('URL kosong — mode lokal perangkat aktif.', 'info');
      return;
    }
    try {
      const res = await fetch(`${trimmed}${trimmed.includes('?') ? '&' : '?'}action=ping`);
      const json = await res.json();
      if (json?.status === 'success') {
        showToast(`Koneksi ke Google Apps Script (${json?.data?.version || 'v2.1'}) berhasil!`);
        await syncWithBackend(true);
      } else {
        showToast(json?.message || 'Respon server tidak sesuai.', 'error');
      }
    } catch {
      showToast('Tidak dapat menjangkau URL Web App. Pastikan akses disetel "Anyone".', 'error');
    }
  };

  const handleFetchWaGroups = async (integrations: IntegrationConfig): Promise<{
    ok: boolean;
    groups: WaGroupInfo[];
    message: string;
    warning?: string;
  }> => {
    if (!session || session.role !== 'ADMIN') {
      return { ok: false, groups: [], message: 'Akses khusus Admin.' };
    }
    const targetGasUrl = (integrations.gasWebAppUrl || getSavedGasUrl()).trim();
    if (!targetGasUrl) {
      return {
        ok: false,
        groups: [],
        message: 'URL Google Apps Script belum terhubung. Simpan URL Web App terlebih dahulu.',
      };
    }
    const res = await callGasApi<{
      ok: boolean;
      groups: WaGroupInfo[];
      message: string;
      warning?: string;
    }>('fetchWaGroups', { integrations }, session.token, targetGasUrl);

    if (res?.status === 'success' && res.data) {
      showToast(res.data.message || 'Daftar grup WA berhasil dimuat.');
      return {
        ok: true,
        groups: Array.isArray(res.data.groups) ? res.data.groups : [],
        message: res.data.message || 'Daftar grup WA berhasil dimuat.',
        warning: res.data.warning,
      };
    }

    const errMsg =
      res?.message ||
      'Gagal memuat daftar grup WA. Pastikan Code.gs v2.2 sudah di-deploy (New version) dan kredensial WA Gateway sudah terisi.';
    showToast(errMsg, 'error');
    return { ok: false, groups: [], message: errMsg };
  };

  const handleTestReminderNow = async () => {
    if (!session || session.role !== 'ADMIN') return;
    if (!getSavedGasUrl()) {
      showToast('Hubungkan URL Google Apps Script terlebih dahulu untuk mengirim WA/Email nyata.', 'info');
      return;
    }
    const res = await callGasApi<{ sentCount: number; failedCount?: number; errors?: string[] }>(
      'testReminderNow',
      {},
      session.token
    );
    if (res?.status === 'success') {
      const sent = res.data?.sentCount || 0;
      const failed = res.data?.failedCount || 0;
      if (failed > 0) {
        showToast(
          `Pengingat diproses: ${sent} terkirim, ${failed} gagal (${res.data?.errors?.[0] || 'cek Log'}).`,
          'error'
        );
      } else {
        showToast(`Trigger pengingat selesai (${sent} pengingat terkirim via WA/Email).`);
      }
    } else {
      showToast(res?.message || 'Gagal menjalankan pengingat.', 'error');
    }
  };

  const handleSendTestNotification = async (payload: {
    channel: NotificationLogEntry['channel'];
    message: string;
    dryRun: boolean;
  }) => {
    if (!session || session.role !== 'ADMIN') return;
    const integ = dataset.config.integrations;

    if (payload.channel === 'APP_HP') {
      pushPhoneAndInAppNotification({
        title: `${dataset.config.copy.appName} — Uji Notifikasi HP`,
        body: payload.message.slice(0, 160),
        category: 'SISTEM',
        tabTarget: 'log',
        logChannel: true,
      });
      showToast('Notifikasi uji dikirim ke aplikasi HP ini.');
      return;
    }

    const targetLabel =
      payload.channel === 'WA_GRUP_KELUARGA'
        ? integ.familyGroupName || 'Grup WA Keluarga'
        : payload.channel === 'WA_GRUP_ADMIN'
          ? integ.adminGroupName || 'Grup WA Admin'
          : payload.channel === 'WA_JAPRI'
            ? integ.waRecipientSuami
            : integ.notificationEmails;

    if (!payload.dryRun && getSavedGasUrl()) {
      const res = await callGasApi('sendTestNotification', payload, session.token);
      if (res?.status === 'success') {
        appendLocalNotificationLog({
          eventType: 'SIMULATION',
          channel: payload.channel,
          target: targetLabel,
          title: 'Uji Kirim Admin',
          messagePreview: payload.message.slice(0, 180),
          status: 'SENT',
          provider: payload.channel === 'EMAIL' ? 'MailApp' : integ.waProvider,
          responseMs: 210,
          triggeredBy: session.userName,
        });
        showToast(res.message);
      } else {
        appendLocalNotificationLog({
          eventType: 'SIMULATION',
          channel: payload.channel,
          target: targetLabel,
          title: 'Uji Kirim Admin',
          messagePreview: payload.message.slice(0, 180),
          status: 'FAILED',
          provider: payload.channel === 'EMAIL' ? 'MailApp' : integ.waProvider,
          responseMs: 180,
          triggeredBy: session.userName,
          errorDetail: res?.message || 'Gagal terkirim',
        });
        showToast(res?.message || 'Gagal mengirim uji notifikasi.', 'error');
      }
      return;
    }

    appendLocalNotificationLog({
      eventType: 'SIMULATION',
      channel: payload.channel,
      target: payload.dryRun ? `Simulasi (${targetLabel})` : targetLabel,
      title: payload.dryRun ? 'Simulasi Template' : 'Uji Kirim (Mode Lokal)',
      messagePreview: payload.message.slice(0, 180),
      status: 'SIMULATED',
      provider: payload.channel === 'EMAIL' ? 'MailApp' : integ.waProvider,
      responseMs: 14,
      triggeredBy: session.userName,
    });
    showToast(
      payload.dryRun
        ? 'Simulasi template berhasil dicatat ke riwayat log.'
        : 'Tercatat sebagai simulasi (hubungkan URL Code.gs untuk kirim WA/Email nyata).'
    );
  };

  const handleSendAdminQuotaReportNow = async () => {
    if (!session || session.role !== 'ADMIN') return;
    const integ = dataset.config.integrations;
    const diag = dataset.diagnostics;
    const limit = Math.max(1, integ.dailyWaQuotaLimit || 500);
    const pct = Math.min(100, Math.round((diag.waSentToday / limit) * 100));
    const preview = renderNotificationTemplate(integ.templates.adminQuotaTemplate, {
      appName: dataset.config.copy.appName,
      date: diag.dateWita,
      time: getCurrentHHmmLocal(),
      provider: integ.waProvider.toUpperCase(),
      waSentToday: diag.waSentToday,
      dailyLimit: limit,
      pct,
      emailSentToday: diag.emailSentToday,
      failedToday: diag.failedToday,
    });

    if (getSavedGasUrl()) {
      const res = await callGasApi('sendAdminQuotaReportNow', {}, session.token);
      if (res?.status === 'success') {
        appendLocalNotificationLog({
          eventType: 'ADMIN_QUOTA',
          channel: 'WA_GRUP_ADMIN',
          target: integ.adminGroupName || 'Grup WA Admin',
          title: 'Laporan Cek Kuota ke Grup Admin',
          messagePreview: preview.slice(0, 180),
          status: 'SENT',
          provider: integ.waProvider,
          responseMs: 245,
          triggeredBy: session.userName,
        });
        showToast(res.message || 'Laporan kuota berhasil dikirim ke Grup WA Admin.');
        return;
      }
      showToast(res?.message || 'Gagal mengirim laporan kuota.', 'error');
      return;
    }

    appendLocalNotificationLog({
      eventType: 'ADMIN_QUOTA',
      channel: 'WA_GRUP_ADMIN',
      target: integ.adminGroupName || 'Grup WA Admin',
      title: 'Laporan Cek Kuota (Simulasi Lokal)',
      messagePreview: preview.slice(0, 180),
      status: 'SIMULATED',
      provider: integ.waProvider,
      responseMs: 18,
      triggeredBy: session.userName,
    });
    showToast('Laporan kuota dicatat ke log (hubungkan Code.gs untuk kirim WA nyata).', 'info');
  };

  const handleClearLogs = async () => {
    if (!session || session.role !== 'ADMIN') return;
    updateDataset((prev) => ({ ...prev, notificationLogs: [] }));
    if (getSavedGasUrl()) {
      await callGasApi('clearNotificationLogs', {}, session.token);
    }
    showToast('Riwayat log notifikasi dibersihkan.');
  };

  // ============================================================================
  // CATEGORIZED LEFT SIDEBAR MENU DEFINITION
  // ============================================================================
  const copy = dataset.config.copy;
  const unreadNotifCount = useMemo(
    () => inAppNotifs.filter((n) => !n.read).length,
    [inAppNotifs]
  );

  const sidebarGroups = useMemo(() => {
    const groups: Array<{
      category: string;
      items: Array<{ key: TabKey; label: string; icon: React.ReactNode }>;
    }> = [
      {
        category: 'Ringkasan',
        items: [{ key: 'beranda', label: copy.menuBeranda, icon: <Home className="w-4 h-4" /> }],
      },
      {
        category: 'Keuangan & Belanja',
        items: [
          { key: 'keuangan', label: copy.menuKeuangan, icon: <Wallet className="w-4 h-4" /> },
          { key: 'belanja', label: copy.menuBelanja, icon: <ShoppingBasket className="w-4 h-4" /> },
          { key: 'rencana', label: copy.menuRencana, icon: <Compass className="w-4 h-4" /> },
        ],
      },
      {
        category: 'Harian & Pengingat',
        items: [
          { key: 'menu', label: copy.menuMenuHarian, icon: <UtensilsCrossed className="w-4 h-4" /> },
          { key: 'agenda', label: copy.menuAgenda, icon: <AlarmClock className="w-4 h-4" /> },
        ],
      },
      {
        category: 'Arsip Keluarga',
        items: [
          { key: 'brankas', label: copy.menuBrankas, icon: <FolderLock className="w-4 h-4" /> },
        ],
      },
    ];

    if (session?.role === 'ADMIN') {
      groups.push({
        category: 'Sistem & Admin',
        items: [
          { key: 'log', label: copy.menuLog, icon: <Activity className="w-4 h-4" /> },
          { key: 'pengaturan', label: copy.menuPengaturan, icon: <Settings className="w-4 h-4" /> },
        ],
      });
    }
    return groups;
  }, [copy, session?.role]);

  if (!session) {
    return (
      <>
        <LoginScreen
          copy={dataset.config.copy}
          users={dataset.users}
          gasUrl={dataset.config.integrations.gasWebAppUrl}
          onSaveGasUrl={(url) => {
            saveGasUrl(url);
            updateDataset((prev) => ({
              ...prev,
              config: {
                ...prev.config,
                integrations: { ...prev.config.integrations, gasWebAppUrl: url },
              },
            }));
          }}
          onLogin={handleLogin}
          activeTheme={activeTheme}
          activeMode={activeMode}
          onToggleMode={() => handleChangeMode(activeMode === 'dark' ? 'light' : 'dark')}
        />
        <OfflineBanner />
      </>
    );
  }

  const renderSidebarContent = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full">
      {/* Sidebar Brand Header + Notification Bell */}
      <div className="px-4 h-16 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => navigateTab('beranda')}
          className="flex items-center gap-2.5 min-h-[44px] min-w-0 text-left"
        >
          <BrandLogo logoUrl={copy.logoUrl} appName={copy.appName} size="sm" />
          <div className="min-w-0">
            <p className="font-display font-bold text-base tracking-tight truncate leading-tight">
              {copy.appName}
            </p>
            <p className="text-[10px] text-[var(--text-muted)] truncate leading-tight">
              {copy.tagline}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {!isMobileDrawer && (
            <button
              type="button"
              onClick={() => setNotifCenterOpen(true)}
              className="relative min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)] transition-colors"
              aria-label="Pusat Notifikasi HP"
              title="Pusat Notifikasi HP"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span
                  className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center font-mono-num"
                  style={{ background: 'var(--danger)' }}
                >
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </button>
          )}
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)]"
              aria-label="Tutup menu samping"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Quick Add CTA inside Sidebar */}
      <div className="px-3.5 pt-4 pb-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setQuickAddState({ open: true, mode: 'KEUANGAN' });
          }}
          className="rk-btn-primary w-full py-2.5 px-3.5 text-xs font-semibold flex items-center justify-center gap-2 min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          <span>{copy.quickAddLabel}</span>
        </button>
      </div>

      {/* Categorized Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5" aria-label="Menu utama samping kiri">
        {sidebarGroups.map((group) => (
          <div key={group.category} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold text-[var(--text-muted)]">
              {group.category}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => navigateTab(item.key)}
                    className="relative w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-left text-sm transition-colors"
                    style={{
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobileDrawer ? 'drawerActiveBg' : 'sidebarActiveBg'}
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        className="rk-sidebar-active absolute inset-0 rounded-xl -z-10"
                        style={{ background: 'var(--accent-soft)' }}
                      />
                    )}
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sidebar Bottom User & Theme Profile Button */}
      <div className="p-3 border-t border-[var(--border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setProfileOpen(true);
          }}
          className="w-full p-2.5 rounded-xl flex items-center gap-3 text-left hover:bg-[var(--bg-surface-2)] transition-colors min-h-[52px]"
        >
          <RoleAvatar role={session.role} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate">{session.userName}</p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              Tema &amp; Mode · {activeMode === 'dark' ? 'Gelap' : 'Terang'}
            </p>
          </div>
          <Palette className="w-4 h-4 text-[var(--accent)] shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopProgressBar active={syncing} />
      <SyncStatusChip active={syncing} />
      {/* FIXED LEFT SIDEBAR (DESKTOP lg+) */}
      <aside
        className="rk-sidebar hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-[var(--border-subtle)]"
        style={{
          background: 'var(--bg-nav)',
          backdropFilter: 'blur(18px) saturate(140%)',
        }}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* SMOOTH SLIDING LEFT DRAWER (MOBILE / TABLET < lg) */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="rk-sidebar fixed inset-y-0 left-0 z-50 w-72 max-w-[84vw] border-r border-[var(--border-subtle)] shadow-2xl lg:hidden"
              style={{
                background: 'var(--bg-surface)',
              }}
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Compact Mobile-Only Top Bar (Left drawer toggle + Brand + Notification Bell + Profile) */}
        <header className="lg:hidden rk-top-bar sticky top-0 z-30 h-14 px-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)]"
            aria-label="Buka menu navigasi samping kiri"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo logoUrl={copy.logoUrl} appName={copy.appName} size="sm" />
            <span className="font-display font-bold text-base truncate">{copy.appName}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setNotifCenterOpen(true)}
              className="relative min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl hover:bg-[var(--bg-surface-2)]"
              aria-label="Buka pusat notifikasi HP"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifCount > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center font-mono-num"
                  style={{ background: 'var(--danger)' }}
                >
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl"
              aria-label="Buka profil dan tema"
            >
              <RoleAvatar role={session.role} size="sm" />
            </button>
          </div>
        </header>

        {/* Smooth Sliding Page Workspace */}
        <main className="flex-1 w-[97%] max-w-[1440px] mx-auto px-2 sm:px-5 py-5 sm:py-7 overflow-x-clip">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: slideDir * 22 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: slideDir * -18 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'beranda' && (
                <HomeView
                  dataset={dataset}
                  session={session}
                  activeTheme={activeTheme}
                  onNavigate={navigateTab}
                  onOpenQuickAdd={(mode) => setQuickAddState({ open: true, mode })}
                  onPushStockToShopping={handlePushStockToShopping}
                  onPushIngredientsToShopping={handlePushIngredientsToShopping}
                />
              )}

              {activeTab === 'keuangan' && (
                <FinanceView
                  dataset={dataset}
                  onOpenQuickAdd={(mode) => setQuickAddState({ open: true, mode })}
                  onDeleteTransaction={handleDeleteTransaction}
                  onToggleBillPaid={handleToggleBillPaid}
                  onAddBill={handleAddBill}
                  onDeleteBill={handleDeleteBill}
                />
              )}

              {activeTab === 'belanja' && (
                <ShoppingView
                  dataset={dataset}
                  onAddShopping={handleAddShopping}
                  onToggleShoppingChecked={handleToggleShoppingChecked}
                  onDeleteShopping={handleDeleteShopping}
                  onMoveCheckedToExpense={handleMoveCheckedToExpense}
                  onAddStock={handleAddStock}
                  onUpdateStockStatus={handleUpdateStockStatus}
                  onDeleteStock={handleDeleteStock}
                  onPushStockToShopping={handlePushStockToShopping}
                />
              )}

              {activeTab === 'rencana' && (
                <PlansView
                  dataset={dataset}
                  onSavePlan={handleSavePlan}
                  onDeletePlan={handleDeletePlan}
                  onQuickAddSavings={handleQuickAddSavings}
                  onChangeStatus={handleChangePlanStatus}
                />
              )}

              {activeTab === 'menu' && (
                <MenuView
                  dataset={dataset}
                  onSaveMenu={handleSaveMenu}
                  onPushIngredientsToShopping={handlePushIngredientsToShopping}
                />
              )}

              {activeTab === 'agenda' && (
                <AgendaView
                  dataset={dataset}
                  onOpenQuickAdd={(mode) => setQuickAddState({ open: true, mode })}
                  onToggleAgendaDone={handleToggleAgendaDone}
                  onDeleteAgenda={handleDeleteAgenda}
                />
              )}

              {activeTab === 'brankas' && (
                <VaultView
                  dataset={dataset}
                  onUploadDocument={handleUploadVaultDocument}
                  onDeleteDocument={handleDeleteVaultDocument}
                  onAddQuickNote={handleAddQuickNote}
                  onDeleteQuickNote={handleDeleteQuickNote}
                />
              )}

              {activeTab === 'log' && (
                <LogsView
                  dataset={dataset}
                  session={session}
                  onSendTestNotification={handleSendTestNotification}
                  onSendAdminQuotaReportNow={handleSendAdminQuotaReportNow}
                  onClearLogs={handleClearLogs}
                />
              )}

              {activeTab === 'pengaturan' && (
                <AdminSettingsView
                  dataset={dataset}
                  session={session}
                  onSaveConfig={handleSaveAdminConfig}
                  onUploadLogo={handleUploadBrandLogo}
                  onSaveUsers={handleSaveAdminUsers}
                  onSaveCategories={handleSaveAdminCategories}
                  onTestBackendConnection={handleTestBackendConnection}
                  onTestReminderNow={handleTestReminderNow}
                  onFetchWaGroups={handleFetchWaGroups}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Notification Center Slide-Over (HP & In-App Alerts) */}
      <NotificationCenterModal
        open={notifCenterOpen}
        onClose={() => setNotifCenterOpen(false)}
        appName={copy.appName}
        permission={notifPermission}
        notifications={inAppNotifs}
        onRequestPermission={handleRequestPhoneNotif}
        onTestPhoneNotification={handleTestPhoneNotif}
        onMarkAllRead={handleMarkAllNotifsRead}
        onClearAll={handleClearInAppNotifs}
        onNavigateTab={navigateTab}
      />

      {/* Independent Per-User Theme & Profile Sheet */}
      <ThemeProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        session={session}
        appName={copy.appName}
        activeTheme={activeTheme}
        activeMode={activeMode}
        notifPermission={notifPermission}
        onRequestPhoneNotif={handleRequestPhoneNotif}
        onTestPhoneNotif={handleTestPhoneNotif}
        onChangeTheme={handleChangeTheme}
        onChangeMode={handleChangeMode}
        onSyncNow={() => void syncWithBackend(false)}
        syncing={syncing}
        gasConnected={Boolean(getSavedGasUrl())}
        onOpenAdminSettings={
          session.role === 'ADMIN' ? () => navigateTab('pengaturan') : undefined
        }
        onLogout={handleLogout}
      />

      {/* Quick Add Sheet */}
      <QuickAddSheet
        open={quickAddState.open}
        initialMode={quickAddState.mode}
        onClose={() => setQuickAddState((s) => ({ ...s, open: false }))}
        session={session}
        categories={dataset.categories}
        onAddTransaction={handleAddTransaction}
        onAddShopping={handleAddShopping}
        onAddPlan={async (payload) => {
          await handleSavePlan(payload);
        }}
        onAddAgenda={handleAddAgenda}
      />

      {/* Smooth Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-50 px-4 py-3 rounded-xl text-xs font-semibold shadow-lg"
            style={{
              background:
                toast.type === 'error'
                  ? 'var(--danger)'
                  : toast.type === 'info'
                    ? 'var(--bg-surface)'
                    : 'var(--accent)',
              color: toast.type === 'info' ? 'var(--text-primary)' : '#FFFFFF',
              border: toast.type === 'info' ? '1px solid var(--border-strong)' : 'none',
            }}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineBanner />
    </div>
  );
}
