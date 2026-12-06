import { DEFAULT_DATASET, DEFAULT_TEMPLATES } from '../data/defaults';
import type {
  ApiResponse,
  ColorMode,
  HouseholdDataset,
  SessionState,
  ThemeId,
  UserRole,
  UserThemePref,
} from '../types';

const STORAGE_KEYS = {
  SESSION: 'baituna_persistent_session_v1',
  LEGACY_SESSION: 'rumahkita_persistent_session_v1',
  DATASET: 'baituna_dataset_cache_v3',
  LEGACY_DATASET: 'rumahkita_dataset_cache_v2',
  GAS_URL: 'baituna_gas_webapp_url_v1',
  LEGACY_GAS_URL: 'rumahkita_gas_webapp_url_v1',
  THEME_PREFIX: 'baituna_theme_pref_v2_',
  LEGACY_THEME_PREFIX: 'rumahkita_theme_pref_v1_',
};

const VALID_THEMES: ThemeId[] = [
  'dashboard-modern',
  'neumorphism-soft',
  'gradient-flow',
  'creative-illustration',
  'soft-clay',
  'neon',
  'liquid-glass',
];

export function getSavedGasUrl(): string {
  try {
    const stored =
      localStorage.getItem(STORAGE_KEYS.GAS_URL) ||
      localStorage.getItem(STORAGE_KEYS.LEGACY_GAS_URL) ||
      '';
    return stored.trim() || DEFAULT_DATASET.config.integrations.gasWebAppUrl;
  } catch {
    return DEFAULT_DATASET.config.integrations.gasWebAppUrl;
  }
}

