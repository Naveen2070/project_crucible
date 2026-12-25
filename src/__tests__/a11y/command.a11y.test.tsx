import React from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { Command } from '../../../playground/react/src/__generated__/Command/Command';

expect.extend(matchers);

const ITEMS = [
  { value: 'new', label: 'New file', group: 'File', shortcut: '⌘N' },
  { value: 'open', label: 'Open…', group: 'File' },
  { value: 'print', label: 'Print', group: 'File', disabled: true },
  { value: 'theme', label: 'Change theme', group: 'View', keywords: ['dark'] },
  { value: 'settings', label: 'Settings' },
];

const field = () => screen.getByRole('combobox', { name: 'Command menu' });
const names = () => screen.queryAllByRole('option').map((o) => o.textContent?.replace(/⌘\w/, '').trim());
const activeName = () => document.getElementById(field().getAttribute('aria-activedescendant')!)?.textContent;

describe('Command a11y & interactions', () => {
  test('passes axe, including empty results', async () => {
    const { container } = render(<Command items={ITEMS} />);
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.type(field(), 'zzz');
    expect(await axe(container)).toHaveNoViolations();
  });

  test('is an always-expanded combobox controlling a labelled listbox', () => {
    render(<Command items={ITEMS} />);
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(field()).toHaveAttribute('aria-controls', screen.getByRole('listbox', { name: 'Command menu' }).id);
  });

  test('renders groups with headings, ungrouped items first', () => {
    render(<Command items={ITEMS} />);
    expect(names()).toEqual(['Settings', 'New file', 'Open…', 'Print', 'Change theme']);
    const file = screen.getByRole('group', { name: 'File' });
    expect(within(file).getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('group', { name: 'View' })).toBeInTheDocument();
  });

  test('the first enabled item starts active', () => {
    render(<Command items={ITEMS} />);
    expect(activeName()).toBe('Settings');
  });

  test('typing filters, ranks and announces the count', async () => {
    render(<Command items={ITEMS} />);
    await userEvent.type(field(), 'e');
    expect(screen.getByRole('status')).toHaveTextContent(/results available/);
    await userEvent.clear(field());
    await userEvent.type(field(), 'set');
    expect(names()).toEqual(['Settings']);
    expect(screen.getByRole('status')).toHaveTextContent('1 result available');
  });

  test('finds items by keyword', async () => {
    render(<Command items={ITEMS} />);
    await userEvent.type(field(), 'dark');
    expect(names()).toEqual(['Change theme']);
  });

  test('shows and announces the empty message', async () => {
    render(<Command items={ITEMS} emptyMessage="Nothing here" />);
    await userEvent.type(field(), 'zzz');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent('Nothing here');
    expect(field()).not.toHaveAttribute('aria-activedescendant');
  });

  test('arrow keys skip disabled items and loop; Enter runs the active one', async () => {
    const onSelect = vi.fn();
    render(<Command items={ITEMS} onSelect={onSelect} />);
    field().focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(activeName()).toContain('Open');
    await userEvent.keyboard('{ArrowDown}');
    expect(activeName()).toContain('Change theme'); // Print is disabled
    await userEvent.keyboard('{ArrowDown}');
    expect(activeName()).toBe('Settings'); // looped
    await userEvent.keyboard('{ArrowUp}{Enter}');
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'theme' }));
  });

  test('loop={false} stops at the ends', async () => {
    render(<Command items={ITEMS} loop={false} />);
    field().focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(activeName()).toBe('Settings');
  });

  test('clicking runs an item; disabled items do nothing', async () => {
    const onSelect = vi.fn();
    render(<Command items={ITEMS} onSelect={onSelect} />);
    field().focus();
    await userEvent.click(screen.getByRole('option', { name: /Print/ }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('option', { name: /Print/ })).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByRole('option', { name: /Open/ }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'open' }));
    expect(field()).toHaveFocus();
  });

  test('Escape clears the search first and only then reaches the page', async () => {
    const onKey = vi.fn();
    document.addEventListener('keydown', onKey);
    render(<Command items={ITEMS} />);
    await userEvent.type(field(), 'set');
    await userEvent.keyboard('{Escape}');
    expect(field()).toHaveValue('');
    expect(onKey.mock.calls.some(([e]) => e.key === 'Escape')).toBe(false);
    await userEvent.keyboard('{Escape}');
    expect(onKey.mock.calls.some(([e]) => e.key === 'Escape')).toBe(true);
    document.removeEventListener('keydown', onKey);
  });

  test('hiding the shortcut from AT keeps option names clean', () => {
    render(<Command items={ITEMS} />);
    expect(screen.getByRole('option', { name: 'New file' })).toBeInTheDocument();
  });

  test('controlled query and custom filter', async () => {
    const onQueryChange = vi.fn();
    render(<Command items={ITEMS} query="x" onQueryChange={onQueryChange} filter={() => true} />);
    expect(field()).toHaveValue('x');
    expect(names()).toHaveLength(5);
    await userEvent.type(field(), 'y');
    expect(onQueryChange).toHaveBeenLastCalledWith('xy');
    expect(field()).toHaveValue('x');
  });
});
