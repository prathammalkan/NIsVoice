import { registerPlugin } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNativeApp } from './platform.ts';

interface SensitiveClipboardPluginShape {
  copy(options: {
    text: string;
    clearAfterSeconds?: number;
  }): Promise<{ copied: boolean; sensitiveMasked?: boolean; clearAfterSeconds?: number }>;
}

const SensitiveClipboard = registerPlugin<SensitiveClipboardPluginShape>('SensitiveClipboard');

export async function copySensitiveText(
  text: string,
  clearAfterSeconds = 30
): Promise<boolean> {
  if (isNativeApp()) {
    try {
      const res = await SensitiveClipboard.copy({ text, clearAfterSeconds });
      if (res?.copied) return true;
    } catch {
      // Fall through cleanly if running in hybrid web debug without native bridge
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand copy inside WebView if needed
    }
  }

  if (typeof document !== 'undefined') {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    el.style.left = '-9999px';
    document.body.appendChild(el);
    el.select();
    try {
      const ok = document.execCommand('copy');
      return ok;
    } catch {
      return false;
    } finally {
      document.body.removeChild(el);
    }
  }

  return false;
}

export async function shareTextMessage(
  title: string,
  text: string
): Promise<'shared' | 'copied'> {
  if (isNativeApp()) {
    try {
      await Share.share({ title, text, dialogTitle: title });
      return 'shared';
    } catch {
      // Fall through to clipboard
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      // User dismissed or unsupported desktop target -> try clipboard
    }
  }

  await copySensitiveText(text);
  return 'copied';
}

export async function exportJsonBackupFile(
  filename: string,
  content: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (isNativeApp()) {
    const exportPath = `exports/${safeName}`;
    try {
      await Filesystem.mkdir({
        path: 'exports',
        directory: Directory.Cache,
        recursive: true,
      }).catch(() => {});

      const writeRes = await Filesystem.writeFile({
        path: exportPath,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });

      await Share.share({
        title: 'NisVoice Backup',
        text: 'NisVoice offline backup snapshot',
        url: writeRes.uri,
        dialogTitle: 'Save or Share NisVoice Backup',
      });

      // Purge temporary cache export shortly after the external handler consumes URI
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          void Filesystem.deleteFile({
            path: exportPath,
            directory: Directory.Cache,
          }).catch(() => {});
        }, 45_000);
      }

      return 'shared';
    } catch (err) {
      void Filesystem.deleteFile({
        path: exportPath,
        directory: Directory.Cache,
      }).catch(() => {});

      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (msg.includes('cancel')) {
        return 'cancelled';
      }
      // Only fall back on non-cancel platform unavailability
    }
  }

  if (typeof document !== 'undefined') {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return 'downloaded';
  }

  return 'downloaded';
}
