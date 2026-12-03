import { Lock, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { clearAllLocalData } from '@/database/db';
import { unlock } from '@/services/security/appLock';

export function LockScreen() {
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const ok = await unlock(pass).catch(() => false);
    setBusy(false);
    if (!ok) setError('That passphrase did not unlock your data.');
    setPass('');
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6 text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-accent-50 text-accent-600 dark:bg-accent-600/15"><Lock className="size-6" aria-hidden /></span>
        <h1 className="text-lg font-semibold">VTOP Enhancer is locked</h1>
        <p className="mt-1 text-sm muted">Your local data is encrypted. Enter your app passphrase (not your VTOP password).</p>
        <label className="sr-only" htmlFor="pass">Passphrase</label>
        <input id="pass" type="password" autoComplete="current-password" autoFocus className="input mt-5" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Passphrase" />
        {error && <p className="mt-2 text-sm text-red-600" role="alert">{error}</p>}
        <button className="btn-primary mt-4 w-full" disabled={busy || !pass}>{busy ? 'Unlocking…' : 'Unlock'}</button>
        <div className="mt-6 border-t border-slate-100 pt-4 text-xs muted dark:border-slate-800">
          {!confirmWipe ? (
            <button type="button" className="underline" onClick={() => setConfirmWipe(true)}>Forgot passphrase?</button>
          ) : (
            <div>
              <p>There is no recovery. You can delete the encrypted data on this device and start again.</p>
              <button type="button" className="btn-danger mt-2" onClick={() => void clearAllLocalData().then(() => window.location.reload())}><Trash2 className="size-4" aria-hidden /> Delete local data</button>
            </div>
          )}
        </div>
      </form>
    </main>
  );
}
