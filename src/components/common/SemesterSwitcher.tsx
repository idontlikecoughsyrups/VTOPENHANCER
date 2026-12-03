import { useData } from '@/stores/dataStore';
import { useSyncAction } from '@/hooks/useSyncAction';

/** Choosing a semester re-syncs that semester's records. Cached records of another semester are never shown under its name. */
export function SemesterSwitcher({ className }: { className?: string }) {
  const semesters = useData((s) => s.dataset.semesters);
  const synced = useData((s) => s.syncedSemesterId);
  const current = useData((s) => s.dataset.profile?.currentSemesterId ?? null);
  const select = useData((s) => s.selectSemester);
  const { run, syncing, canSync } = useSyncAction();
  if (semesters.length < 2) return null;
  const value = synced ?? current ?? '';
  return (
    <select
      className={`input w-auto ${className ?? ''}`}
      value={value}
      disabled={syncing || !canSync}
      title={!canSync ? 'Semester switching needs a source that can sync' : undefined}
      aria-label="Semester"
      onChange={(e) => {
        select(e.target.value);
        void run();
      }}
    >
      {semesters.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
          {s.isCurrent ? ' (current)' : ''}
        </option>
      ))}
    </select>
  );
}
