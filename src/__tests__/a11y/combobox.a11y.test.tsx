import React, { useState } from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { Combobox } from '../../../playground/react/src/__generated__/Combobox/Combobox';

expect.extend(matchers);

const FRUIT = [
  { value: 'apple', label: 'Apple' },
  { value: 'apricot', label: 'Apricot' },
  { value: 'banana', label: 'Banana' },
  { value: 'grape', label: 'Grape', disabled: true },
  { value: 'cherry', label: 'Cherry' },
];

const field = () => screen.getByRole('combobox', { name: 'Fruit' });
const labels = () => screen.queryAllByRole('option').map((o) => o.textContent);

describe('Combobox a11y & interactions', () => {
  test('passes axe closed and open', async () => {
    const { container } = render(<Combobox label="Fruit" options={FRUIT} />);
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(field());
    expect(await axe(container)).toHaveNoViolations();
  });

  test('passes axe with a value, no results and disabled', async () => {
    const { container } = render(
      <>
        <Combobox label="Fruit" options={FRUIT} defaultValue="banana" />
        <Combobox label="Other" options={FRUIT} disabled />
      </>,
    );
    await userEvent.type(screen.getByRole('combobox', { name: 'Fruit' }), 'zzz');
    expect(await axe(container)).toHaveNoViolations();
  });

  test('exposes combobox semantics', async () => {
    render(<Combobox label="Fruit" options={FRUIT} />);
    const input = field();
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).toBeNull();
    await userEvent.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveAttribute('aria-controls', screen.getByRole('listbox').id);
    expect(labels()).toEqual(['Apple', 'Apricot', 'Banana', 'Grape', 'Cherry']);
  });

  test('typing filters, highlights the first match and announces the count', async () => {
    render(<Combobox label="Fruit" options={FRUIT} />);
    await userEvent.type(field(), 'ap');
    expect(labels()).toEqual(['Apple', 'Apricot', 'Grape']);
    const first = screen.getByRole('option', { name: 'Apple' });
    expect(field()).toHaveAttribute('aria-activedescendant', first.id);
    expect(screen.getByRole('status')).toHaveTextContent('3 results available');
  });

  test('shows and announces an empty message', async () => {
    render(<Combobox label="Fruit" options={FRUIT} emptyMessage="Nothing found" />);
    await userEvent.type(field(), 'zzz');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing found');
  });

  test('arrow keys move through options, skip disabled ones, and Enter selects', async () => {
    const onValueChange = vi.fn();
    render(<Combobox label="Fruit" options={FRUIT} onValueChange={onValueChange} />);
    field().focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(field()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Apple' }).id);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(field()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Cherry' }).id);
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('cherry');
    expect(field()).toHaveValue('Cherry');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
  });

  test('ArrowUp from closed opens on the last option', async () => {
    render(<Combobox label="Fruit" options={FRUIT} />);
    field().focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(field()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Cherry' }).id);
  });

  test('clicking an option selects it and marks it aria-selected', async () => {
    const onValueChange = vi.fn();
    render(<Combobox label="Fruit" options={FRUIT} onValueChange={onValueChange} />);
    await userEvent.click(field());
    await userEvent.click(screen.getByRole('option', { name: 'Banana' }));
    expect(onValueChange).toHaveBeenCalledWith('banana');
    expect(field()).toHaveValue('Banana');
    await userEvent.click(field());
    // Reopening shows every option again, with the current one selected.
    expect(labels()).toHaveLength(5);
    expect(screen.getByRole('option', { name: 'Banana' })).toHaveAttribute('aria-selected', 'true');
  });

  test('disabled options cannot be picked', async () => {
    const onValueChange = vi.fn();
    render(<Combobox label="Fruit" options={FRUIT} onValueChange={onValueChange} />);
    await userEvent.click(field());
    const grape = screen.getByRole('option', { name: 'Grape' });
    expect(grape).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(grape);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test('Escape closes and restores the selected label', async () => {
    render(<Combobox label="Fruit" options={FRUIT} defaultValue="apple" />);
    await userEvent.click(field());
    await userEvent.type(field(), 'zz');
    await userEvent.keyboard('{Escape}');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(field()).toHaveValue('Apple');
    expect(field()).toHaveFocus();
  });

  test('blur closes and reverts unfinished text', async () => {
    render(
      <>
        <Combobox label="Fruit" options={FRUIT} defaultValue="apple" />
        <button>elsewhere</button>
      </>,
    );
    await userEvent.click(field());
    await userEvent.type(field(), 'xyz');
    await userEvent.tab();
    expect(field()).toHaveValue('Apple');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
  });

  test('emptying the field clears the value', async () => {
    const onValueChange = vi.fn();
    render(<Combobox label="Fruit" options={FRUIT} defaultValue="apple" onValueChange={onValueChange} />);
    await userEvent.clear(field());
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  test('custom filter and onInputChange', async () => {
    const onInputChange = vi.fn();
    render(
      <Combobox
        label="Fruit"
        options={FRUIT}
        onInputChange={onInputChange}
        filter={(o: { label: string }, q: string) => o.label.toLowerCase().startsWith(q.toLowerCase())}
      />,
    );
    await userEvent.type(field(), 'rr');
    expect(onInputChange).toHaveBeenLastCalledWith('rr');
    expect(screen.queryByRole('option')).toBeNull();
  });

  test('works controlled and submits through name', async () => {
    function Harness() {
      const [v, setV] = useState<string | null>('banana');
      return <Combobox label="Fruit" name="fruit" options={FRUIT} value={v} onValueChange={setV} />;
    }
    const { container } = render(<Harness />);
    expect(field()).toHaveValue('Banana');
    expect((container.querySelector('input[name="fruit"]') as HTMLInputElement).value).toBe('banana');
    await userEvent.click(field());
    await userEvent.click(screen.getByRole('option', { name: 'Apple' }));
    expect((container.querySelector('input[name="fruit"]') as HTMLInputElement).value).toBe('apple');
  });

  test('the toggle button opens and closes the list', async () => {
    render(<Combobox label="Fruit" options={FRUIT} />);
    const toggle = screen.getByRole('button', { name: 'Show options' });
    await userEvent.click(toggle);
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(field()).toHaveFocus();
    await userEvent.click(toggle);
    expect(field()).toHaveAttribute('aria-expanded', 'false');
  });

  test('disabled field does not open', async () => {
    render(<Combobox label="Fruit" options={FRUIT} disabled />);
    await userEvent.click(field());
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(within(document.body).getByRole('button', { name: 'Show options' })).toBeDisabled();
  });
});
