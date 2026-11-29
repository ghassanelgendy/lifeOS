import { act, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AndroidBackNavigation } from './AndroidBackNavigation';
import { topBackLayer, useBackLayer } from '../lib/backStack';

const native = vi.hoisted(() => ({
  press: (() => {}) as () => void,
  minimize: vi.fn(async () => {}),
}));

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (_event: string, listener: () => void) => {
      native.press = listener;
      return { remove: async () => {} };
    }),
    minimizeApp: native.minimize,
  },
}));
vi.mock('../lib/androidAuth', () => ({ isAndroidNative: () => true }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u' }, loading: false }) }));

function Screens() {
  const { pathname } = useLocation();
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  useBackLayer(sheet, () => setSheet(false));
  useBackLayer(dialog, () => setDialog(false));
  return (
    <>
      <p data-testid="path">{pathname}</p>
      <p data-testid="layers">{`${sheet} ${dialog}`}</p>
      <button onClick={() => setSheet(true)}>sheet</button>
      <button onClick={() => setDialog(true)}>dialog</button>
    </>
  );
}

// MemoryRouter doesn't write history.state.idx, so the test supplies it.
const setHistoryIndex = (idx: number) => window.history.replaceState({ idx }, '');
const click = (name: string) => act(() => screen.getByRole('button', { name }).click());
const pressBack = () => act(() => native.press());
const text = (id: string) => screen.getByTestId(id).textContent;

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={['/dashboard', path]} initialIndex={1}>
      <AndroidBackNavigation />
      <Routes>
        <Route path="*" element={<Screens />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AndroidBackNavigation', () => {
  beforeEach(() => native.minimize.mockClear());
  afterEach(() => {
    cleanup();
    setHistoryIndex(0);
  });

  it('closes layers newest first, then pops history', () => {
    setHistoryIndex(1);
    renderApp('/tasks');
    click('sheet');
    click('dialog');

    pressBack();
    expect(text('layers')).toBe('true false');
    pressBack();
    expect(text('layers')).toBe('false false');
    expect(text('path')).toBe('/tasks');
    pressBack();
    expect(text('path')).toBe('/dashboard');
    expect(native.minimize).not.toHaveBeenCalled();
    expect(topBackLayer()).toBeUndefined();
  });

  it('backgrounds the app on the start destination, after closing any layer', () => {
    renderApp('/dashboard');
    click('sheet');
    pressBack();
    expect(native.minimize).not.toHaveBeenCalled();
    pressBack();
    expect(native.minimize).toHaveBeenCalledTimes(1);
    expect(text('path')).toBe('/dashboard');
  });

  it('goes to the start destination from a deep screen without history', () => {
    setHistoryIndex(0);
    renderApp('/finance');
    pressBack();
    expect(text('path')).toBe('/dashboard');
    expect(native.minimize).not.toHaveBeenCalled();
  });
});
