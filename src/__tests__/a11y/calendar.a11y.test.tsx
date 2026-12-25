import React, { useState } from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { Calendar } from '../../../playground/react/src/__generated__/Calendar/Calendar';

expect.extend(matchers);

const DEC = new Date(2026, 11, 1);
const day = (n: number) => screen.getByRole('button', { name: new RegExp(`December ${n}, 2026`) });
const pressed = () =>
  screen.queryAllByRole('gridcell').filter((c) => c.getAttribute('aria-selected') === 'true');

describe('Calendar a11y & interactions', () => {
  test('passes axe with zero violations', async () => {
    const { container } = render(<Calendar month={DEC} value={new Date(2026, 11, 25)} onValueChange={() => {}} locale="en-US" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  test('passes axe with constraints, outside days hidden and disabled', async () => {
    const { container } = render(
      <>
        <Calendar month={DEC} locale="en-US" min={new Date(2026, 11, 5)} max={new Date(2026, 11, 20)} showOutsideDays={false} />
        <Calendar month={DEC} locale="en-US" disabled />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  test('is a labelled grid with column headers, a live month title and full-date button names', () => {
    render(<Calendar month={DEC} locale="en-US" />);
    const grid = screen.getByRole('grid', { name: 'December 2026' });
    expect(within(grid).getAllByRole('columnheader')).toHaveLength(7);
    expect(within(grid).getAllByRole('row')).toHaveLength(7); // header + six weeks
    expect(screen.getByText('December 2026')).toHaveAttribute('aria-live', 'polite');
    expect(day(25)).toHaveAccessibleName('Friday, December 25, 2026');
  });

  test('weeks can start on Monday', () => {
    render(<Calendar month={DEC} locale="en-US" weekStartsOn={1} />);
    const headers = screen.getAllByRole('columnheader').map((h) => h.getAttribute('abbr'));
    expect(headers[0]).toBe('Monday');
    expect(headers[6]).toBe('Sunday');
  });

  test('clicking a day selects it and reports it', async () => {
    const onValueChange = vi.fn();
    render(<Calendar month={DEC} locale="en-US" onValueChange={onValueChange} />);
    await userEvent.click(day(14));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0][0].getDate()).toBe(14);
    expect(pressed()).toHaveLength(1);
    expect(within(pressed()[0]).getByRole('button')).toHaveAccessibleName(/December 14/);
  });

  test('works controlled', async () => {
    function Harness() {
      const [value, setValue] = useState<Date | null>(new Date(2026, 11, 3));
      return <Calendar month={DEC} locale="en-US" value={value} onValueChange={setValue} />;
    }
    render(<Harness />);
    expect(within(pressed()[0]).getByRole('button')).toHaveAccessibleName(/December 3,/);
    await userEvent.click(day(9));
    expect(within(pressed()[0]).getByRole('button')).toHaveAccessibleName(/December 9,/);
  });

  test('has a single tab stop (roving tabindex) on the selected day', () => {
    render(<Calendar month={DEC} locale="en-US" value={new Date(2026, 11, 10)} />);
    const stops = screen.getAllByRole('button').filter((b) => b.getAttribute('tabindex') === '0');
    expect(stops).toHaveLength(1);
    expect(stops[0]).toHaveAccessibleName(/December 10,/);
  });

  test('arrow keys move focus by day and week', async () => {
    render(<Calendar month={DEC} locale="en-US" value={new Date(2026, 11, 10)} />);
    day(10).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(day(11)).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(day(18)).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowUp}');
    expect(day(10)).toHaveFocus();
  });

  test('Home/End go to the ends of the week', async () => {
    render(<Calendar month={DEC} locale="en-US" value={new Date(2026, 11, 10)} />);
    day(10).focus();
    await userEvent.keyboard('{End}');
    expect(day(12)).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(day(6)).toHaveFocus();
  });

  test('moving past the end of the month shows the next month and keeps focus', async () => {
    render(<Calendar defaultMonth={DEC} locale="en-US" defaultValue={new Date(2026, 11, 31)} />);
    day(31).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('grid', { name: 'January 2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /January 1, 2027/ })).toHaveFocus();
  });

  test('PageDown / PageUp change month; Shift+PageDown changes year', async () => {
    render(<Calendar defaultMonth={DEC} locale="en-US" defaultValue={new Date(2026, 11, 15)} />);
    day(15).focus();
    await userEvent.keyboard('{PageDown}');
    expect(screen.getByRole('grid', { name: 'January 2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /January 15, 2027/ })).toHaveFocus();
    await userEvent.keyboard('{Shift>}{PageUp}{/Shift}');
    expect(screen.getByRole('grid', { name: 'January 2026' })).toBeInTheDocument();
  });

  test('prev/next buttons change the month and are announced', async () => {
    const onMonthChange = vi.fn();
    render(<Calendar defaultMonth={DEC} locale="en-US" onMonthChange={onMonthChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('grid', { name: 'January 2027' })).toBeInTheDocument();
    expect(onMonthChange).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();
  });

  test('a controlled month does not change by itself', async () => {
    const onMonthChange = vi.fn();
    render(<Calendar month={DEC} locale="en-US" onMonthChange={onMonthChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(onMonthChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();
  });

  test('min/max/predicate disable days, skip them with the keyboard and bound the month buttons', async () => {
    const onValueChange = vi.fn();
    render(
      <Calendar
        month={DEC}
        locale="en-US"
        value={new Date(2026, 11, 10)}
        min={new Date(2026, 11, 5)}
        max={new Date(2026, 11, 20)}
        isDateDisabled={(d: Date) => d.getDate() === 11}
        onValueChange={onValueChange}
      />,
    );
    expect(day(4)).toBeDisabled();
    expect(day(21)).toBeDisabled();
    expect(day(11)).toBeDisabled();
    await userEvent.click(day(21));
    expect(onValueChange).not.toHaveBeenCalled();
    day(10).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(day(12)).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
  });

  test('marks today with aria-current', () => {
    const today = new Date();
    render(<Calendar month={today} locale="en-US" />);
    expect(document.querySelectorAll('[aria-current="date"]')).toHaveLength(1);
  });

  test('custom nav labels', () => {
    render(<Calendar month={DEC} previousLabel="Mois précédent" nextLabel="Mois suivant" />);
    expect(screen.getByRole('button', { name: 'Mois précédent' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mois suivant' })).toBeInTheDocument();
  });

  test('disabled disables everything', async () => {
    const onValueChange = vi.fn();
    render(<Calendar month={DEC} locale="en-US" disabled onValueChange={onValueChange} />);
    expect(screen.getAllByRole('button').every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    fireEvent.click(day(10));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
