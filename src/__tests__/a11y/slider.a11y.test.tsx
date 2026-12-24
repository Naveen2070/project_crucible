import React, { useState } from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { Slider } from '../../../playground/react/src/__generated__/Slider/Slider';

expect.extend(matchers);

describe('Slider a11y & interactions', () => {
  test('passes axe with zero violations', async () => {
    const { container } = render(
      <Slider aria-label="Volume" value={30} onValueChange={() => {}} showValue />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  test('is a native range input exposed as a slider with its range and value', () => {
    render(
      <Slider aria-label="Volume" value={30} min={10} max={50} step={5} onValueChange={() => {}} />,
    );
    const slider = screen.getByRole('slider', { name: 'Volume' }) as HTMLInputElement;
    expect(slider.type).toBe('range');
    expect(slider.min).toBe('10');
    expect(slider.max).toBe('50');
    expect(slider.step).toBe('5');
    expect(slider.value).toBe('30');
  });

  test('reports snapped values', () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Volume" value={0} step={10} onValueChange={onValueChange} />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '47' } });
    expect(onValueChange).toHaveBeenLastCalledWith(50);
  });

  test('works controlled', () => {
    function Harness() {
      const [value, setValue] = useState(20);
      return <Slider aria-label="Volume" value={value} onValueChange={setValue} showValue />;
    }
    const { container } = render(<Harness />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '65' } });
    expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('65');
    expect(container.querySelector('output')?.textContent).toBe('65');
  });

  test('exposes the filled share of the track as a CSS variable', () => {
    render(<Slider aria-label="Volume" value={25} min={0} max={100} onValueChange={() => {}} />);
    expect(screen.getByRole('slider').style.getPropertyValue('--slider-fill')).toBe('25%');
  });

  test('disabled prevents interaction state', () => {
    render(<Slider aria-label="Volume" value={25} disabled onValueChange={() => {}} />);
    expect((screen.getByRole('slider') as HTMLInputElement).disabled).toBe(true);
  });

  test('the visible value is hidden from assistive tech (the slider already announces it)', () => {
    const { container } = render(
      <Slider aria-label="Volume" value={25} showValue onValueChange={() => {}} />,
    );
    expect(container.querySelector('output')?.getAttribute('aria-hidden')).toBe('true');
  });
});
