import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isNativeApp } from './platform.ts';
import { initNativeKeyboard } from './security-bridge.ts';

export async function syncNativeChrome(darkTheme: boolean): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: darkTheme ? Style.Dark : Style.Light });
    await StatusBar.setOverlaysWebView({ overlay: true });
  } catch {
    // Platform-specific graceful skip
  }
}

export async function initNativeLifecycle(onBackButton?: () => boolean): Promise<() => void> {
  if (!isNativeApp()) return () => {};

  const handles: PluginListenerHandle[] = [];

  try {
    await SplashScreen.hide();
  } catch {
    // Already hidden
  }

  void initNativeKeyboard();

  try {
    const backHandle = await App.addListener('backButton', ({ canGoBack }) => {
      const handledByUi = onBackButton?.() ?? false;
      if (handledByUi) return;
      if (canGoBack && typeof window !== 'undefined') {
        window.history.back();
        return;
      }
      App.minimizeApp().catch(() => {});
    });
    handles.push(backHandle);
  } catch {
    // Graceful skip
  }

  return () => {
    for (const h of handles) {
      h.remove().catch(() => {});
    }
  };
}
