export type UserRole = 'SUAMI' | 'ISTRI' | 'ADMIN';

export type ThemeId =
  | 'dashboard-modern'
  | 'neumorphism-soft'
  | 'gradient-flow'
  | 'creative-illustration'
  | 'soft-clay'
  | 'neon'
  | 'liquid-glass';

export type ColorMode = 'light' | 'dark';

export type TabKey =
  | 'beranda'
  | 'keuangan'
  | 'belanja'
  | 'rencana'
  | 'menu'
  | 'agenda'
  | 'brankas'
  | 'log'
  | 'pengaturan';

export interface UserThemePref {
  themeId: ThemeId;
  colorMode: ColorMode;
  updatedAt?: string;
}

export interface UserAccount {
  id: string;
  role: UserRole;
  name: string;
  pin: string;
  whatsapp: string; // Always formatted as text starting with 628...
  email: string;
  themeId: ThemeId;
  colorMode: ColorMode;
}

export interface SessionState {
  token: string;
  userId: string;
  role: UserRole;
  userName: string;
  loggedInAt: string;
}

export interface BudgetCategory {
  id: string;
  name: string;
  type: 'PENGELUARAN' | 'PEMASUKAN' | 'TABUNGAN';
  monthlyLimit: number;
}

export interface FinanceTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'PEMASUKAN' | 'PENGELUARAN' | 'TABUNGAN';
  category: string;
  title: string;
  amount: number;
  notes: string;
  createdBy: string;
  createdByRole: UserRole;
}

export interface RecurringBill {
  id: string;
  title: string;
  category: string;
  amount: number;
  dueDay: number;
  status: 'BELUM' | 'LUNAS';
  paidMonth: string; // YYYY-MM
  paidBy?: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  qty: string;
  category: string;
  estimatedPrice: number;
  checked: boolean;
  movedToExpense: boolean;
  addedBy: string;
  updatedAt: string;
}

export type StockStatus = 'AMAN' | 'MENIPIS' | 'HABIS';

export interface PantryStock {
  id: string;
  name: string;
  category: string;
  quantityNote: string;
  status: StockStatus;
  updatedBy: string;
  updatedAt: string;
}

export type PlanCategory = 'RIHLAH' | 'BELANJA_BARANG';
export type PlanPriority = 'TINGGI' | 'SEDANG' | 'RENDAH';
export type PlanStatus = 'RENCANA' | 'DIPERSIAPKAN' | 'TERLAKSANA' | 'DITUNDA';

export interface FamilyPlan {
  id: string;
  category: PlanCategory;
  title: string;
  locationOrStore: string;
  targetDate: string; // YYYY-MM-DD
  estimatedCost: number;
  savedAmount: number;
  priority: PlanPriority;
  status: PlanStatus;
  notes: string;
  createdBy: string;
  updatedBy: string;
  updatedAt: string;
}

export interface WeeklyMenu {
  id: string;
  day: string;
  breakfast: string;
  lunch: string;
  dinner: string;
  ingredients: string[];
  updatedBy: string;
}

export type AgendaChannelTarget = 'GRUP_WA' | 'JAPRI_WA' | 'EMAIL';

export interface FamilyAgenda {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  assignee: string; // Suami / Istri / Bersama
  type: 'TUGAS' | 'AGENDA' | 'TAGIHAN' | 'ALARM';
  done: boolean;
  remindGroupWa: boolean;
  remindPrivateWa: boolean;
  remindEmail: boolean;
  reminderSent: boolean;
  reminderSentAt?: string;
  notes: string;
  createdBy: string;
}

export interface VaultDocument {
  id: string;
  title: string;
  category: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  uploadedBy: string;
  uploadedAt: string;
  notes: string;
}

export interface FamilyQuickNote {
  id: string;
  title: string;
  category: string;
  content: string;
  updatedBy: string;
  updatedAt: string;
}

export type EditActionType = 'TAMBAH' | 'EDIT' | 'HAPUS' | 'UBAH_STATUS' | 'PENGATURAN';

export interface EditHistoryEntry {
  id: string;
  timestamp: string; // ISO string
  actorRole: UserRole;
  actorName: string;
  action: EditActionType;
  module: string;
  itemTitle: string;
  detail: string;
}

export interface InAppNotification {
  id: string;
  timestamp: string;
  title: string;
  body: string;
  category: 'ALARM' | 'KEUANGAN' | 'RENCANA' | 'BELANJA' | 'SISTEM';
  read: boolean;
  tabTarget?: TabKey;
}

export interface WhiteLabelCopy {
  appName: string;
  tagline: string;
  logoUrl: string;
  greetingPrefix: string;
  homeSummaryTitle: string;
  menuBeranda: string;
  menuKeuangan: string;
  menuBelanja: string;
  menuRencana: string;
  menuMenuHarian: string;
  menuAgenda: string;
  menuBrankas: string;
  menuLog: string;
  menuPengaturan: string;
  quickAddLabel: string;
  financeHeader: string;
  shoppingHeader: string;
  plansHeader: string;
  menuHeader: string;
  agendaHeader: string;
  vaultHeader: string;
  logHeader: string;
}

