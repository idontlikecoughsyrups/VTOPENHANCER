import clsx from 'clsx';
import { Bell, BellRing, CheckCheck, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, EmptyState, Notice, PageHeader } from '@/components/common/ui';
import { useNotifications } from '@/hooks/useAcademic';
import { useNow } from '@/hooks/useNow';
import { useData } from '@/stores/dataStore';

export function NotificationsPage() {
  const now = useNow(60_000);
  const list = useNotifications(now);
  const markRead = useData((s) => s.markNotificationRead);
  const markAll = useData((s) => s.markAllRead);
  const dismiss = useData((s) => s.dismissNotification);
  const supported = typeof Notification !== 'undefined';
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(supported ? Notification.permission : 'unsupported');
  return (
    <>
      <PageHeader title="Notifications" description="Generated on this device from your synced data. Each alert appears once, not after every sync." actions={list.some((n) => !n.read) && <button className="btn-secondary" onClick={() => markAll(list.map((n) => n.id))}><CheckCheck className="size-4" aria-hidden /> Mark all read</button>} />
      {perm === 'default' && (
        <Notice tone="blue" icon={BellRing} className="mb-4">
          Browser notifications are off. <button className="font-medium underline" onClick={() => void Notification.requestPermission().then(setPerm)}>Allow notifications</button> to get alerts when the app is open in the background. You can choose which kinds in Settings.
        </Notice>
      )}
      <Card className="p-0">
        {!list.length ? <EmptyState icon={Bell} title="You're all caught up" /> : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {list.map((n) => (
              <li key={n.id} className={clsx('flex items-start gap-3 px-5 py-4', !n.read && 'bg-accent-50/50 dark:bg-accent-600/5')}>
                <span className={clsx('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-accent-600')} aria-hidden />
                <Link to={n.link ?? '/'} onClick={() => markRead(n.id)} className="min-w-0 flex-1">
                  <p className={clsx('text-sm', !n.read && 'font-medium')}>{n.title}</p>
                  <p className="text-xs muted">{n.body}</p>
                </Link>
                <button className="btn-ghost p-1" onClick={() => dismiss(n.id)} aria-label={`Dismiss ${n.title}`}><X className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
