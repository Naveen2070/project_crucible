import React, { useState } from 'react';
import { expect, test, describe, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { Pagination } from '../../../playground/react/src/__generated__/Pagination/Pagination';

expect.extend(matchers);

describe('Pagination a11y & interactions', () => {
  test('passes axe with zero violations', async () => {
    const { container } = render(<Pagination page={5} pageCount={20} onPageChange={() => {}} />);
    expect(await axe(container)).toHaveNoViolations();
  });

  test('is a labelled navigation landmark and marks the current page', () => {
    render(<Pagination page={5} pageCount={20} onPageChange={() => {}} />);
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeTruthy();
    const current = screen.getByRole('button', { name: 'Page 5' });
    expect(current.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('button', { name: 'Page 4' }).hasAttribute('aria-current')).toBe(false);
  });

  test('ellipses are hidden from assistive tech', () => {
    const { container } = render(<Pagination page={5} pageCount={20} onPageChange={() => {}} />);
    const ellipses = container.querySelectorAll('li[aria-hidden="true"]');
    expect(ellipses).toHaveLength(2);
  });

  test('previous/next are disabled at the edges', () => {
    const { rerender } = render(<Pagination page={1} pageCount={5} onPageChange={() => {}} />);
    expect(
      (screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect((screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
    rerender(<Pagination page={5} pageCount={5} onPageChange={() => {}} />);
    expect((screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  test('reports the chosen page, via mouse and keyboard', async () => {
    const onPageChange = vi.fn();
    function Harness() {
      const [page, setPage] = useState(3);
      return (
        <Pagination
          page={page}
          pageCount={10}
          onPageChange={(p: number) => {
            onPageChange(p);
            setPage(p);
          }}
        />
      );
    }
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenLastCalledWith(4);

    screen.getByRole('button', { name: 'Page 3' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onPageChange).toHaveBeenLastCalledWith(3);
  });

  test('does not fire for the current page or when disabled', async () => {
    const onPageChange = vi.fn();
    const { rerender } = render(<Pagination page={2} pageCount={5} onPageChange={onPageChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Page 2' }));
    expect(onPageChange).not.toHaveBeenCalled();
    rerender(<Pagination page={2} pageCount={5} onPageChange={onPageChange} disabled />);
    await userEvent.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(onPageChange).not.toHaveBeenCalled();
  });

  test('renders nothing for zero pages', () => {
    const { container } = render(<Pagination page={1} pageCount={0} onPageChange={() => {}} />);
    expect(container.firstChild).toBeNull();
  });
});
