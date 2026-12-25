import React, { useState } from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { Stepper } from '../../../playground/react/src/__generated__/Stepper/Stepper';

expect.extend(matchers);

const STEPS = [
  { value: 'a', label: 'Account', description: 'Login' },
  { value: 'b', label: 'Profile' },
  { value: 'c', label: 'Plan', disabled: true },
  { value: 'd', label: 'Done' },
];

describe('Stepper a11y & interactions', () => {
  test('passes axe in every orientation and mode', async () => {
    const { container } = render(
      <>
        <Stepper steps={STEPS} current={1} label="Sign up" />
        <Stepper steps={STEPS} current={1} orientation="vertical" interactive label="Sign up vertical" />
        <Stepper steps={STEPS} current={3} interactive freeNavigation label="Sign up free" />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  test('is a labelled ordered list with one item per step', () => {
    render(<Stepper steps={STEPS} current={1} label="Sign up" />);
    const list = screen.getByRole('list', { name: 'Sign up' });
    expect(list.tagName).toBe('OL');
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
  });

  test('marks only the current step with aria-current="step"', () => {
    const { container } = render(<Stepper steps={STEPS} current={1} />);
    const marked = container.querySelectorAll('[aria-current="step"]');
    expect(marked).toHaveLength(1);
    expect(marked[0]).toHaveTextContent('Profile');
  });

  test('announces completed steps', () => {
    render(<Stepper steps={STEPS} current={2} completedLabel="done" />);
    expect(screen.getAllByText(/, done/)).toHaveLength(2);
  });

  test('exposes status on each step and hides the number from AT', () => {
    const { container } = render(<Stepper steps={STEPS} current={1} />);
    expect([...container.querySelectorAll('li')].map((li) => li.getAttribute('data-status'))).toEqual(['complete', 'current', 'upcoming', 'upcoming']);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  test('is read-only text by default (no buttons)', () => {
    render(<Stepper steps={STEPS} current={1} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  test('interactive: only completed steps are buttons, and clicking one goes back', async () => {
    const onCurrentChange = vi.fn();
    render(<Stepper steps={STEPS} defaultCurrent={1} interactive onCurrentChange={onCurrentChange} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['AccountLogin, completed', '3Plan']);
    await userEvent.click(screen.getByRole('button', { name: /Account/ }));
    expect(onCurrentChange).toHaveBeenCalledWith(0);
  });

  test('interactive: the current step is not a button; an explicitly disabled step is a disabled one', () => {
    render(<Stepper steps={STEPS} current={1} interactive />);
    expect(screen.queryByRole('button', { name: /Profile/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Plan/ })).toBeDisabled();
  });

  test('free navigation lets you jump ahead but never into a disabled step', async () => {
    const onCurrentChange = vi.fn();
    render(<Stepper steps={STEPS} current={0} interactive freeNavigation onCurrentChange={onCurrentChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Profile/ }));
    expect(onCurrentChange).toHaveBeenCalledWith(1);
    expect(screen.getByRole('button', { name: /Plan/ })).toBeDisabled();
  });

  test('controlled: stays put until the parent updates it', async () => {
    function Harness() {
      const [c, setC] = useState(2);
      return <Stepper steps={STEPS.map((s) => ({ ...s, disabled: false }))} current={c} interactive onCurrentChange={setC} />;
    }
    const { container } = render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /Account/ }));
    expect(container.querySelector('[aria-current="step"]')).toHaveTextContent('Account');
  });

  test('clamps an out-of-range current step', () => {
    const { container } = render(<Stepper steps={STEPS} current={99} />);
    expect(container.querySelector('[aria-current="step"]')).toHaveTextContent('Done');
  });

  test('keyboard: buttons are reachable with Tab and activate with Enter', async () => {
    const onCurrentChange = vi.fn();
    render(<Stepper steps={STEPS} current={1} interactive onCurrentChange={onCurrentChange} />);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: /Account/ })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onCurrentChange).toHaveBeenCalledWith(0);
  });
});
