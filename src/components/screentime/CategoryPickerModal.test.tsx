// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CategoryPickerModal } from './CategoryPickerModal';
import { useUIStore } from '../../stores/useUIStore';

describe('CategoryPickerModal', () => {
  beforeEach(() => {
    useUIStore.setState({ appCategoryOverrides: {}, language: 'en' });
  });

  it('saves chosen category for all app keys and closes', () => {
    const onClose = vi.fn();
    render(
      <CategoryPickerModal
        app={{
          app_name: 'Zzz App',
          platform: 'android',
          category: 'Uncategorized',
          extraKeys: ['pkg:com.zzz.app'],
        }}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Education' }));

    expect(useUIStore.getState().appCategoryOverrides).toEqual({
      'name:zzz app': 'Education',
      'pkg:com.zzz.app': 'Education',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('resets both app keys to empty string on Reset to automatic', () => {
    useUIStore.setState({
      appCategoryOverrides: {
        'name:zzz app': 'Education',
        'pkg:com.zzz.app': 'Education',
      },
    });
    const onClose = vi.fn();
    render(
      <CategoryPickerModal
        app={{
          app_name: 'Zzz App',
          platform: 'android',
          category: 'Education',
          category_source: 'override',
          extraKeys: ['pkg:com.zzz.app'],
        }}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset to automatic' }));

    expect(useUIStore.getState().appCategoryOverrides).toEqual({
      'name:zzz app': '',
      'pkg:com.zzz.app': '',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when app is null', () => {
    render(<CategoryPickerModal app={null} onClose={vi.fn()} />);

    expect(screen.queryByText('Change category')).toBeNull();
  });
});
