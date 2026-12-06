import type { InAppNotification } from '../types';

const INAPP_NOTIF_KEY = 'baituna_inapp_notifications_v1';
const FIRED_ALARMS_KEY = 'baituna_fired_alarms_v1';

export type PhoneNotifPermission = NotificationPermission | 'unsupported';

export function getPhoneNotificationPermission(): PhoneNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function playSoftNotificationChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(660, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.36);

    setTimeout(() => {
      try {
        void ctx.close();
      } catch {
        // Ignore
      }
    }, 500);
  } catch {
    // Ignore autoplay restriction errors
  }
}

export async function requestPhoneNotificationPermission(
  appName = 'BAITUNA'
): Promise<PhoneNotifPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      await sendDeviceNotification(
        `${appName} — Notifikasi HP Aktif`,
        'Alhamdulillah! Pengingat alarm, keuangan, belanja, dan rencana keluarga akan muncul langsung di HP ini.',
        { tag: 'baituna-perm-ok' }
      );
    }
    return perm;
  } catch {
    return Notification.permission;
  }
}

export async function sendDeviceNotification(
  title: string,
  body: string,
  options?: { tag?: string; url?: string; playSound?: boolean }
): Promise<boolean> {
  if (options?.playSound !== false) {
    playSoftNotificationChime();
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const notifOptions: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body,
    icon: './pwa-192x192.png',
    badge: './pwa-192x192.png',
    tag: options?.tag || 'baituna-' + Date.now(),
    renotify: true,
    vibrate: [180, 90, 180],
    data: { url: options?.url || './' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, notifOptions);
        return true;
      }
    }
  } catch {
    // Fallback to direct Notification API below
  }

  try {
    new Notification(title, notifOptions);
    return true;
  } catch {
    return false;
  }
}

export function loadInAppNotifications(): InAppNotification[] {
  try {
    const raw = localStorage.getItem(INAPP_NOTIF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InAppNotification[]) : [];
  } catch {
    return [];
  }
}

export function saveInAppNotifications(list: InAppNotification[]): void {
  try {
    localStorage.setItem(INAPP_NOTIF_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Ignore
  }
}

export function hasAlarmFiredLocally(alarmKey: string): boolean {
  try {
    const raw = localStorage.getItem(FIRED_ALARMS_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, string>;
    return Boolean(map[alarmKey]);
  } catch {
    return false;
  }
}

export function markAlarmFiredLocally(alarmKey: string): void {
  try {
    const raw = localStorage.getItem(FIRED_ALARMS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[alarmKey] = new Date().toISOString();
    // Keep only latest 100 keys
    const keys = Object.keys(map);
    if (keys.length > 100) {
      keys.slice(0, keys.length - 100).forEach((k) => delete map[k]);
    }
    localStorage.setItem(FIRED_ALARMS_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}
