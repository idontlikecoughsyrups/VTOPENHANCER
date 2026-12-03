import { Download, Eye, EyeOff, FileUp, HardDrive, Lock, LogOut, Moon, Palette, PieChart, Shield, Trash2, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Card, CardHeader, Notice, PageHeader, Segmented } from '@/components/common/ui';
import { SYNC_STATUS } from '@/components/common/status';
import { SemesterSwitcher } from '@/components/common/SemesterSwitcher';
import { clearAllLocalData, storageAvailable } from '@/database/db';
import { buildExport, downloadJson } from '@/services/data/exportData';
import { ManualImportConnector, parseExportFile } from '@/services/vtop/manualImportConnector';
import { MODULE_LABEL } from '@/services/vtop/types';
import { useSyncAction } from '@/hooks/useSyncAction';
import { useData } from '@/stores/dataStore';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settingsStore';
import type { SyncModule, UserSettings } from '@/types/models';
import { relativeTime } from '@/utils/date';
import { maskRegNo } from '@/utils/format';

const NOTIF_LABEL: Record<keyof UserSettings['notifications'], string> = {
  'attendance-below': 'Attendance below target',
  'attendance-near': 'Attendance close to target',
  'exam-upcoming': 'Upcoming exams',
  'deadline-upcoming': 'Assignment deadlines',
  'calendar-event': 'Academic calendar events',
  'timetable-changed': 'Timetable changes',
  'marks-new': 'New marks',
  'sync-failed': 'Sync failures',
  'data-stale': 'Stale data',
};

function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5 text-sm">
      <span className={disabled ? 'muted' : ''}>{label}</span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative h-5 w-9 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-accent-600 peer-focus-visible:outline-2 peer-focus-visible:outline-accent-600 peer-disabled:opacity-40 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4 dark:bg-slate-600" />
    </label>
  );
}

