import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './AppShell.android';

// The shell's neighbours fetch data or portal heavy UI; only the navigation chrome is under test.
vi.mock('./PullToRefresh', () => ({
  PullToRefresh: ({ children }: { children: React.ReactNode }) => <div data-lifeos-scroll-root>{children}</div>,
}));
vi.mock('./OfflineBanner', () => ({ OfflineBanner: () => null }));
vi.mock('./FocusSessionManager', () => ({ FocusSessionManager: () => null }));
vi.mock('./FocusPiPWindow', () => ({ FocusPiPWindow: () => null }));
vi.mock('./BrainDumpModal', () => ({
  BrainDumpModal: ({ isOpen, initialText }: { isOpen: boolean; initialText?: string }) =>
    isOpen ? <div data-testid="brain-dump">{initialText}</div> : null,
}));
vi.mock('./AIChatModal', () => ({ AIChatModal: () => null }));
vi.mock('./AppJoyrideTour', () => ({ AppJoyrideTour: () => null }));
vi.mock('./onboarding/OnboardingWizardModal', () => ({ OnboardingWizardModal: () => null }));
vi.mock('./ui/UserBlobatar', () => ({ UserBlobatar: () => null }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="*" element={<p>screen</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

// `hidden: true`: while the sheet is open (or animating out) the rest of the page is aria-hidden.
const bar = () => screen.getByRole('navigation', { name: 'Main', hidden: true });
const title = () => screen.getByRole('heading', { level: 1, hidden: true }).textContent;

describe('AppShell (android)', () => {
  it('shows five destinations and marks the current one', () => {
    renderAt('/tasks');
    const items = within(bar()).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(['Dashboard', 'Tasks', 'Habits', 'Finance', 'More']);
    expect(within(bar()).getByRole('link', { name: 'Tasks' }).getAttribute('aria-current')).toBe('page');
    expect(title()).toBe('Tasks');
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });

  it('switches destination from the bar', () => {
    renderAt('/dashboard');
    fireEvent.click(within(bar()).getByRole('link', { name: 'Finance' }));
    expect(title()).toBe('Finance');
    expect(within(bar()).getByRole('link', { name: 'Finance' }).getAttribute('aria-current')).toBe('page');
  });

  it('opens More, navigates to a secondary route and closes the sheet', async () => {
    renderAt('/dashboard');
    fireEvent.click(within(bar()).getByRole('button', { name: 'More' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).queryByRole('link', { name: 'Tasks' })).toBeNull();
    fireEvent.click(within(sheet).getByRole('link', { name: 'Notes' }));

    expect(title()).toBe('Notes');
    expect(within(bar()).getByRole('button', { name: 'More', hidden: true }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('button', { name: 'Back', hidden: true })).toBeTruthy();
    // jsdom never finishes the exit animation, so assert on the dialog state rather than removal.
    await waitFor(() => expect(sheet.getAttribute('data-state')).toBe('closed'));
  });

  it('goes to the dashboard from Back when there is no history', () => {
    renderAt('/settings');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(title()).toBe('Dashboard');
  });

  it('changes the app bar container colour while the page is scrolled', () => {
    const { container } = renderAt('/habits');
    const root = container.querySelector<HTMLElement>('[data-lifeos-scroll-root]')!;
    Object.defineProperty(root, 'scrollHeight', { value: 2000 });
    Object.defineProperty(root, 'clientHeight', { value: 600 });
    const header = container.querySelector('header')!;
    expect(header.className.split(' ')).toContain('bg-m3-surface');

    root.scrollTop = 120;
    fireEvent.scroll(root);
    expect(header.className.split(' ')).toContain('bg-m3-surface-container');

    fireEvent.click(within(bar()).getByRole('link', { name: 'Tasks' }));
    expect(header.getAttribute('data-scrolled')).toBe('false');
  });

  it('uses shared-axis into and out of a detail screen, fade-through between destinations', async () => {
    renderAt('/dashboard');
    const screenClass = () => screen.getByText('screen').parentElement!.className;
    expect(screenClass()).toContain('m3-fade-through');

    fireEvent.click(within(bar()).getByRole('button', { name: 'More' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('link', { name: 'Notes' }));
    expect(screenClass()).toContain('m3-shared-axis-forward');

    // MemoryRouter leaves window.history alone; say there is something to pop, as BrowserRouter would.
    window.history.replaceState({ idx: 1 }, '');
    fireEvent.click(screen.getByRole('button', { name: 'Back', hidden: true }));
    await waitFor(() => expect(title()).toBe('Dashboard'));
    expect(screenClass()).toContain('m3-shared-axis-back');
    window.history.replaceState(null, '');
  });

  it('declares a selection haptic on destinations other than the current one', () => {
    renderAt('/tasks');
    const haptic = (name: string) => within(bar()).getByRole('link', { name }).getAttribute('data-haptic');
    expect(haptic('Tasks')).toBeNull();
    expect(haptic('Finance')).toBe('selection');
  });

  it('hides the navigation bar on full-screen routes', () => {
    renderAt('/chat');
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
  });

  it('opens the brain dump from a window event', () => {
    renderAt('/dashboard');
    act(() => {
      window.dispatchEvent(new CustomEvent('lifeos:openBrainDump', { detail: { text: 'hello' } }));
    });
    expect(screen.getByTestId('brain-dump').textContent).toBe('hello');
  });

  it('places a circular + button beside the pill nav on Dashboard, Tasks, Habits and Finance', () => {
    const onFinanceAdd = vi.fn();
    const onHabitsAdd = vi.fn();
    window.addEventListener('lifeos:finance:add', onFinanceAdd);
    window.addEventListener('lifeos:habits:add', onHabitsAdd);
    try {
      const { unmount } = renderAt('/finance');
      const financeAdd = screen.getByRole('button', { name: 'Add transaction' });
      expect(financeAdd.hasAttribute('data-nav-add-fab')).toBe(true);
      fireEvent.click(financeAdd);
      expect(onFinanceAdd).toHaveBeenCalledTimes(1);
      unmount();

      const { unmount: unmountHabits } = renderAt('/habits');
      const habitsAdd = screen.getByRole('button', { name: 'New habit' });
      expect(habitsAdd.hasAttribute('data-nav-add-fab')).toBe(true);
      fireEvent.click(habitsAdd);
      expect(onHabitsAdd).toHaveBeenCalledTimes(1);
      unmountHabits();

      for (const [path, name] of [['/dashboard', 'Quick Add'], ['/tasks', 'New task']] as const) {
        const screenAt = renderAt(path);
        expect(screen.getByRole('button', { name }).hasAttribute('data-nav-add-fab')).toBe(true);
        screenAt.unmount();
      }

      renderAt('/calendar');
      expect(document.querySelector('[data-nav-add-fab]')).toBeNull();
    } finally {
      window.removeEventListener('lifeos:finance:add', onFinanceAdd);
      window.removeEventListener('lifeos:habits:add', onHabitsAdd);
    }
  });
});
