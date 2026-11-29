import { beforeEach, describe, expect, test } from 'bun:test';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
} as Storage;

beforeEach(() => store.clear());

describe('saved settings', () => {
  test('a new device follows the plan at 18.5°C', () => {
    expect(loadSettings().thermostat).toBe(18.5);
  });

  test('the old plan saved on first load at 19°C moves to 18.5°C', () => {
    store.set('heat:settings:v1', JSON.stringify({ ...DEFAULT_SETTINGS, thermostat: 19 }));
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  test('anything changed under the old plan is kept', () => {
    const mine = { ...DEFAULT_SETTINGS, thermostat: 19, efficiency: 90 };
    store.set('heat:settings:v1', JSON.stringify(mine));
    expect(loadSettings()).toEqual(mine);
  });

  test('turning it up to 19°C sticks', () => {
    saveSettings({ ...DEFAULT_SETTINGS, thermostat: 19 });
    expect(loadSettings().thermostat).toBe(19);
  });

  test('the plan itself is never saved, and saving clears the old key', () => {
    store.set('heat:settings:v1', '{}');
    saveSettings(DEFAULT_SETTINGS);
    expect(store.size).toBe(0);
  });
});
