import clsx from 'clsx';
import { MoreHorizontal, RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { NAV } from '@/app/nav';
import { useFreshness, useNotifications } from '@/hooks/useAcademic';
import { useNow } from '@/hooks/useNow';
import { useOnline } from '@/hooks/useOnline';
import { useSyncAction } from '@/hooks/useSyncAction';
import { useData } from '@/stores/dataStore';
import { relativeTime } from '@/utils/date';
import { FreshnessBadge, OfflineBadge } from '@/components/common/status';
import { MODULE_LABEL } from '@/services/vtop/types';
import { useUpdateBanner } from '@/stores/updateStore';

function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <img src="/icons/icon.svg" alt="" className="size-8" />
      {!compact && (
        <div className="leading-tight">
          <p className="text-sm font-semibold">VTOP Enhancer</p>
          <p className="text-[11px] muted">VIT Chennai · unofficial</p>
        </div>
      )}
    </div>
  );
}

function Sidebar({ unread }: { unread: number }) {
  return (
    <nav aria-label="Main" className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-slate-200/70 bg-white py-5 md:flex md:w-[72px] lg:w-64 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-6 lg:px-3">
        <span className="hidden lg:block"><Logo /></span>
        <span className="flex justify-center lg:hidden"><Logo compact /></span>
      </div>
      <ul className="flex flex-1 flex-col gap-0.5 px-3">
        {NAV.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              title={label}
              className={({ isActive }) =>
                clsx(
                  'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors md:justify-center lg:justify-start',
                  isActive ? 'bg-accent-50 text-accent-700 dark:bg-accent-600/15 dark:text-accent-500' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
                )
              }
            >
              <Icon className="size-[18px] shrink-0" aria-hidden />
              <span className="md:sr-only lg:not-sr-only">{label}</span>
              {to === '/notifications' && unread > 0 && (
                <span className="ml-auto rounded-full bg-accent-600 px-1.5 text-[11px] font-semibold text-white md:absolute md:top-1 md:right-1 lg:static" aria-label={`${unread} unread`}>
                  {unread}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      <p className="hidden px-6 text-[11px] leading-snug muted lg:block">Independent student project. Not an official VIT product.</p>
    </nav>
  );
}

function BottomNav({ unread }: { unread: number }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const primary = NAV.filter((n) => n.mobilePrimary);
  const more = NAV.filter((n) => !n.mobilePrimary);
  const moreActive = more.some((n) => loc.pathname.startsWith(n.to));
  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-slate-900/30 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-x-3 bottom-[76px] rounded-2xl bg-white p-2 shadow-xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="More sections">
            {more.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => clsx('flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium', isActive ? 'bg-accent-50 text-accent-700' : 'text-slate-700 dark:text-slate-200')}>
                <Icon className="size-5" aria-hidden />
                {label}
                {to === '/notifications' && unread > 0 && <span className="ml-auto rounded-full bg-accent-600 px-1.5 text-[11px] text-white">{unread}</span>}
              </NavLink>
            ))}
          </div>
        </div>
      )}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <ul className="grid grid-cols-5">
          {primary.map(({ to, label, short, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} end={to === '/'} className={({ isActive }) => clsx('flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-accent-600' : 'text-slate-500')}>
                <Icon className="size-5" aria-hidden />
                {short ?? label}
              </NavLink>
            </li>
          ))}
          <li>
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className={clsx('relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium', moreActive || open ? 'text-accent-600' : 'text-slate-500')}>
              {open ? <X className="size-5" aria-hidden /> : <MoreHorizontal className="size-5" aria-hidden />}
              More
              {unread > 0 && !open && <span className="absolute top-2 right-[30%] size-2 rounded-full bg-accent-600" aria-label={`${unread} unread notifications`} />}
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}

function TopBar() {
  const now = useNow();
  const online = useOnline();
  const freshness = useFreshness(now);
  const last = useData((s) => s.lastSuccessfulSync);
  const syncingModule = useData((s) => s.syncingModule);
  const { run, syncing, canSync } = useSyncAction();
  const mode = useData((s) => s.mode);
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur md:px-6 dark:border-slate-800 dark:bg-slate-900/85">
      <span className="md:hidden"><Logo compact /></span>
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <FreshnessBadge freshness={freshness} />
        {!online && <OfflineBadge />}
        {last && <span className="hidden text-xs muted sm:inline">Updated {relativeTime(last, now)}</span>}
        {syncing && <span className="text-xs text-accent-600" aria-live="polite">Syncing {syncingModule ? MODULE_LABEL[syncingModule].toLowerCase() : ''}…</span>}
      </div>
      {mode !== 'none' && (
        <button
          className="btn-secondary"
          onClick={() => void run()}
          disabled={!canSync || syncing || (!online && mode === 'vtopcc')}
          title={!online && mode === 'vtopcc' ? 'Sync needs an internet connection' : !canSync ? 'This data source cannot be re-synced' : 'Sync now'}
        >
          <RefreshCw className={clsx('size-4', syncing && 'animate-spin')} aria-hidden />
          <span className="hidden sm:inline">Sync</span>
        </button>
      )}
    </header>
  );
}

function UpdateBanner() {
  const apply = useUpdateBanner((s) => s.apply);
  if (!apply) return null;
  return (
    <div className="flex items-center justify-center gap-3 bg-accent-600 px-4 py-2 text-sm text-white" role="status">
      A new version of VTOP Enhancer is ready.
      <button className="rounded-lg bg-white/15 px-2.5 py-1 font-medium hover:bg-white/25" onClick={apply}>Reload</button>
    </div>
  );
}

export function AppShell() {
  const now = useNow(60_000);
  const unread = useNotifications(now).filter((n) => !n.read).length;
  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Sidebar unread={unread} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <UpdateBanner />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-28 md:px-6 md:pb-10">
          <Outlet />
        </main>
      </div>
      <BottomNav unread={unread} />
    </div>
  );
}
