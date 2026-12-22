const STORAGE_KEY = 'calthi_v2';

function formatLocalDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentStreak(): number {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const days = raw.days || {};

    const isActiveDay = (dateStr: string): boolean => {
      const list = days[dateStr];
      if (!Array.isArray(list) || list.length === 0) return false;
      return list.some((t: any) => {
        const studied = Math.max(0, (Number(t.totalSec) || 0) - (Number(t.remSec) || 0));
        return Boolean(t.done) || studied >= 60;
      });
    };

    const cursor = new Date();
    const todayStr = formatLocalDate(cursor);

    // If today has no finished task/focus yet, check starting from yesterday so active streak stays alive
    if (!isActiveDay(todayStr)) {
      cursor.setDate(cursor.getDate() - 1);
      if (!isActiveDay(formatLocalDate(cursor))) return 0;
    }

    let streak = 0;
    while (isActiveDay(formatLocalDate(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  } catch {
    return 0;
  }
}
