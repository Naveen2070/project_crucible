import React from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { HoverCard } from '../../../playground/react/src/__generated__/HoverCard/HoverCard';

expect.extend(matchers);

const card = (props: Record<string, unknown> = {}) => (
  <HoverCard content={<span>Ada's profile <a href="#p">View</a></span>} openDelay={20} closeDelay={40} {...props}>
    <a href="#ada">@ada</a>
  </HoverCard>
);
const trigger = () => screen.getByRole('link', { name: '@ada' });
const hover = () => fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' });
const unhover = () => fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' });

describe('HoverCard a11y & interactions', () => {
  test('is closed by default and passes axe closed and open', async () => {
    const { container } = render(card());
    expect(screen.queryByText(/Ada's profile/)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    hover();
    await screen.findByText(/Ada's profile/);
    expect(await axe(container)).toHaveNoViolations();
  });

  test('opens after the delay, not instantly', async () => {
    render(card({ openDelay: 80 }));
    hover();
    expect(screen.queryByText(/Ada's profile/)).toBeNull();
    await screen.findByText(/Ada's profile/);
  });

  test('keyboard focus opens it immediately and blur closes it', async () => {
    render(card({ openDelay: 5000 }));
    await userEvent.tab();
    expect(trigger()).toHaveFocus();
    expect(screen.getByText(/Ada's profile/)).toBeInTheDocument();
    await userEvent.tab(); // moves into the card's link, which stays open
    expect(screen.getByRole('link', { name: 'View' })).toHaveFocus();
    expect(screen.getByText(/Ada's profile/)).toBeInTheDocument();
    await userEvent.tab();
    await waitFor(() => expect(screen.queryByText(/Ada's profile/)).toBeNull());
  });

  test('the trigger is described by the card only while it is open', async () => {
    render(card());
    expect(trigger()).not.toHaveAttribute('aria-describedby');
    await userEvent.tab();
    const body = screen.getByText(/Ada's profile/).closest('[data-side]') as HTMLElement;
    expect(trigger()).toHaveAttribute('aria-describedby', body.id);
    unhover();
    await userEvent.tab();
    await userEvent.tab();
    await waitFor(() => expect(trigger()).not.toHaveAttribute('aria-describedby'));
  });

  test('the pointer can move from the trigger into the card without it closing', async () => {
    render(card({ closeDelay: 120 }));
    hover();
    const body = (await screen.findByText(/Ada's profile/)).closest('[data-side]') as HTMLElement;
    unhover();
    await new Promise((r) => setTimeout(r, 40));
    fireEvent.pointerEnter(body, { pointerType: 'mouse' });
    await new Promise((r) => setTimeout(r, 200));
    expect(screen.getByText(/Ada's profile/)).toBeInTheDocument();
  });

  test('closes after the pointer leaves for good', async () => {
    render(card());
    hover();
    await screen.findByText(/Ada's profile/);
    unhover();
    await waitFor(() => expect(screen.queryByText(/Ada's profile/)).toBeNull());
  });

  test('Escape dismisses it', async () => {
    render(card());
    await userEvent.tab();
    expect(screen.getByText(/Ada's profile/)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText(/Ada's profile/)).toBeNull();
  });

  test('touch pointers do not open it', async () => {
    render(card());
    fireEvent.pointerEnter(trigger(), { pointerType: 'touch' });
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByText(/Ada's profile/)).toBeNull();
  });

  test('disabled never opens', async () => {
    render(card({ disabled: true }));
    hover();
    await userEvent.tab();
    await new Promise((r) => setTimeout(r, 80));
    expect(screen.queryByText(/Ada's profile/)).toBeNull();
  });

  test('reports open changes and applies side and align', async () => {
    const onOpenChange = vi.fn();
    render(card({ onOpenChange, side: 'right', align: 'start' }));
    hover();
    const body = (await screen.findByText(/Ada's profile/)).closest('[data-align]') as HTMLElement;
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(body).toHaveAttribute('data-align', 'start');
    expect(body.getAttribute('data-side')).toMatch(/right|left/);
  });

  test('a non-focusable trigger still becomes keyboard-reachable', async () => {
    render(
      <HoverCard content="More info" openDelay={10}>
        plain text
      </HoverCard>,
    );
    await userEvent.tab();
    expect(await screen.findByText('More info')).toBeInTheDocument();
  });
});