export interface NotificationChannelConfig {
  inputNotifyGroup: boolean;
  inputNotifyPrivate: boolean;
  inputNotifyEmail: boolean;
  reminderNotifyGroup: boolean;
  reminderNotifyPrivate: boolean;
  reminderNotifyEmail: boolean;
  adminNotifyGroup: boolean;
  adminNotifyEmail: boolean;
}

export interface NotificationTemplates {
  transactionTemplate: string;
  shoppingStockTemplate: string;
  planTemplate: string;
  reminderTemplate: string;
  adminQuotaTemplate: string;
}

export type WaProviderId = 'wapisender' | 'fonnte' | 'rechat';

export interface WaGroupInfo {
  id: string;
  name: string;
  membersCount?: number;
  source?: 'gateway_api' | 'webhook_history';
}

export interface IntegrationConfig {
  gasWebAppUrl: string;
  driveRootFolderId: string;
  driveVaultFolderId: string;
  // 3 Provider WA Gateway (Wapisender, Fonnte, MiPOS/ReChat — disimpan terpisah tanpa saling menimpa)
  waProvider: WaProviderId;
  // 1) Wapisender (https://wapisender.id/api-docs)
  wapisenderBaseUrl: string;
  wapisenderDeviceKey: string;
  wapisenderApiKey: string;
  waSimulateTyping: boolean;
  waPriorityAdmin: boolean;
  // 2) Fonnte (https://docs.fonnte.com/)
  fonnteBaseUrl: string;
  fonnteToken: string;
  fonnteCountryCode: string;
  fonnteTyping: boolean;
  fonnteDelay: string;
  // 3) MiPOS / ReChat (https://www.rechat.id/account/api)
  rechatEndpointUrl: string;
  rechatGroupsEndpointUrl: string;
  rechatDeviceId: string;
  rechatApiKey: string;
  // Grup WA & Tujuan Notifikasi (Modul 08: terpusat di Pengaturan)
  familyGroupId: string;
  familyGroupName: string;
  adminGroupId: string;
  adminGroupName: string;
  quotaCheckKeywords: string;
  dailyWaQuotaLimit: number;
  quotaLowThresholdPct: number;
  quotaNotifyMode: 'low_only' | 'always';
  waRecipientSuami: string;
  waRecipientIstri: string;
  notificationEmails: string;
  adminNotificationEmail: string;
  channels: NotificationChannelConfig;
  templates: NotificationTemplates;
}

export interface AppConfig {
  copy: WhiteLabelCopy;
  integrations: IntegrationConfig;
}

export interface NotificationLogEntry {
  id: string;
  timestamp: string;
  eventType: 'INPUT' | 'REMINDER' | 'ADMIN_QUOTA' | 'WEBHOOK_CMD' | 'SIMULATION';
  channel: 'WA_GRUP_KELUARGA' | 'WA_GRUP_ADMIN' | 'WA_JAPRI' | 'EMAIL' | 'APP_HP';
  target: string;
  title: string;
  messagePreview: string;
  status: 'SENT' | 'FAILED' | 'SIMULATED';
  provider: string;
  responseMs: number;
  triggeredBy: string;
  errorDetail?: string;
}

export interface WebhookTraceInfo {
  timestamp: string;
  status: string;
  reason: string;
  chatType: string;
  senderId: string;
  groupId: string;
  textPreview: string;
}

export interface QuotaAndDiagnostics {
  dateWita: string;
  waSentToday: number;
  emailSentToday: number;
  failedToday: number;
  waTotalAllTime: number;
  lastWebhook: WebhookTraceInfo | null;
  lastWebhookTrace: WebhookTraceInfo | null;
  lastStatusWebhook: WebhookTraceInfo | null;
}

export interface HouseholdDataset {
  config: AppConfig;
  users: UserAccount[];
  categories: BudgetCategory[];
  transactions: FinanceTransaction[];
  bills: RecurringBill[];
  shopping: ShoppingItem[];
  pantry: PantryStock[];
  plans: FamilyPlan[];
  menus: WeeklyMenu[];
  agendas: FamilyAgenda[];
  vaultDocs: VaultDocument[];
  quickNotes: FamilyQuickNote[];
  editHistory: EditHistoryEntry[];
  notificationLogs: NotificationLogEntry[];
  diagnostics: QuotaAndDiagnostics;
}

export interface ApiResponse<T = unknown> {
  status: 'success' | 'error';
  message: string;
  data?: T;
  notifySummary?: {
    attempted: number;
    sent: number;
    failed: number;
    channels: string[];
    errors: string[];
  };
}
