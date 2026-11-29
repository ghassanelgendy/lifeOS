import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { KhatmahPlannerView } from '../../lib/quran-memorizer/src/components/KhatmahPlannerView';
import { topBackLayer } from '../lib/backStack';

describe('Quran screen back layers (Android system back)', () => {
  beforeEach(() => localStorage.clear());

  it('closes the new-plan sheet instead of leaving the screen', () => {
    render(<KhatmahPlannerView />);
    expect(topBackLayer()).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: /إنشاء خطة حفظ جديدة/ }));
    const layer = topBackLayer();
    expect(layer).toBeDefined();

    act(() => layer!.close());
    expect(topBackLayer()).toBeUndefined();
  });
});
