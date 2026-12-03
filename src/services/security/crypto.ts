/**
 * Local-data encryption with the Web Crypto API.
 *
 * - Key: PBKDF2-SHA-256 over the user's passphrase with a random 16-byte salt.
 * - Cipher: AES-GCM 256 with a fresh 12-byte IV per write.
 * - A "verifier" (a known plaintext encrypted with the key) lets us check a passphrase
 *   without storing it or any hash of it on its own.
 * - The derived key is non-extractable and lives only in memory for this tab.
 *
 * Threat model: protects data at rest in IndexedDB against someone who copies the
 * browser profile or opens DevTools on an unlocked device later. It does not protect
 * against malware running in the browser while the app is unlocked.
 */
export const PBKDF2_ITERATIONS = 600_000;
const VERIFIER_PLAINTEXT = 'vtop-enhancer-verifier-v1';

export interface CryptoMeta {
  v: 1;
  salt: string; // base64
  iterations: number;
  verifier: EncryptedBlob;
}

export interface EncryptedBlob {
  enc: 1;
  iv: string; // base64
  ct: string; // base64
}

const subtle = () => {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error('Web Crypto is not available in this browser (it needs a secure context: https or localhost).');
  return s;
};

export const cryptoSupported = () => !!globalThis.crypto?.subtle;

const toB64 = (b: ArrayBuffer | Uint8Array) => {
  const bytes = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function deriveKey(passphrase: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const base = await subtle().importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptString(key: CryptoKey, plaintext: string): Promise<EncryptedBlob> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext));
  return { enc: 1, iv: toB64(iv), ct: toB64(ct) };
}

export async function decryptString(key: CryptoKey, blob: EncryptedBlob): Promise<string> {
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(blob.iv) as BufferSource }, key, fromB64(blob.ct) as BufferSource);
  return new TextDecoder().decode(pt);
}

export function isEncryptedBlob(v: unknown): v is EncryptedBlob {
  return typeof v === 'object' && v !== null && (v as EncryptedBlob).enc === 1 && typeof (v as EncryptedBlob).iv === 'string';
}

export async function createMeta(passphrase: string, iterations = PBKDF2_ITERATIONS): Promise<{ meta: CryptoMeta; key: CryptoKey }> {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(passphrase, salt, iterations);
  const verifier = await encryptString(key, VERIFIER_PLAINTEXT);
  return { meta: { v: 1, salt: toB64(salt), iterations, verifier }, key };
}

/** Returns the key if the passphrase is right, otherwise null. */
export async function unlockWithPassphrase(meta: CryptoMeta, passphrase: string): Promise<CryptoKey | null> {
  const key = await deriveKey(passphrase, fromB64(meta.salt), meta.iterations);
  try {
    return (await decryptString(key, meta.verifier)) === VERIFIER_PLAINTEXT ? key : null;
  } catch {
    return null; // AES-GCM auth failure = wrong passphrase
  }
}

export function passphraseProblem(p: string): string | null {
  if (p.length < 8) return 'Use at least 8 characters.';
  if (/^(.)\1+$/.test(p)) return 'Avoid repeating a single character.';
  return null;
}
