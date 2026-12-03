import { ExternalLink, FileUp, FlaskConical, Link2, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { MockVtopConnector } from '@/services/vtop/mockConnector';
import { ManualImportConnector, parseExportFile } from '@/services/vtop/manualImportConnector';
import { VTOPCC_LOGIN_URL, VtopccConnector } from '@/services/vtop/vtopccConnector';
import { useSyncAction } from '@/hooks/useSyncAction';
import { Card, Notice } from './ui';

export function ConnectPanel() {
  const { run, syncing, error } = useSyncAction();
  const [vtopMsg, setVtopMsg] = useState<string | null>(null);
  const [extFound, setExtFound] = useState(false);
  const [importErr, setImportErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function connectVtop() {
    // Always send the student to the genuine portal. We never show our own login form.
    window.open(VTOPCC_LOGIN_URL, '_blank', 'noopener,noreferrer');
    const c = new VtopccConnector();
    const a = await c.availability();
    setExtFound(a.available);
    setVtopMsg(a.available ? 'Extension found. Log in on the VTOP tab, then press Sync from VTOP.' : a.reason);
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    setImportErr(null);
    const parsed = parseExportFile(await f.text());
    if (!parsed.ok) return setImportErr(parsed.error);
    await run(new ManualImportConnector(parsed.dataset));
  }

  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="mb-8 text-center">
        <img src="/icons/icon.svg" alt="" className="mx-auto mb-4 size-14" />
        <h1 className="text-3xl font-semibold tracking-tight">VTOP Enhancer</h1>
        <p className="mt-2 muted">Your entire VIT academic life, simplified.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col">
          <Link2 className="mb-3 size-6 text-accent-600" aria-hidden />
          <h2 className="font-semibold">Connect VTOP</h2>
          <p className="mt-1 flex-1 text-sm muted">Log in on the official vtopcc.vit.ac.in page yourself, CAPTCHA included. Needs the VTOP Enhancer browser extension.</p>
          <button className="btn-primary mt-4" onClick={() => void connectVtop()}>
            Connect VTOP <ExternalLink className="size-4" aria-hidden />
          </button>
        </Card>
        <Card className="flex flex-col">
          <FlaskConical className="mb-3 size-6 text-violet-600" aria-hidden />
          <h2 className="font-semibold">Try sample data</h2>
          <p className="mt-1 flex-1 text-sm muted">Explore every feature with a fictional student. Sample data is always labelled and never mixed with real data.</p>
          <button className="btn-secondary mt-4" disabled={syncing} onClick={() => void run(new MockVtopConnector({ latencyMs: 80 }))}>
            {syncing ? 'Loading…' : 'Use sample data'}
          </button>
        </Card>
        <Card className="flex flex-col">
          <FileUp className="mb-3 size-6 text-emerald-600" aria-hidden />
          <h2 className="font-semibold">Import a file</h2>
          <p className="mt-1 flex-1 text-sm muted">Restore a VTOP Enhancer export (.json) from this or another device.</p>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Choose export file" />
          <button className="btn-secondary mt-4" disabled={syncing} onClick={() => fileRef.current?.click()}>
            Choose file
          </button>
        </Card>
      </div>

      {extFound && (
        <div className="mt-4 text-center">
          <button className="btn-primary" disabled={syncing} onClick={() => void run(new VtopccConnector())}>{syncing ? 'Syncing…' : 'Sync from VTOP'}</button>
        </div>
      )}
      {(vtopMsg || importErr || error) && (
        <Notice tone="amber" className="mt-4">
          {vtopMsg ?? importErr ?? error}
        </Notice>
      )}

      <Notice tone="neutral" icon={ShieldCheck} className="mt-6">
        VTOP Enhancer never asks for, reads or stores your VTOP password. Your academic data stays on this device; there is no server. This is an
        independent student project and is not an official VIT product.
      </Notice>
    </div>
  );
}
