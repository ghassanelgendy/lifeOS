import { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CheckCircle,
  Dumbbell,
  LayoutDashboard,
  Plus,
  Settings,
  FileText,
  Target,
  Wallet,
  Shield,
  Moon,
  Sun,
  BarChart3,
  Brain,
  Sparkles,
  Compass,
} from 'lucide-react';
import { useUIStore } from '../stores/useUIStore';
import { resolveEffectiveTheme } from '../lib/theme';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';
import { useBackLayer } from '../lib/backStack';

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const navigate = useNavigate();
  const { togglePrivacyMode, privacyMode, theme, setTheme } = useUIStore();
  useBackLayer(open, () => setOpen(false));

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const key = e.key?.toLowerCase();
      if ((key === 'k' && (e.metaKey || e.ctrlKey)) || ((key === 'p' || key === '/') && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  useEffect(() => {
    const handler = () => {
      setOpen(false);
      setShortcutsOpen(true);
    };

    window.addEventListener('lifeos:openKeyboardShortcuts', handler as EventListener);
    return () => window.removeEventListener('lifeos:openKeyboardShortcuts', handler as EventListener);
  }, []);

  const runCommand = (command: () => void) => {
    setOpen(false);
    command();
  };

  const openShortcutsPanel = () => {
    setOpen(false);
    setShortcutsOpen(true);
  };

  return (
    <>
      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Global Command Menu"
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-w-[640px] w-full bg-popover text-popover-foreground shadow-2xl rounded-xl border border-border p-2 z-[9999]"
        overlayClassName="fixed inset-0 bg-background/80 backdrop-blur-sm z-[9999]"
      >
        <div className="flex items-center border-b border-border px-3">
          <Command.Input
            placeholder="Type a command or search..."
            className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
        <Command.List className="max-h-[300px] overflow-y-auto overflow-x-hidden py-2 px-1 scrollbar-hide">
          <Command.Empty className="py-6 text-center text-sm">No results found.</Command.Empty>

          <Command.Group heading="Quick Actions" className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
            <Command.Item
              onSelect={() => runCommand(() => window.dispatchEvent(new CustomEvent('lifeos:openAIChat')))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground font-semibold text-primary"
            >
              <Sparkles className="me-2 h-4 w-4 text-primary animate-pulse" />
              <span>AI Assistant (Ctrl + A)</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => window.dispatchEvent(new CustomEvent('lifeos:openBrainDump')))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground font-semibold text-purple-600 dark:text-purple-400"
            >
              <Brain className="me-2 h-4 w-4 text-purple-500 animate-pulse" />
              <span>Cognitive Brain Dump (Ctrl + B)</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => {
                navigate('/tasks');
                // Tasks.tsx listens for this once it mounts; the route swap
                // above hasn't committed yet on this same tick.
                setTimeout(() => window.dispatchEvent(new CustomEvent('lifeos:openNewTask')), 50);
              })}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Plus className="me-2 h-4 w-4" />
              <span>Add Task</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => {
                navigate('/health');
                // Would trigger modal via global state in a full implementation
              })}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Plus className="me-2 h-4 w-4" />
              <span>Add InBody Scan</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/habits'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <CheckCircle className="me-2 h-4 w-4" />
              <span>Log Habit</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/finance'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Wallet className="me-2 h-4 w-4" />
              <span>Add Transaction</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/azkar'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground font-semibold text-emerald-600 dark:text-emerald-400"
            >
              <Sparkles className="me-2 h-4 w-4 text-emerald-500" />
              <span>الأذكار والأدعية (Azkar & Supplications)</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/calendar'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Calendar className="me-2 h-4 w-4" />
              <span>New Event</span>
            </Command.Item>
          </Command.Group>

          <Command.Separator className="my-1 h-px bg-border" />

          <Command.Group heading="Navigation" className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
            <Command.Item
              onSelect={() => runCommand(() => navigate('/dashboard'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <LayoutDashboard className="me-2 h-4 w-4" />
              <span>Dashboard</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/azkar'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Sparkles className="me-2 h-4 w-4" />
              <span>Azkar (الأذكار)</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/qadaa'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Compass className="me-2 h-4 w-4" />
              <span>قضاء الصلوات (Qadaa Prayers)</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/health'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Dumbbell className="me-2 h-4 w-4" />
              <span>Health & Bio-Metrics</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/habits'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Target className="me-2 h-4 w-4" />
              <span>Habits</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/academics'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <FileText className="me-2 h-4 w-4" />
              <span>Academics</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/notes'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <FileText className="me-2 h-4 w-4" />
              <span>Notes</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/calendar'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Calendar className="me-2 h-4 w-4" />
              <span>Calendar</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/finance'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Wallet className="me-2 h-4 w-4" />
              <span>Finance</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/analytics'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <BarChart3 className="me-2 h-4 w-4" />
              <span>Analytics</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate('/settings'))}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Settings className="me-2 h-4 w-4" />
              <span>Settings</span>
            </Command.Item>
          </Command.Group>

          <Command.Separator className="my-1 h-px bg-border" />

          <Command.Group heading="Preferences" className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
            <Command.Item
              onSelect={() => runCommand(togglePrivacyMode)}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              <Shield className="me-2 h-4 w-4" />
              <span>{privacyMode ? 'Disable' : 'Enable'} Privacy Mode</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => {
                const currentEffective = resolveEffectiveTheme(theme);
                setTheme(currentEffective === 'dark' ? 'light' : 'dark');
              })}
              className="group relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
            >
              {resolveEffectiveTheme(theme) === 'dark' ? <Sun className="me-2 h-4 w-4" /> : <Moon className="me-2 h-4 w-4" />}
              <span>Switch to {resolveEffectiveTheme(theme) === 'dark' ? 'Light' : 'Dark'} Mode</span>
            </Command.Item>
          </Command.Group>
        </Command.List>

        <div className="border-t border-border pt-2 px-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>Press <kbd className="px-1.5 py-0.5 bg-secondary rounded text-[10px]">ESC</kbd> to close</span>
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 bg-secondary rounded text-[10px]">Ctrl</kbd> +{' '}
              <kbd className="px-1.5 py-0.5 bg-secondary rounded text-[10px]">K</kbd> /{' '}
              <kbd className="px-1.5 py-0.5 bg-secondary rounded text-[10px]">P</kbd>
            </span>
            <button
              type="button"
              onClick={openShortcutsPanel}
              className="text-start underline underline-offset-2 hover:text-foreground"
              aria-label="Open keyboard shortcuts"
            >
              Press <kbd className="px-1.5 py-0.5 bg-secondary rounded text-[10px]">?</kbd> for shortcuts
            </button>
          </div>
        </div>
      </Command.Dialog>

      <KeyboardShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </>
  );
}
