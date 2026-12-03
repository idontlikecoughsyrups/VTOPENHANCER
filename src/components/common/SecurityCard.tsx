import { Lock, LockOpen } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { cryptoSupported, passphraseProblem } from '@/services/security/crypto';
import { disableLock, enableLock, lockNow, useLock } from '@/services/security/appLock';
import { Badge, Card, CardHeader, Notice } from './ui';

export function SecurityCard({ children }: { children?: React.ReactNode }) {
  const configured = useLock((s) => s.configured);
  const [mode, setMode] = useState<'idle' | 'enable' | 'disable'>('idle');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const supported = cryptoSupported();

  async function submitEnable(e: FormEvent) {
    e.preventDefault();
    const problem = passphraseProblem(p1);
    if (problem) return setErr(problem);
    if (p1 !== p2) return setErr('The passphrases do not match.');
    setBusy(true);
    try {
      await enableLock(p1);
      setMode('idle');
      setP1('');
      setP2('');
      setErr(null);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader icon={Lock} title="Security" action={configured ? <Badge tone="green" icon={Lock}>Encrypted</Badge> : <Badge icon={LockOpen}>Not encrypted</Badge>} />
      {!supported ? (
        <Notice tone="amber">This browser does not offer Web Crypto here (it needs https or localhost), so encryption is unavailable.</Notice>
      ) : configured ? (
        <>
          <p className="text-sm">App lock is on. Your data on this device is encrypted with AES-GCM using a key derived from your passphrase. You will be asked for it each time the app opens.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={lockNow}><Lock className="size-4" aria-hidden /> Lock now</button>
            {mode !== 'disable' ? (
              <button className="btn-ghost" onClick={() => setMode('disable')}>Turn off app lock</button>
            ) : (
              <span className="flex flex-wrap items-center gap-2 text-sm">Store data unencrypted again?
                <button className="btn-danger" onClick={() => void disableLock().then(() => setMode('idle'))}>Turn off</button>
                <button className="btn-ghost" onClick={() => setMode('idle')}>Cancel</button>
              </span>
            )}
          </div>
        </>
      ) : mode === 'enable' ? (
        <form onSubmit={submitEnable} className="space-y-2">
          <p className="text-sm muted">Choose an app passphrase. Do not reuse your VTOP password. If you forget it, the only way back in is deleting local data.</p>
          <input className="input" type="password" autoComplete="new-password" placeholder="New passphrase" value={p1} onChange={(e) => setP1(e.target.value)} aria-label="New passphrase" />
          <input className="input" type="password" autoComplete="new-password" placeholder="Repeat passphrase" value={p2} onChange={(e) => setP2(e.target.value)} aria-label="Repeat passphrase" />
          {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy}>{busy ? 'Encrypting…' : 'Turn on app lock'}</button>
            <button type="button" className="btn-ghost" onClick={() => { setMode('idle'); setErr(null); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <p className="text-sm">Local data is <strong>not encrypted</strong>. It is protected only by your device and browser profile.</p>
          <button className="btn-secondary mt-3" onClick={() => setMode('enable')}><Lock className="size-4" aria-hidden /> Set up app lock</button>
        </>
      )}
      {children && <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">{children}</div>}
    </Card>
  );
}
