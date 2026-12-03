import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useData } from '@/stores/dataStore';
import { toISODate } from '@/utils/date';

export function ReminderForm({ defaultDate }: { defaultDate?: string }) {
  const add = useData((s) => s.addReminder);
  const courses = useData((s) => s.dataset.courses);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate ?? toISODate(new Date()));
  const [time, setTime] = useState('');
  const [courseId, setCourseId] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !date) return;
    add({ title: title.trim(), date, time: time || null, courseId: courseId || null });
    setTitle('');
    setTime('');
  }
  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-2">
      <input className="input col-span-2" placeholder="Add a personal reminder" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Reminder title" required />
      <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" required />
      <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time (optional)" />
      <select className="input col-span-2 sm:col-span-1" value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course (optional)">
        <option value="">No course</option>
        {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
      </select>
      <button className="btn-primary col-span-2 sm:col-span-1" type="submit"><Plus className="size-4" aria-hidden /> Add</button>
    </form>
  );
}
