import { describe, expect, it } from 'vitest';
import { decideBack, startDestination, type BackState } from './androidBack';

const state = (patch: Partial<BackState>): BackState => ({
  layer: undefined,
  pathname: '/tasks',
  startPath: '/dashboard',
  historyIndex: 2,
  ...patch,
});
const layer = (blocking: boolean) => ({ blocking, close: () => {} });

describe('startDestination', () => {
  it('is login when signed out, else the default tab', () => {
    expect(startDestination(false, 'tasks')).toBe('/login');
    expect(startDestination(true, undefined)).toBe('/dashboard');
    expect(startDestination(true, 'tasks')).toBe('/tasks');
  });
});

describe('decideBack', () => {
  it('closes an open layer first, even on the start destination', () => {
    expect(decideBack(state({ layer: layer(false), pathname: '/dashboard' }))).toBe('close-layer');
  });

  it('leaves the app for a layer that cannot be stepped back from', () => {
    expect(decideBack(state({ layer: layer(true) }))).toBe('background');
  });

  it('backgrounds on the start destination even when there is history', () => {
    expect(decideBack(state({ pathname: '/dashboard' }))).toBe('background');
    expect(decideBack(state({ pathname: '/dashboard/' }))).toBe('background');
    expect(decideBack(state({ pathname: '/', historyIndex: 0 }))).toBe('background');
  });

  it('pops history on other screens', () => {
    expect(decideBack(state({}))).toBe('pop');
    expect(decideBack(state({ pathname: '/dashboard', startPath: '/tasks' }))).toBe('pop');
  });

  it('goes to the start destination from a deep screen with no history', () => {
    expect(decideBack(state({ pathname: '/finance', historyIndex: 0 }))).toBe('go-start');
  });

  it('backgrounds while auth is loading', () => {
    expect(decideBack(state({ startPath: null }))).toBe('background');
  });
});
