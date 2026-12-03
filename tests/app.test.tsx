import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from '@/app/App';
import { useData } from '@/stores/dataStore';
import { useSettings } from '@/stores/settingsStore';
import { runSync } from '@/services/sync/syncEngine';
import { MockVtopConnector } from '@/services/vtop/mockConnector';
import { buildExport } from '@/services/data/exportData';
import { parseExportFile } from '@/services/vtop/manualImportConnector';
import { emptyDataset } from '@/types/models';

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});

async function loadSample() {
  const r = await runSync(new MockVtopConnector(), emptyDataset());
  useData.setState({ mode: 'mock', dataset: r.dataset, lastSuccessfulSync: r.log.finishedAt, moduleOutcomes: r.modules, lastResult: r.overall });
}

function setOnline(v: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => v });
  window.dispatchEvent(new Event(v ? 'online' : 'offline'));
}

afterEach(() => {
  useData.getState().resetAll();
  useSettings.getState().reset();
  setOnline(true);
  window.history.pushState({}, '', '/');
});

describe('app', () => {
  it('shows the connect screen with no data and never shows mock data automatically', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Connect VTOP' })).toBeInTheDocument();
    expect(screen.queryByText('Demo Student')).not.toBeInTheDocument();
  });

  it('loads sample data from the connect screen and labels it', async () => {
    render(<App />);
    fireEvent.click(await screen.findByText('Use sample data'));
    await waitFor(() => expect(screen.getByText('Demo Student')).toBeInTheDocument(), { timeout: 5000 });
    expect(screen.getAllByText('Sample data').length).toBeGreaterThan(0);
  });

  it('renders the dashboard from cached data while offline', async () => {
    await loadSample();
    setOnline(false);
    render(<App />);
    expect(await screen.findByText('Overall attendance')).toBeInTheDocument();
    expect(screen.getAllByText('Offline').length).toBeGreaterThan(0);
  });

  it('renders the timetable and calendar pages', async () => {
    await loadSample();
    window.history.pushState({}, '', '/timetable');
    const { unmount } = render(<App />);
    expect(await screen.findByRole('heading', { name: 'Timetable' })).toBeInTheDocument();
    unmount();
    window.history.pushState({}, '', '/calendar');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Academic Calendar' })).toBeInTheDocument();
  });

  it('switching attendance target updates calculations', async () => {
    await loadSample();
    window.history.pushState({}, '', '/attendance');
    render(<App />);
    await screen.findByRole('heading', { name: 'Attendance' });
    act(() => useSettings.getState().update({ attendanceTarget: 0.9 }));
    expect(await screen.findAllByText(/90%/)).not.toHaveLength(0);
  });

  it('disconnect removes synced data but keeps reminders', async () => {
    await loadSample();
    useData.getState().addReminder({ title: 'Revise OS', date: '2026-12-10', time: null, courseId: null });
    useData.getState().disconnect();
    const s = useData.getState();
    expect(s.dataset.courses).toHaveLength(0);
    expect(s.mode).toBe('none');
    expect(s.reminders).toHaveLength(1);
  });

  it('local data deletion resets everything', async () => {
    await loadSample();
    useData.getState().resetAll();
    expect(useData.getState().dataset).toEqual(emptyDataset());
    expect(useData.getState().reminders).toHaveLength(0);
  });

  it('export produces a file the importer accepts', async () => {
    await loadSample();
    const s = useData.getState();
    const file = buildExport(s.dataset, s.reminders, useSettings.getState());
    const parsed = parseExportFile(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    expect(JSON.stringify(file)).not.toMatch(/password/i);
  });

  it('switching from sample to another source never carries sample records over', async () => {
    await loadSample();
    const failing = new MockVtopConnector({ failModules: Object.fromEntries(['profile','semesters','courses','attendance','attendanceHistory','timetable','calendar','marks','grades','exams','assignments'].map((m) => [m, { kind: 'unavailable', reason: 'x' }])) });
    Object.defineProperty(failing, 'id', { value: 'vtopcc' });
    await useData.getState().sync(failing);
    expect(useData.getState().dataset.courses).toHaveLength(0);
  });
});
