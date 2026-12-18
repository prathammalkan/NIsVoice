import { Capacitor } from '@capacitor/core';
import { Keyboard, KeyboardResize } from '@capacitor/keyboard';
import { PrivacyScreen } from '@capacitor-community/privacy-screen';
import {
  AccessControl,
  BiometryType,
  NativeBiometric,
} from '@capgo/capacitor-native-biometric';
import { isNativeApp } from './platform.ts';

const VAULT_BIO_DATA_KEY = 'nisvoice.vault.master';
const VAULT_BIO_FACE_KEY = 'nisvoice.vault.master.face';

export type BiometricStorageMode = 'strong' | 'face';

export interface BiometryCapability {
  available: boolean;
  strong: boolean;
  faceSupported: boolean;
  fingerprintSupported: boolean;
  biometryType: 'face' | 'fingerprint' | 'face_and_fingerprint' | 'none';
  label: string;
}

export async function syncPrivacyScreen(enabled: boolean): Promise<void> {
  if (!isNativeApp()) return;
  try {
    if (enabled) {
      await PrivacyScreen.enable();
    } else {
      await PrivacyScreen.disable();
    }
  } catch {
    // Graceful no-op on unsupported platform
  }
}

export async function initNativeKeyboard(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Keyboard.setResizeMode({ mode: KeyboardResize.Body });
  } catch {
    // Platform does not support setResizeMode
  }
}

export async function checkBiometricAvailable(): Promise<BiometryCapability> {
  if (!isNativeApp()) {
    return {
      available: false,
      strong: false,
      faceSupported: false,
      fingerprintSupported: false,
      biometryType: 'none',
      label: 'Biometric',
    };
  }
  try {
    const info = await NativeBiometric.isAvailable({
      useFallback: false,
      preferMultipleBiometryType: true,
    });
    const rawType = info.biometryType;
    const faceSupported =
      rawType === BiometryType.FACE_ID ||
      rawType === BiometryType.FACE_AUTHENTICATION ||
      rawType === BiometryType.IRIS_AUTHENTICATION ||
      rawType === BiometryType.MULTIPLE;
    const fingerprintSupported =
      rawType === BiometryType.TOUCH_ID ||
      rawType === BiometryType.FINGERPRINT ||
      rawType === BiometryType.MULTIPLE;

    let biometryType: BiometryCapability['biometryType'] = 'none';
    let label = 'Biometric Unlock';
    if (rawType === BiometryType.FACE_ID) {
      biometryType = 'face';
      label = 'Face ID';
    } else if (rawType === BiometryType.MULTIPLE) {
      biometryType = 'face_and_fingerprint';
      label = 'Face & Fingerprint';
    } else if (
      rawType === BiometryType.FACE_AUTHENTICATION ||
      rawType === BiometryType.IRIS_AUTHENTICATION
    ) {
      biometryType = 'face';
      label = 'Face Recognition';
    } else if (
      rawType === BiometryType.FINGERPRINT ||
      rawType === BiometryType.TOUCH_ID
    ) {
      biometryType = 'fingerprint';
      label = rawType === BiometryType.TOUCH_ID ? 'Touch ID' : 'Fingerprint';
    }

    return {
      available: info.isAvailable,
      strong: info.strongBiometryIsAvailable,
      faceSupported,
      fingerprintSupported,
      biometryType,
      label,
    };
  } catch {
    return {
      available: false,
      strong: false,
      faceSupported: false,
      fingerprintSupported: false,
      biometryType: 'none',
      label: 'Biometric',
    };
  }
}

