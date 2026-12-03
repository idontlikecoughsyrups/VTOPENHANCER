import { create } from 'zustand';
import { readCryptoMeta, setEncryptionKey, writeCryptoMeta } from '@/database/db';
import { useData } from '@/stores/dataStore';
import { useSettings } from '@/stores/settingsStore';
import { createMeta, unlockWithPassphrase, PBKDF2_ITERATIONS } from './crypto';

type LockPhase = 'checking' | 'locked' | 'unlocked';

interface LockState {
  phase: LockPhase;
  configured: boolean;
}

export const useLock = create<LockState>(() => ({ phase: 'checking', configured: false }));

/** Re-write both persisted stores so their on-disk form matches the current lock setting. */
function persistNow() {
  useData.setState({});
  useSettings.setState({});
}

async function hydrate() {
  await Promise.all([useData.persist.rehydrate(), useSettings.persist.rehydrate()]);
}

/** Called once at startup. Hydrates immediately if no lock is configured. */
export async function bootstrapStorage(): Promise<void> {
  const meta = await readCryptoMeta();
  if (meta) {
    useLock.setState({ phase: 'locked', configured: true });
    return;
  }
  await hydrate();
  useLock.setState({ phase: 'unlocked', configured: false });
}

export async function unlock(passphrase: string): Promise<boolean> {
  const meta = await readCryptoMeta();
  if (!meta) return true;
  const key = await unlockWithPassphrase(meta, passphrase);
  if (!key) return false;
  setEncryptionKey(key);
  await hydrate();
  useLock.setState({ phase: 'unlocked', configured: true });
  return true;
}

export async function enableLock(passphrase: string, iterations = PBKDF2_ITERATIONS): Promise<void> {
  const { meta, key } = await createMeta(passphrase, iterations);
  setEncryptionKey(key);
  await writeCryptoMeta(meta);
  persistNow();
  useSettings.getState().update({ appLockEnabled: true });
  useLock.setState({ configured: true, phase: 'unlocked' });
}

export async function disableLock(): Promise<void> {
  await writeCryptoMeta(null);
  setEncryptionKey(null);
  useSettings.getState().update({ appLockEnabled: false });
  persistNow();
  useLock.setState({ configured: false, phase: 'unlocked' });
}

/** Forget the key and return to the lock screen. */
export function lockNow(): void {
  setEncryptionKey(null);
  window.location.reload();
}
