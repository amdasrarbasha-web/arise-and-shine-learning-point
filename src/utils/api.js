// Secure API & Web Push client helper
let csrfTokenMemory = '';

export function setCsrfToken(token) {
  csrfTokenMemory = token || '';
}

export function getCsrfToken() {
  return csrfTokenMemory;
}

export async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  const method = (options.method || 'GET').toUpperCase();
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method) && csrfTokenMemory) {
    headers.set('X-CSRF-Token', csrfTokenMemory);
  }
  return fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isNativeAndroidApp() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.AriseNativeApp) || (navigator.userAgent || '').includes('AriseAndShineNativeApp');
}

export function triggerNativeNotification(title, body) {
  try {
    if (typeof window !== 'undefined' && window.AriseNativeApp?.showNotification) {
      window.AriseNativeApp.showNotification(title, body);
      return true;
    }
  } catch (e) {}
  return false;
}

export async function registerNativeDeviceToken() {
  if (!isNativeAndroidApp()) return false;
  try {
    const res = await apiFetch('/api/mobile/device-token', { method: 'POST', body: JSON.stringify({}) });
    if (res.ok) {
      const data = await res.json();
      if (data.deviceToken && window.AriseNativeApp?.setDeviceToken) {
        window.AriseNativeApp.setDeviceToken(data.deviceToken);
        return true;
      }
    }
  } catch (e) {}
  return false;
}

export function saveOfflineCache(key, data) {
  try {
    const str = JSON.stringify(data);
    localStorage.setItem(`aslp_cache_${key}`, str);
    if (typeof window !== 'undefined' && window.AriseNativeApp?.saveOfflineData) {
      window.AriseNativeApp.saveOfflineData(key, str);
    }
  } catch (e) {}
}

export function loadOfflineCache(key) {
  try {
    if (typeof window !== 'undefined' && window.AriseNativeApp?.loadOfflineData) {
      const nativeVal = window.AriseNativeApp.loadOfflineData(key);
      if (nativeVal) return JSON.parse(nativeVal);
    }
    const localVal = localStorage.getItem(`aslp_cache_${key}`);
    return localVal ? JSON.parse(localVal) : null;
  } catch (e) {
    return null;
  }
}

export function isBiometricAvailable() {
  try {
    return Boolean(typeof window !== 'undefined' && window.AriseNativeApp?.isBiometricAvailable?.());
  } catch (e) {
    return false;
  }
}

export function promptBiometricAuth(title, subtitle) {
  return new Promise((resolve) => {
    if (!isBiometricAvailable() || !window.AriseNativeApp?.authenticateBiometric) {
      resolve(false);
      return;
    }
    window.onNativeBiometricResult = (ok) => {
      delete window.onNativeBiometricResult;
      resolve(Boolean(ok));
    };
    window.AriseNativeApp.authenticateBiometric(title, subtitle);
  });
}

export function generateNativePdfReport(filename, title, lines) {
  try {
    if (typeof window !== 'undefined' && window.AriseNativeApp?.generatePdfReport) {
      return window.AriseNativeApp.generatePdfReport(filename, title, JSON.stringify(lines));
    }
  } catch (e) {}
  window.print();
  return true;
}

export async function subscribeToPushNotifications() {
  if (isNativeAndroidApp()) {
    try {
      window.AriseNativeApp?.requestNotificationPermission?.();
      await registerNativeDeviceToken();
    } catch (e) {}
    return { supported: true, granted: true, subscribed: true, native: true };
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return { supported: false, error: 'Notifications are not supported on this device.' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { supported: true, granted: false, error: 'Notification permission was denied.' };
  }

  const reg = await navigator.serviceWorker.ready;
  const keyRes = await apiFetch('/api/push/vapid-public-key');
  const { publicKey } = await keyRes.json();

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    });
  }

  const subRes = await apiFetch('/api/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({ subscription })
  });

  if (!subRes.ok) {
    return { supported: true, granted: true, error: 'Failed to register push subscription on server.' };
  }

  return { supported: true, granted: true, subscribed: true };
}
