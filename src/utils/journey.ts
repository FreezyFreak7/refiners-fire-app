// Same UTC boundary as Word and Daily Race. History belongs to this browser like path progress.
export type Task = 'word' | 'practice' | 'review' | 'race';
type History = Record<string, Partial<Record<Task, true>>>;
const KEY = 'pippin.journey.v1';
export const todayKey = (date = new Date()) => date.toISOString().slice(0, 10);

export function resetTime(day: string) {
  const reset = new Date(day + 'T00:00:00Z');
  reset.setUTCDate(reset.getUTCDate() + 1);
  return reset.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function historyForDevice(): History {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { /* Storage may be disabled. */ }
  return {};
}

export function finishTask(task: Task, day = todayKey()) {
  const history = historyForDevice();
  history[day] = { ...history[day], [task]: true };
  try { localStorage.setItem(KEY, JSON.stringify(history)); } catch { /* Keep play available. */ }
}

function mondayOf(day: string) {
  const now = new Date(day + 'T00:00:00Z');
  return now.getTime() - ((now.getUTCDay() + 6) % 7) * 86400000;
}

export const FLOWER_DAYS = 3;

export function flowersEarned(history: History) {
  const weeks = new Map<number, number>();
  for (const key of Object.keys(history)) {
    const monday = mondayOf(key);
    if (Number.isFinite(monday)) weeks.set(monday, (weeks.get(monday) || 0) + 1);
  }
  return [...weeks.values()].filter(days => days >= FLOWER_DAYS).length;
}

export function journey(day: string, history: History) {
  const monday = mondayOf(day);
  const week = Array.from({ length: 7 }, (_, i) => todayKey(new Date(monday + i * 86400000)));
  const tasks = history[day] ?? {};
  const count = Number(!!tasks.word) + Number(!!tasks.practice) + Number(!!(tasks.review || tasks.race));
  const active = week.filter(key => key <= day && history[key]).length;
  return { week, active, tasks, count };
}
