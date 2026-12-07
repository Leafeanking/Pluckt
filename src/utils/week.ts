import type {
  ApplicationRecord,
  TrackerSettings,
  WeekBounds,
  WeekGroup,
  WeekProgress,
  WeekStartDay,
} from '../types';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function parseLocalIsoDate(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Invalid ISO date format (expected YYYY-MM-DD): "${isoDate}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error(`Invalid calendar date: "${isoDate}"`);
  }
  return date;
}

export function formatLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addLocalDays(date: Date, days: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    0,
    0,
    0,
    0,
  );
}

export function formatWeekLabel(weekStart: string, weekEnd: string): string {
  const start = parseLocalIsoDate(weekStart);
  const end = parseLocalIsoDate(weekEnd);
  const startMonth = SHORT_MONTHS[start.getMonth()];
  const endMonth = SHORT_MONTHS[end.getMonth()];
  const startYear = start.getFullYear();
  const endYear = end.getFullYear();

  if (startYear === endYear) {
    return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}, ${endYear}`;
  }
  return `${startMonth} ${start.getDate()}, ${startYear} – ${endMonth} ${end.getDate()}, ${endYear}`;
}

export function getWeekBounds(
  isoDate: string,
  weekStartDay: WeekStartDay,
): WeekBounds {
  const date = parseLocalIsoDate(isoDate);
  const offset = (date.getDay() - weekStartDay + 7) % 7;
  const start = addLocalDays(date, -offset);
  const end = addLocalDays(start, 6);
  const weekStart = formatLocalIsoDate(start);
  const weekEnd = formatLocalIsoDate(end);
  return {
    weekStart,
    weekEnd,
    label: formatWeekLabel(weekStart, weekEnd),
  };
}

export function getCurrentWeekProgress(
  applications: ApplicationRecord[],
  settings: TrackerSettings,
  referenceTodayIso?: string,
): WeekProgress {
  const todayIso = referenceTodayIso ?? formatLocalIsoDate(new Date());
  const bounds = getWeekBounds(todayIso, settings.weekStartDay);
  const count = applications.reduce((acc, app) => {
    return app.dateApplied >= bounds.weekStart && app.dateApplied <= bounds.weekEnd
      ? acc + 1
      : acc;
  }, 0);

  const goal = Math.max(1, settings.weeklyGoal);
  const goalMet = count >= goal;
  const progressPercent = Math.min(100, Math.round((count / goal) * 100));

  return {
    ...bounds,
    count,
    goal,
    goalMet,
    progressPercent,
  };
}

export function groupApplicationsByWeek(
  applications: ApplicationRecord[],
  settings: TrackerSettings,
  referenceTodayIso?: string,
): WeekGroup[] {
  const todayIso = referenceTodayIso ?? formatLocalIsoDate(new Date());
  const currentBounds = getWeekBounds(todayIso, settings.weekStartDay);
  const goal = Math.max(1, settings.weeklyGoal);

  const buckets = new Map<
    string,
    { bounds: WeekBounds; applications: ApplicationRecord[] }
  >();

  for (const app of applications) {
    const bounds = getWeekBounds(app.dateApplied, settings.weekStartDay);
    const existing = buckets.get(bounds.weekStart);
    if (existing) {
      existing.applications.push(app);
    } else {
      buckets.set(bounds.weekStart, {
        bounds,
        applications: [app],
      });
    }
  }

  const groups: WeekGroup[] = [];
  for (const { bounds, applications: bucketApps } of buckets.values()) {
    const sortedApps = [...bucketApps].sort((a, b) => {
      const dateCmp = b.dateApplied.localeCompare(a.dateApplied);
      if (dateCmp !== 0) return dateCmp;
      return b.createdAt - a.createdAt;
    });

    const count = sortedApps.length;
    groups.push({
      ...bounds,
      count,
      goal,
      goalMet: count >= goal,
      progressPercent: Math.min(100, Math.round((count / goal) * 100)),
      isCurrentWeek: bounds.weekStart === currentBounds.weekStart,
      applications: sortedApps,
    });
  }

  groups.sort((a, b) => {
    const cmp = a.weekStart.localeCompare(b.weekStart);
    return settings.weekSortOrder === 'asc' ? cmp : -cmp;
  });

  return groups;
}