export async function verifyBiometricIdentity(
  reason = 'Unlock NisVoice Vault & Financial Drops'
): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    await NativeBiometric.verifyIdentity({
      reason,
      title: 'Face & Biometric Verification',
      subtitle: 'Verify your face or fingerprint to continue',
      negativeButtonText: 'Use PIN',
      useFallback: false,
      maxAttempts: 3,
      allowedBiometryTypes: [
        BiometryType.FACE_ID,
        BiometryType.TOUCH_ID,
        BiometryType.FACE_AUTHENTICATION,
        BiometryType.FINGERPRINT,
        BiometryType.MULTIPLE,
        BiometryType.IRIS_AUTHENTICATION,
      ],
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Enrolls Vault key into device Keystore / Secure Enclave.
 * - iOS Face ID / Touch ID and Android Fingerprint-only devices use per-operation Keystore ACLs (`strong`).
 * - Android devices with Face Recognition (often Class 2 WEAK on Android BiometricManager) verify live via
 *   BiometricPrompt allowing both Face & Fingerprint (`face`), then seal the key using Android Keystore AES-GCM.
 */
export async function storeBiometricVaultKey(
  vaultKey: string,
  preferFaceRecognition = true
): Promise<{ ok: boolean; method: BiometricStorageMode | null }> {
  if (!isNativeApp() || !vaultKey) return { ok: false, method: null };

  const cap = await checkBiometricAvailable();
  if (!cap.available) return { ok: false, method: null };

  const isIos = Capacitor.getPlatform() === 'ios';
  const useAndroidFacePath =
    !isIos && (!cap.strong || (preferFaceRecognition && cap.faceSupported));

  if (useAndroidFacePath) {
    const verified = await verifyBiometricIdentity(
      'Verify Face Recognition or Fingerprint to enable Vault unlock'
    );
    if (!verified) {
      return { ok: false, method: null };
    }
    try {
      await NativeBiometric.setData({
        key: VAULT_BIO_FACE_KEY,
        value: vaultKey,
        accessControl: AccessControl.NONE,
      });
      await NativeBiometric.deleteData({ key: VAULT_BIO_DATA_KEY }).catch(() => {});
      return { ok: true, method: 'face' };
    } catch {
      return { ok: false, method: null };
    }
  }

  // Strong hardware Keystore / iOS Secure Enclave Keychain path (covers iOS Face ID + Touch ID & Android Class 3)
  if (isIos) {
    const verified = await verifyBiometricIdentity(
      `Verify ${cap.label} to enable Vault unlock`
    );
    if (!verified) return { ok: false, method: null };
  }

  try {
    await NativeBiometric.setData({
      key: VAULT_BIO_DATA_KEY,
      value: vaultKey,
      accessControl: AccessControl.BIOMETRY_ANY,
      authValidityDuration: 0,
      title: `Protect Vault with ${cap.label}`,
      negativeButtonText: 'Cancel',
      maxAttempts: 3,
    });
    await NativeBiometric.deleteData({ key: VAULT_BIO_FACE_KEY }).catch(() => {});
    return { ok: true, method: 'strong' };
  } catch {
    return { ok: false, method: null };
  }
}

export async function unlockBiometricVaultKey(
  reason = 'Unlock NisVoice Vault',
  method: BiometricStorageMode = 'strong'
): Promise<string | null> {
  if (!isNativeApp()) return null;

  if (method === 'face') {
    const verified = await verifyBiometricIdentity(reason);
    if (!verified) return null;
    try {
      const res = await NativeBiometric.getData({ key: VAULT_BIO_FACE_KEY });
      return typeof res?.value === 'string' && res.value.length > 0 ? res.value : null;
    } catch {
      return null;
    }
  }

  try {
    const res = await NativeBiometric.getSecureData({
      key: VAULT_BIO_DATA_KEY,
      reason,
      title: 'Unlock NisVoice',
      subtitle: 'Decrypt private Vault via hardware Keystore',
      negativeButtonText: 'Use PIN',
      maxAttempts: 3,
    });
    return typeof res?.value === 'string' && res.value.length > 0 ? res.value : null;
  } catch {
    return null;
  }
}

export async function clearBiometricVaultKey(): Promise<void> {
  if (!isNativeApp()) return;
  await NativeBiometric.deleteData({ key: VAULT_BIO_DATA_KEY }).catch(() => {});
  await NativeBiometric.deleteData({ key: VAULT_BIO_FACE_KEY }).catch(() => {});
}
