import { CircleDashed, CloudOff, Database, FileUp, FlaskConical, Radio } from 'lucide-react';
import type { AttendanceStanding } from '@/services/attendance/calculator';
import type { SyncStatus } from '@/types/models';
import type { Freshness } from '@/hooks/useAcademic';
import { Badge, type Tone } from './ui';

export const STANDING: Record<AttendanceStanding, { label: string; tone: Tone }> = {
  safe: { label: 'Safe', tone: 'green' },
  attention: { label: 'Attention required', tone: 'amber' },
  critical: { label: 'Critical', tone: 'orange' },
  'below-target': { label: 'Below target', tone: 'red' },
  'no-data': { label: 'No data', tone: 'neutral' },
  invalid: { label: 'Invalid data', tone: 'neutral' },
};

export function StandingBadge({ standing }: { standing: AttendanceStanding }) {
  const s = STANDING[standing];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export const SYNC_STATUS: Record<SyncStatus, { label: string; tone: Tone }> = {
  'not-synced': { label: 'Not synced', tone: 'neutral' },
  syncing: { label: 'Syncing', tone: 'blue' },
  synced: { label: 'Synced', tone: 'green' },
  partial: { label: 'Partially synced', tone: 'amber' },
  failed: { label: 'Failed', tone: 'red' },
  'reauth-required': { label: 'Log in again', tone: 'orange' },
  unavailable: { label: 'Unavailable', tone: 'neutral' },
};

export function FreshnessBadge({ freshness }: { freshness: Freshness }) {
  switch (freshness) {
    case 'sample':
      return <Badge tone="purple" icon={FlaskConical}>Sample data</Badge>;
    case 'imported':
      return <Badge tone="blue" icon={FileUp}>Imported</Badge>;
    case 'live':
      return <Badge tone="green" icon={Radio}>Live</Badge>;
    case 'cached':
      return <Badge tone="amber" icon={Database}>Cached</Badge>;
    default:
      return <Badge icon={CircleDashed}>Not connected</Badge>;
  }
}

export function OfflineBadge() {
  return <Badge tone="amber" icon={CloudOff}>Offline</Badge>;
}

export function attendanceTone(standing: AttendanceStanding): Tone {
  return STANDING[standing].tone === 'neutral' ? 'neutral' : STANDING[standing].tone === 'green' ? 'blue' : STANDING[standing].tone;
}