export function saveGasUrl(url: string): void {
  try {
    const clean = url.trim();
    localStorage.setItem(STORAGE_KEYS.GAS_URL, clean);
    localStorage.setItem(STORAGE_KEYS.LEGACY_GAS_URL, clean);
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedSession(): SessionState | null {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.SESSION) ||
      localStorage.getItem(STORAGE_KEYS.LEGACY_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionState;
    if (!parsed || !parsed.role || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: SessionState): void {
  try {
    const serialized = JSON.stringify(session);
    localStorage.setItem(STORAGE_KEYS.SESSION, serialized);
    localStorage.setItem(STORAGE_KEYS.LEGACY_SESSION, serialized);
  } catch {
    // Ignore
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    localStorage.removeItem(STORAGE_KEYS.LEGACY_SESSION);
  } catch {
    // Ignore
  }
}

export function hasSavedUserThemePref(role: UserRole): boolean {
  try {
    return Boolean(
      localStorage.getItem(STORAGE_KEYS.THEME_PREFIX + role) ||
        localStorage.getItem(STORAGE_KEYS.LEGACY_THEME_PREFIX + role)
    );
  } catch {
    return false;
  }
}

export function getUserThemePref(
  role: UserRole,
  fallback?: UserThemePref
): UserThemePref {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.THEME_PREFIX + role) ||
      localStorage.getItem(STORAGE_KEYS.LEGACY_THEME_PREFIX + role);
    if (raw) {
      const parsed = JSON.parse(raw) as UserThemePref;
      if (
        parsed &&
        VALID_THEMES.includes(parsed.themeId) &&
        (parsed.colorMode === 'light' || parsed.colorMode === 'dark')
      ) {
        return parsed;
      }
    }
  } catch {
    // Fallback below
  }
  if (fallback && VALID_THEMES.includes(fallback.themeId)) {
    return fallback;
  }
  return { themeId: 'dashboard-modern', colorMode: 'light' };
}

export function saveUserThemePref(role: UserRole, pref: UserThemePref): void {
  try {
    const payload: UserThemePref = {
      themeId: pref.themeId,
      colorMode: pref.colorMode,
      updatedAt: new Date().toISOString(),
    };
    const serialized = JSON.stringify(payload);
    localStorage.setItem(STORAGE_KEYS.THEME_PREFIX + role, serialized);
    localStorage.setItem(STORAGE_KEYS.LEGACY_THEME_PREFIX + role, serialized);
  } catch {
    // Ignore
  }
}

export function applyThemeToDocument(themeId: ThemeId, colorMode: ColorMode): void {
  const html = document.documentElement;
  html.setAttribute('data-theme', themeId);
  html.setAttribute('data-color-mode', colorMode);
  if (colorMode === 'dark') {
    html.classList.add('dark');
  } else {
    html.classList.remove('dark');
  }

  const metaTheme = document.getElementById('meta-theme-color');
  if (metaTheme) {
    const themeColorMap: Record<ThemeId, { light: string; dark: string }> = {
      'dashboard-modern': { light: '#0F766E', dark: '#0D1117' },
      'neumorphism-soft': { light: '#E4E9F0', dark: '#222731' },
      'gradient-flow': { light: '#0284C7', dark: '#091024' },
      'creative-illustration': { light: '#C25934', dark: '#1B1612' },
      'soft-clay': { light: '#16A34A', dark: '#16241D' },
      neon: { light: '#0A1020', dark: '#050810' },
      'liquid-glass': { light: '#0284C7', dark: '#081320' },
    };
    const chosen = themeColorMap[themeId]?.[colorMode] || '#0F766E';
    metaTheme.setAttribute('content', chosen);
  }
}

export function renderNotificationTemplate(
  template: string,
  vars: Record<string, string | number>
): string {
  let out = template || '';
  Object.keys(vars).forEach((key) => {
    const val = vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : '-';
    out = out.split(`{${key}}`).join(val);
  });
  return out;
}

export function loadCachedDataset(): HouseholdDataset {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.DATASET) ||
      localStorage.getItem(STORAGE_KEYS.LEGACY_DATASET);
    const savedGasUrl = getSavedGasUrl();
    if (!raw) {
      return {
        ...DEFAULT_DATASET,
        config: {
          ...DEFAULT_DATASET.config,
          integrations: {
            ...DEFAULT_DATASET.config.integrations,
            gasWebAppUrl: savedGasUrl,
          },
        },
      };
    }
    const parsed = JSON.parse(raw) as Partial<HouseholdDataset>;
    const rawCopy = { ...DEFAULT_DATASET.config.copy, ...(parsed.config?.copy || {}) };
    // Auto-migrate default app name/tagline if still using previous default
    if (rawCopy.appName === 'RumahKita') {
      rawCopy.appName = 'BAITUNA';
    }
    if (rawCopy.tagline === 'Kelola Rumah Tangga Lebih Tenang & Teratur') {
      rawCopy.tagline = 'Rumah Rapi, Keluarga Harmonis';
    }

    return {
      config: {
        copy: rawCopy,
        integrations: {
          ...DEFAULT_DATASET.config.integrations,
          ...(parsed.config?.integrations || {}),
          gasWebAppUrl:
            savedGasUrl ||
            parsed.config?.integrations?.gasWebAppUrl ||
            DEFAULT_DATASET.config.integrations.gasWebAppUrl,
          driveRootFolderId:
            parsed.config?.integrations?.driveRootFolderId ||
            DEFAULT_DATASET.config.integrations.driveRootFolderId,
          driveVaultFolderId:
            parsed.config?.integrations?.driveVaultFolderId ||
            DEFAULT_DATASET.config.integrations.driveVaultFolderId,
          channels: {
            ...DEFAULT_DATASET.config.integrations.channels,
            ...(parsed.config?.integrations?.channels || {}),
          },
          templates: {
            ...DEFAULT_TEMPLATES,
            ...(parsed.config?.integrations?.templates || {}),
          },
        },
      },
      users: parsed.users && parsed.users.length > 0 ? parsed.users : DEFAULT_DATASET.users,
      categories:
        parsed.categories && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_DATASET.categories,
      transactions: parsed.transactions || DEFAULT_DATASET.transactions,
      bills: parsed.bills || DEFAULT_DATASET.bills,
      shopping: parsed.shopping || DEFAULT_DATASET.shopping,
      pantry: parsed.pantry || DEFAULT_DATASET.pantry,
      plans: parsed.plans || DEFAULT_DATASET.plans,
      menus: parsed.menus && parsed.menus.length > 0 ? parsed.menus : DEFAULT_DATASET.menus,
      agendas: parsed.agendas || DEFAULT_DATASET.agendas,
      vaultDocs: parsed.vaultDocs || DEFAULT_DATASET.vaultDocs,
      quickNotes: parsed.quickNotes || DEFAULT_DATASET.quickNotes,
      editHistory: parsed.editHistory || DEFAULT_DATASET.editHistory,
      notificationLogs: parsed.notificationLogs || DEFAULT_DATASET.notificationLogs,
      diagnostics: {
        ...DEFAULT_DATASET.diagnostics,
        ...(parsed.diagnostics || {}),
      },
    };
  } catch {
    return DEFAULT_DATASET;
  }
}

export function saveCachedDataset(dataset: HouseholdDataset): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DATASET, JSON.stringify(dataset));
  } catch {
    // Ignore storage quota errors
  }
}

export async function callGasApi<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
  token = '',
  overrideGasUrl?: string
): Promise<ApiResponse<T> | null> {
  const gasUrl = (overrideGasUrl ?? getSavedGasUrl()).trim();
  if (!gasUrl) {
    return null;
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action,
        token,
        payload,
      }),
    });

    if (!response.ok) {
      return {
        status: 'error',
        message: `HTTP ${response.status} dari server Google Apps Script.`,
      };
    }

    return (await response.json()) as ApiResponse<T>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Koneksi gagal';
    return {
      status: 'error',
      message: `Gagal terhubung ke Google Apps Script: ${msg}`,
    };
  }
}
