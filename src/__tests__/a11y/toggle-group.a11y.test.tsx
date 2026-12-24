import React, { useState } from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { ToggleGroup } from '../../../playground/react/src/__generated__/ToggleGroup/ToggleGroup';

expect.extend(matchers);

const options = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B', disabled: true },
  { value: 'c', label: 'C' },
];

describe('ToggleGroup a11y & interactions', () => {
  test('passes axe with zero violations', async () => {
    const { container } = render(
      <ToggleGroup aria-label="Align" options={options} value="a" onValueChange={() => {}} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  test('is a labelled group of toggle buttons with aria-pressed', () => {
    render(<ToggleGroup aria-label="Align" options={options} value="a" onValueChange={() => {}} />);
    expect(screen.getByRole('group', { name: 'Align' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'A' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'C' }).getAttribute('aria-pressed')).toBe('false');
    expect((screen.getByRole('button', { name: 'B' }) as HTMLButtonElement).disabled).toBe(true);
  });

  test('single: selects and deselects', async () => {
    const onValueChange = vi.fn();
    function Harness() {
      const [value, setValue] = useState('a');
      return (
        <ToggleGroup
          aria-label="Align"
          options={options}
          value={value}
          onValueChange={(v: string) => {
            onValueChange(v);
            setValue(v);
          }}
        />
      );
    }
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'C' }));
    expect(onValueChange).toHaveBeenLastCalledWith('c');
    await userEvent.click(screen.getByRole('button', { name: 'C' }));
    expect(onValueChange).toHaveBeenLastCalledWith('');
  });

  test('multiple: toggles values independently', async () => {
    const onValueChange = vi.fn();
    function Harness() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <ToggleGroup
          aria-label="Format"
          type="multiple"
          options={options}
          value={value}
          onValueChange={(v: string[]) => {
            onValueChange(v);
            setValue(v);
          }}
        />
      );
    }
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'A' }));
    await userEvent.click(screen.getByRole('button', { name: 'C' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['a', 'c']);
    await userEvent.click(screen.getByRole('button', { name: 'A' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['c']);
  });

  test('arrow keys move focus between enabled items, skipping disabled', async () => {
    render(<ToggleGroup aria-label="Align" options={options} value="" onValueChange={() => {}} />);
    screen.getByRole('button', { name: 'A' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'C' }));
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'A' }));
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'C' }));
  });

  test('group disabled disables every item', () => {
    render(
      <ToggleGroup
        aria-label="Align"
        disabled
        options={options}
        value=""
        onValueChange={() => {}}
      />,
    );
    for (const b of screen.getAllByRole('button'))
      expect((b as HTMLButtonElement).disabled).toBe(true);
  });
});
