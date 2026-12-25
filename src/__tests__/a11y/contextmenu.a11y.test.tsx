import React from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { ContextMenu } from '../../../playground/react/src/__generated__/ContextMenu/ContextMenu';

expect.extend(matchers);

const ITEMS = [
  { value: 'copy', label: 'Copy', shortcut: '⌘C' },
  { value: 'paste', label: 'Paste' },
  { type: 'separator' as const },
  { value: 'archive', label: 'Archive', disabled: true },
  { value: 'delete', label: 'Delete', destructive: true },
];

const setup = (props: Record<string, unknown> = {}) =>
  render(
    <ContextMenu items={ITEMS} {...props}>
      <button>target</button>
    </ContextMenu>,
  );

const openMenu = () => fireEvent.contextMenu(screen.getByText('target'), { clientX: 40, clientY: 60 });
const active = () => document.activeElement as HTMLElement;

describe('ContextMenu a11y & interactions', () => {
  test('is closed until the context menu is requested, and takes over the native one', () => {
    setup();
    expect(screen.queryByRole('menu')).toBeNull();
    const notPrevented = fireEvent.contextMenu(screen.getByText('target'));
    expect(notPrevented).toBe(false);
    expect(screen.getByRole('menu', { name: 'Context menu' })).toBeInTheDocument();
  });

  test('passes axe when open', async () => {
    setup();
    openMenu();
    // Portaled overlays live outside the page's landmarks by design.
    expect(await axe(document.body, { rules: { region: { enabled: false } } })).toHaveNoViolations();
  });

  test('lists items with separators and moves focus to the first enabled item', () => {
    setup();
    openMenu();
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent?.replace('⌘C', ''))).toEqual(['Copy', 'Paste', 'Archive', 'Delete']);
    expect(screen.getAllByRole('separator')).toHaveLength(1);
    expect(active()).toHaveAccessibleName('Copy');
    expect(screen.getByRole('menuitem', { name: 'Archive' })).toHaveAttribute('aria-disabled', 'true');
  });

  test('uses a roving tabindex', () => {
    setup();
    openMenu();
    const stops = screen.getAllByRole('menuitem').filter((i) => i.getAttribute('tabindex') === '0');
    expect(stops).toHaveLength(1);
  });

  test('arrow keys move focus, skip disabled items and loop', async () => {
    setup();
    openMenu();
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toHaveAccessibleName('Paste');
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toHaveAccessibleName('Delete');
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toHaveAccessibleName('Copy');
    await userEvent.keyboard('{ArrowUp}');
    expect(active()).toHaveAccessibleName('Delete');
  });

  test('Home and End jump to the ends', async () => {
    setup();
    openMenu();
    await userEvent.keyboard('{End}');
    expect(active()).toHaveAccessibleName('Delete');
    await userEvent.keyboard('{Home}');
    expect(active()).toHaveAccessibleName('Copy');
  });

  test('type-ahead moves to the matching item', async () => {
    setup();
    openMenu();
    await userEvent.keyboard('d');
    expect(active()).toHaveAccessibleName('Delete');
    await userEvent.keyboard('{Escape}');
  });

  test('Enter selects, closes and returns focus to the opener', async () => {
    const onSelect = vi.fn();
    setup({ onSelect });
    screen.getByText('target').focus();
    openMenu();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'paste' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByText('target')).toHaveFocus();
  });

  test('Space selects too; clicking selects; disabled items do nothing', async () => {
    const onSelect = vi.fn();
    setup({ onSelect });
    openMenu();
    await userEvent.keyboard(' ');
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ value: 'copy' }));
    openMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Archive' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ value: 'delete' }));
  });

  test('Escape and Tab close and restore focus; an outside press closes', async () => {
    setup();
    screen.getByText('target').focus();
    openMenu();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByText('target')).toHaveFocus();
    openMenu();
    await userEvent.keyboard('{Tab}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByText('target')).toHaveFocus();
    openMenu();
    await userEvent.click(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  test('a second right-click moves the menu instead of stacking another', () => {
    setup();
    openMenu();
    openMenu();
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  });

  test('right-clicking the open menu does not reopen it', () => {
    setup();
    openMenu();
    const notPrevented = fireEvent.contextMenu(screen.getByRole('menuitem', { name: 'Paste' }));
    expect(notPrevented).toBe(false);
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  });

  test('renders into the shared portal root, not inside the area', () => {
    const { container } = setup();
    openMenu();
    expect(within(container).queryByRole('menu')).toBeNull();
    expect(screen.getByRole('menu').closest('#crucible-portal-root')).not.toBeNull();
  });

  test('disabled leaves the native menu alone; reports open state', () => {
    const onOpenChange = vi.fn();
    const { rerender } = setup({ disabled: true });
    expect(fireEvent.contextMenu(screen.getByText('target'))).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(
      <ContextMenu items={ITEMS} onOpenChange={onOpenChange}>
        <button>target</button>
      </ContextMenu>,
    );
    openMenu();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });
});