export function SettingsPage() {
  const settings = useSettings();
  const data = useData();
  const { run } = useSyncAction();
  const [reveal, setReveal] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [usage, setUsage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const p = data.dataset.profile;

  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => e.usage !== undefined && setUsage(`${(e.usage / 1024).toFixed(0)} KB used`));
  }, [data.dataset]);

  async function onImport(f: File | undefined) {
    if (!f) return;
    const parsed = parseExportFile(await f.text());
    if (!parsed.ok) return setMsg(parsed.error);
    const r = await run(new ManualImportConnector(parsed.dataset));
    setMsg(r ? `Import finished: ${r.overall}.` : 'Import failed.');
  }

  async function clearAll() {
    await clearAllLocalData();
    data.resetAll();
    settings.reset();
    setConfirmClear(false);
    setMsg('All local data was deleted from this device.');
  }

  const outcomes = Object.entries(data.moduleOutcomes) as [SyncModule, NonNullable<(typeof data.moduleOutcomes)[SyncModule]>][];

  return (
    <>
      <PageHeader title="Profile & Settings" />
      {msg && <Notice tone="blue" className="mb-4">{msg}</Notice>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader icon={User} title="Profile" action={data.mode === 'mock' ? <Badge tone="purple">Sample</Badge> : undefined} />
          {p ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="muted">Name</dt><dd>{p.name}</dd>
              <dt className="muted">Registration no.</dt>
              <dd className="flex items-center gap-2 font-mono">{reveal ? p.registrationNumber : maskRegNo(p.registrationNumber)}<button className="btn-ghost p-1" onClick={() => setReveal((v) => !v)} aria-label={reveal ? 'Hide registration number' : 'Show registration number'}>{reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></dd>
              <dt className="muted">Programme</dt><dd>{p.programme ?? '—'}</dd>
              <dt className="muted">Branch</dt><dd>{p.branch ?? '—'}</dd>
              <dt className="muted">School</dt><dd>{p.school ?? '—'}</dd>
              <dt className="muted">Current semester</dt><dd>{data.dataset.semesters.find((s) => s.id === p.currentSemesterId)?.name ?? p.currentSemesterId}</dd>
              <dt className="muted">Viewing</dt><dd><SemesterSwitcher className="py-1" /></dd>
              <dt className="muted">Academic year</dt><dd>{p.academicYear ?? '—'}</dd>
            </dl>
          ) : <p className="text-sm muted">No profile synced.</p>}
        </Card>

        <Card>
          <CardHeader icon={PieChart} title="Attendance" />
          <label className="block text-sm">
            <span className="muted">Target</span>
            <div className="mt-1 flex items-center gap-2">
              <input type="range" min={50} max={100} step={1} value={Math.round(settings.attendanceTarget * 100)} onChange={(e) => settings.update({ attendanceTarget: Number(e.target.value) / 100 })} className="flex-1 accent-accent-600" aria-label="Attendance target percent" />
              <span className="w-12 text-right font-medium">{Math.round(settings.attendanceTarget * 100)}%</span>
            </div>
          </label>
          <label className="mt-3 block text-sm">
            <span className="muted">Safety buffer (sessions held back from the theoretical allowance)</span>
            <input type="number" min={0} max={20} className="input mt-1 w-24" value={settings.safetyBuffer} onChange={(e) => settings.update({ safetyBuffer: Math.max(0, Math.min(20, Math.trunc(Number(e.target.value) || 0))) })} />
          </label>
          <p className="mt-3 text-xs muted">75% is a provisional default, not verified VIT policy.</p>
        </Card>

        <Card>
          <CardHeader icon={Palette} title="Appearance" />
          <Segmented label="Theme" value={settings.theme} onChange={(theme) => settings.update({ theme })} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} />
          <p className="mt-2 flex items-center gap-1 text-xs muted"><Moon className="size-3" aria-hidden /> Dark mode follows your choice on every page.</p>
        </Card>

        <Card>
          <CardHeader icon={Shield} title="Notifications" />
          {(Object.keys(NOTIF_LABEL) as (keyof typeof NOTIF_LABEL)[]).map((k) => (
            <Toggle key={k} label={NOTIF_LABEL[k]} checked={settings.notifications[k] ?? true} onChange={(v) => settings.update({ notifications: { ...settings.notifications, [k]: v } })} />
          ))}
        </Card>

        <Card>
          <CardHeader icon={Lock} title="Security" />
          <Toggle label="App lock with passphrase" checked={false} onChange={() => undefined} disabled />
          <Toggle label="Encrypt local data (Web Crypto)" checked={false} onChange={() => undefined} disabled />
          <p className="mt-2 text-xs muted">Not built yet (Phase 3). Local data is currently <strong>not encrypted</strong>; it is protected only by your device and browser profile.</p>
          <Toggle label="Sync automatically when back online" checked={settings.autoSyncOnReconnect} onChange={(v) => settings.update({ autoSyncOnReconnect: v })} />
        </Card>

        <Card>
          <CardHeader icon={HardDrive} title="Data on this device" subtitle={storageAvailable ? `IndexedDB${usage ? ` · ${usage}` : ''}` : 'IndexedDB unavailable: data lasts only for this session'} />
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={() => downloadJson(`vtop-enhancer-export-${new Date().toISOString().slice(0, 10)}.json`, buildExport(data.dataset, data.reminders, settings))}><Download className="size-4" aria-hidden /> Export my data</button>
            <button className="btn-secondary" onClick={() => fileRef.current?.click()}><FileUp className="size-4" aria-hidden /> Import file</button>
            <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void onImport(e.target.files?.[0])} aria-label="Import export file" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {data.mode !== 'none' && <button className="btn-secondary" onClick={() => { data.disconnect(); setMsg('Disconnected. Synced data was removed; reminders and settings are kept.'); }}><LogOut className="size-4" aria-hidden /> {data.mode === 'vtopcc' ? 'Disconnect VTOP' : 'Disconnect data source'}</button>}
            {!confirmClear ? (
              <button className="btn-ghost text-red-600" onClick={() => setConfirmClear(true)}><Trash2 className="size-4" aria-hidden /> Clear local data</button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-red-50 p-2 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-200">
                Delete everything on this device?
                <button className="btn-danger" onClick={() => void clearAll()}>Delete</button>
                <button className="btn-ghost" onClick={() => setConfirmClear(false)}>Cancel</button>
              </div>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Sync details" subtitle={data.lastSuccessfulSync ? `Last successful sync ${relativeTime(data.lastSuccessfulSync)}` : 'Never synced'} />
          {!outcomes.length ? <p className="text-sm muted">No sync has run yet.</p> : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {outcomes.map(([m, o]) => (
                <li key={m} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">
                  <span>{MODULE_LABEL[m]}<span className="block text-[11px] muted">{o.records} records{o.error ? ` · ${o.error}` : ''}</span></span>
                  <Badge tone={SYNC_STATUS[o.status].tone}>{SYNC_STATUS[o.status].label}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <p className="text-sm muted">
            VTOP Enhancer is an independent student project and is <strong>not an official VIT product</strong>. It never asks for, reads or stores your VTOP password, and it has no server: your data stays on this device unless you export it.
          </p>
          <button className="btn-ghost mt-2 px-0 text-xs" onClick={() => settings.update(DEFAULT_SETTINGS)}>Reset settings to defaults</button>
        </Card>
      </div>
    </>
  );
}
