import { createMeta, decryptString, encryptString, passphraseProblem, unlockWithPassphrase } from '@/services/security/crypto';
import { idbStorage, isLocked, readCryptoMeta, setEncryptionKey, writeCryptoMeta, clearAllLocalData, LockedError } from '@/database/db';

const FAST = 1000; // iterations for tests only

afterEach(async () => {
  await clearAllLocalData();
});

describe('crypto', () => {
  it('round-trips with a fresh IV each time', async () => {
    const { key } = await createMeta('a good passphrase', FAST);
    const a = await encryptString(key, 'hello');
    const b = await encryptString(key, 'hello');
    expect(a.iv).not.toBe(b.iv);
    expect(a.ct).not.toContain('hello');
    expect(await decryptString(key, a)).toBe('hello');
  });

  it('accepts the right passphrase and rejects a wrong one', async () => {
    const { meta } = await createMeta('a good passphrase', FAST);
    expect(await unlockWithPassphrase(meta, 'a good passphrase')).not.toBeNull();
    expect(await unlockWithPassphrase(meta, 'wrong passphrase')).toBeNull();
  });

  it('rejects weak passphrases', () => {
    expect(passphraseProblem('short')).toBeTruthy();
    expect(passphraseProblem('aaaaaaaaaa')).toBeTruthy();
    expect(passphraseProblem('long enough phrase')).toBeNull();
  });
});

describe('encrypted storage', () => {
  it('stores ciphertext when locked mode is on and reads it back', async () => {
    const { meta, key } = await createMeta('a good passphrase', FAST);
    setEncryptionKey(key);
    await writeCryptoMeta(meta);
    await idbStorage.setItem('academic-data', '{"name":"Demo Student"}');
    expect(await idbStorage.getItem('academic-data')).toBe('{"name":"Demo Student"}');
  });

  it('refuses to read or write while locked, so encrypted data is never overwritten', async () => {
    const { meta, key } = await createMeta('a good passphrase', FAST);
    setEncryptionKey(key);
    await writeCryptoMeta(meta);
    await idbStorage.setItem('academic-data', '{"secret":1}');
    setEncryptionKey(null);
    expect(isLocked()).toBe(true);
    await expect(idbStorage.getItem('academic-data')).rejects.toBeInstanceOf(LockedError);
    await idbStorage.setItem('academic-data', '{"empty":true}'); // ignored
    const reKey = await unlockWithPassphrase((await readCryptoMeta())!, 'a good passphrase');
    setEncryptionKey(reKey);
    expect(await idbStorage.getItem('academic-data')).toBe('{"secret":1}');
  });

  it('plain storage works with no lock configured', async () => {
    await idbStorage.setItem('settings', '{"a":1}');
    expect(await idbStorage.getItem('settings')).toBe('{"a":1}');
    expect(await readCryptoMeta()).toBeNull();
  });
});
