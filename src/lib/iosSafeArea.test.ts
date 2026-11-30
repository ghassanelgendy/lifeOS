import { describe, it, expect } from 'vitest';
import { expectedTopInset } from './iosSafeArea';

describe('expectedTopInset', () => {
  it('matches the status bar height of common screens', () => {
    expect(expectedTopInset(375, 667)).toBe(20);
    expect(expectedTopInset(390, 844)).toBe(47);
    expect(expectedTopInset(393, 852)).toBe(59);
    expect(expectedTopInset(440, 956)).toBe(62);
    expect(expectedTopInset(820, 1180)).toBe(24);
  });
});
