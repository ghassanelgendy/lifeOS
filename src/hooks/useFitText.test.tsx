import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFitText } from './useFitText';

function Box({ text }: { text: string }) {
  const ref = useFitText<HTMLDivElement>(text, true);
  return (
    <div ref={ref} data-testid="box">
      <p>{text}</p>
    </div>
  );
}

describe('useFitText', () => {
  afterEach(() => vi.restoreAllMocks());

  // jsdom has no layout: pretend the text is 20 lines tall in a 400px box.
  const fakeLayout = () => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return parseFloat(this.querySelector('p')?.style.fontSize || '30') * 20;
    });
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ fontSize: '30px' } as CSSStyleDeclaration);
  };

  it('shrinks the text until it fits', () => {
    fakeLayout();
    const { container } = render(<Box text="ذكر" />);
    expect(container.querySelector('p')!.style.fontSize).toBe('20px');
  });

  it('stops at 14px and lets longer text scroll', () => {
    fakeLayout();
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(5000);
    const { container } = render(<Box text="ذكر طويل" />);
    expect(container.querySelector('p')!.style.fontSize).toBe('14px');
  });
});
