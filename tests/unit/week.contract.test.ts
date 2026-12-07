import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type TrackerSettings } from '../../src/types';
import {
  formatLocalIsoDate,
  formatWeekLabel,
  getCurrentWeekProgress,
  getWeekBounds,
  groupApplicationsByWeek,
  parseLocalIsoDate,
} from '../../src/utils/week';
import { makeApplicationRecord } from '../fixtures/records';

describe('Weekly Grouping & Goal Progress Contract (SPEC §3)', () => {
  describe('Local Date Safety', () => {
    it('parses YYYY-MM-DD strictly in local timezone without off-by-one UTC drift', () => {
      const parsed = parseLocalIsoDate('2026-12-06');
      expect(parsed.getFullYear()).toBe(2026);
      expect(parsed.getMonth()).toBe(11); // December (0-indexed)
      expect(parsed.getDate()).toBe(6);
      expect(parsed.getHours()).toBe(0);
    });

    it('formats late-evening Saturday local Date without rolling over into Sunday UTC', () => {
      const saturdayLateNight = new Date(2026, 11, 12, 23, 55, 0);
      expect(formatLocalIsoDate(saturdayLateNight)).toBe('2026-12-12');
    });
  });

  describe('getWeekBounds', () => {
    it('computes Sunday–Saturday bounds when weekStartDay = 0 (default)', () => {
      // Dec 6, 2026 is a Sunday; Dec 12, 2026 is a Saturday
      for (const day of [
        '2026-12-06',
        '2026-12-07',
        '2026-12-09',
        '2026-12-12',
      ]) {
        const bounds = getWeekBounds(day, 0);
        expect(bounds.weekStart).toBe('2026-12-06');
        expect(bounds.weekEnd).toBe('2026-12-12');
      }
    });

    it('handles month rollovers, year rollovers, and leap years accurately (weekStartDay = 0)', () => {
      // Nov 30, 2026 is Monday -> week starts Sunday Nov 29, ends Saturday Dec 5
      expect(getWeekBounds('2026-11-30', 0)).toMatchObject({
        weekStart: '2026-11-29',
        weekEnd: '2026-12-05',
      });

      // Dec 31, 2026 is Thursday -> week starts Sun Dec 27, 2026, ends Sat Jan 2, 2027
      expect(getWeekBounds('2026-12-31', 0)).toMatchObject({
        weekStart: '2026-12-27',
        weekEnd: '2027-01-02',
      });

      // Feb 29, 2028 is Tuesday (leap year) -> Sun Feb 27 to Sat Mar 4, 2028
      expect(getWeekBounds('2028-02-29', 0)).toMatchObject({
        weekStart: '2028-02-27',
        weekEnd: '2028-03-04',
      });
    });

    it('computes Monday–Sunday bounds when weekStartDay = 1', () => {
      // Sunday Dec 6, 2026 belongs to Monday Nov 30 – Sunday Dec 6
      expect(getWeekBounds('2026-12-06', 1)).toMatchObject({
        weekStart: '2026-11-30',
        weekEnd: '2026-12-06',
      });
      // Monday Dec 7, 2026 starts Dec 7 – Dec 13
      expect(getWeekBounds('2026-12-07', 1)).toMatchObject({
        weekStart: '2026-12-07',
        weekEnd: '2026-12-13',
      });
    });
  });

  describe('formatWeekLabel', () => {
    it('formats same-month, cross-month, and cross-year labels cleanly', () => {
      expect(formatWeekLabel('2026-12-06', '2026-12-12')).toBe(
        'Dec 6 – Dec 12, 2026',
      );
      expect(formatWeekLabel('2026-11-29', '2026-12-05')).toBe(
        'Nov 29 – Dec 5, 2026',
      );
      expect(formatWeekLabel('2026-12-27', '2027-01-02')).toBe(
        'Dec 27, 2026 – Jan 2, 2027',
      );
    });
  });

  describe('getCurrentWeekProgress & groupApplicationsByWeek', () => {
    it('computes goal progress accurately for empty, partial, met, and exceeded weeks', () => {
      const settings: TrackerSettings = { ...DEFAULT_SETTINGS, weeklyGoal: 4 };
      const today = '2026-12-09';

      expect(getCurrentWeekProgress([], settings, today)).toEqual({
        weekStart: '2026-12-06',
        weekEnd: '2026-12-12',
        label: 'Dec 6 – Dec 12, 2026',
        count: 0,
        goal: 4,
        goalMet: false,
        progressPercent: 0,
      });

      const apps = [
        makeApplicationRecord({ dateApplied: '2026-12-06' }),
        makeApplicationRecord({ dateApplied: '2026-12-08' }),
        makeApplicationRecord({ dateApplied: '2026-12-01' }), // prior week
      ];
      expect(getCurrentWeekProgress(apps, settings, today)).toMatchObject({
        count: 2,
        goal: 4,
        goalMet: false,
        progressPercent: 50,
      });

      const metApps = [
        ...apps,
        makeApplicationRecord({ dateApplied: '2026-12-09' }),
        makeApplicationRecord({ dateApplied: '2026-12-10' }),
        makeApplicationRecord({ dateApplied: '2026-12-11' }),
      ];
      expect(getCurrentWeekProgress(metApps, settings, today)).toMatchObject({
        count: 5,
        goal: 4,
        goalMet: true,
        progressPercent: 100,
      });
    });

    it('groups applications by week, marks isCurrentWeek, and respects desc/asc weekSortOrder', () => {
      const apps = [
        makeApplicationRecord({ id: 'w1-a', dateApplied: '2026-11-25' }), // week 2026-11-22
        makeApplicationRecord({ id: 'w2-a', dateApplied: '2026-12-01' }), // week 2026-11-29
        makeApplicationRecord({ id: 'w2-b', dateApplied: '2026-12-04' }), // week 2026-11-29
        makeApplicationRecord({ id: 'w3-a', dateApplied: '2026-12-07' }), // week 2026-12-06 (current)
      ];

      const descGroups = groupApplicationsByWeek(
        apps,
        { ...DEFAULT_SETTINGS, weekSortOrder: 'desc', weeklyGoal: 2 },
        '2026-12-09',
      );
      expect(descGroups.map((g) => g.weekStart)).toEqual([
        '2026-12-06',
        '2026-11-29',
        '2026-11-22',
      ]);
      expect(descGroups[0].isCurrentWeek).toBe(true);
      expect(descGroups[1].isCurrentWeek).toBe(false);
      expect(descGroups[1].goalMet).toBe(true);
      expect(descGroups[1].applications.map((a) => a.id)).toEqual([
        'w2-b',
        'w2-a',
      ]);

      const ascGroups = groupApplicationsByWeek(
        apps,
        { ...DEFAULT_SETTINGS, weekSortOrder: 'asc', weeklyGoal: 2 },
        '2026-12-09',
      );
      expect(ascGroups.map((g) => g.weekStart)).toEqual([
        '2026-11-22',
        '2026-11-29',
        '2026-12-06',
      ]);
    });
  });
});
