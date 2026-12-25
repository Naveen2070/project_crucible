import React, { useState } from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { DatePicker } from '../../../playground/react/src/__generated__/DatePicker/DatePicker';

expect.extend(matchers);

const trigger = () => screen.getByRole('button', { name: /date/i });

describe('DatePicker a11y & interactions', () => {
  test('passes axe closed and open', async () => {
    const { container } = render(<DatePicker label="Appointment date" locale="en-US" value={new Date(2026, 11, 25)} />);
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(trigger());
    expect(await axe(container)).toHaveNoViolations();
  });

  test('trigger announces popup state and the chosen date', async () => {
    render(<DatePicker label="Appointment date" locale="en-US" value={new Date(2026, 11, 25)} />);
    const t = trigger();
    expect(t).toHaveAccessibleName('Appointment date, Dec 25, 2026');
    expect(t).toHaveAttribute('aria-haspopup', 'dialog');
    expect(t).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(t);
    expect(t).toHaveAttribute('aria-expanded', 'true');
    expect(t).toHaveAttribute('aria-controls', screen.getByRole('dialog').id);
  });

  test('shows the placeholder until a date is chosen', () => {
    render(<DatePicker label="Date" placeholder="Choose…" />);
    expect(trigger()).toHaveTextContent('Choose…');
  });

  test('opening moves focus into the calendar', async () => {
    render(<DatePicker label="Date" locale="en-US" value={new Date(2026, 11, 10)} />);
    await userEvent.click(trigger());
    expect(screen.getByRole('button', { name: /December 10, 2026/ })).toHaveFocus();
  });

  test('picking a date selects it, closes the popup and returns focus to the trigger', async () => {
    const onValueChange = vi.fn();
    function Harness() {
      const [v, setV] = useState<Date | null>(new Date(2026, 11, 10));
      return <DatePicker label="Date" locale="en-US" value={v} onValueChange={(d: Date) => { setV(d); onValueChange(d); }} />;
    }
    render(<Harness />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('button', { name: /December 14, 2026/ }));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(trigger()).toHaveTextContent('Dec 14, 2026');
  });

  test('keyboard: Enter on a focused day picks it', async () => {
    render(<DatePicker label="Date" locale="en-US" defaultValue={new Date(2026, 11, 10)} />);
    await userEvent.click(trigger());
    await userEvent.keyboard('{ArrowRight}{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger()).toHaveTextContent('Dec 11, 2026');
  });

  test('Escape closes and restores focus; outside click closes', async () => {
    render(
      <>
        <DatePicker label="Date" locale="en-US" />
        <button>elsewhere</button>
      </>,
    );
    await userEvent.click(trigger());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger()).toHaveFocus();
    await userEvent.click(trigger());
    await userEvent.click(screen.getByText('elsewhere'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('submits the date with a form via name', () => {
    const { container } = render(<DatePicker label="Date" name="when" value={new Date(2026, 0, 5)} />);
    expect((container.querySelector('input[name="when"]') as HTMLInputElement).value).toBe('2026-01-05');
  });

  test('disabled trigger cannot open', async () => {
    render(<DatePicker label="Date" disabled />);
    await userEvent.click(trigger());
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
