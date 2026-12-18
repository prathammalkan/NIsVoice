import { Capacitor } from '@capacitor/core';

export type MobilePlatform = 'android' | 'ios' | 'web';

export function getPlatform(): MobilePlatform {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android' || p === 'ios') return p;
  } catch {
    // Non-browser / Node fallback
  }
  return 'web';
}

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isAndroidApp(): boolean {
  return isNativeApp() && getPlatform() === 'android';
}

export function isIosApp(): boolean {
  return isNativeApp() && getPlatform() === 'ios';
}
