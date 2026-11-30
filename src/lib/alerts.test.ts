import { describe, expect, it } from 'vitest';
import { budgetAlerts, crossedAlert, type AlertGroup } from './alerts';

const groups: AlertGroup[] = [
  { key: 'housing_budget', match: 'H', label: 'Housing' },
  { key: 'shopping_budget', match: 'S', label: 'Shopping' },
  { key: 'daily_needs_budget', match: 'D', label: 'Daily' },
];

describe('peringatan budget', () => {
  it('warn ≥ ambang, over > limit, terurut paling parah', () => {
    const a = budgetAlerts(groups, { housing_budget: 100, shopping_budget: 100, daily_needs_budget: 100 }, { H: 86, S: 120, D: 50 }, 85);
    expect(a.map(x => [x.label, x.level, x.pct])).toEqual([['Shopping', 'over', 120], ['Housing', 'warn', 86]]);
  });
  it('limit 0 diabaikan', () => {
    expect(budgetAlerts(groups, {}, { H: 999 }, 85)).toEqual([]);
  });
  it('crossedAlert hanya saat melewati ambang/limit', () => {
    expect(crossedAlert(80, 10, 100, 85)).toBe('warn');
    expect(crossedAlert(86, 5, 100, 85)).toBeNull();
    expect(crossedAlert(95, 10, 100, 85)).toBe('over');
    expect(crossedAlert(110, 10, 100, 85)).toBeNull();
    expect(crossedAlert(0, 10, 0, 85)).toBeNull();
  });
});
