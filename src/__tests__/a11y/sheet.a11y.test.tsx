import React, { useState } from 'react';
import { expect, test, describe } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import * as matchers from 'vitest-axe/matchers';
// @ts-ignore
import { Sheet } from '../../../playground/react/src/__generated__/Sheet/Sheet';

expect.extend(matchers);

function Harness({ side, description }: { side?: string; description?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Sheet
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Settings"
        description={description}
        side={side}
        footer={<button>Save</button>}
      >
        <button>Inside</button>
      </Sheet>
    </>
  );
}

describe('Sheet a11y & interactions', () => {
  test('renders nothing while closed', () => {
    render(<Sheet isOpen={false} onClose={() => {}} title="x" />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('passes axe with zero violations (every side)', async () => {
    for (const side of ['right', 'left', 'top', 'bottom']) {
      const { baseElement, unmount } = render(
        <Sheet isOpen onClose={() => {}} title="Settings" side={side}>
          Body
        </Sheet>,
      );
      expect(await axe(baseElement)).toHaveNoViolations();
      unmount();
    }
  });

  test('is a modal dialog labelled by its title, portalled to the shared root', () => {
    render(
      <Sheet isOpen onClose={() => {}} title="Settings" description="About">
        Body
      </Sheet>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById('crucible-portal-root')?.contains(dialog)).toBe(true);
  });

  test('omits aria-describedby without a description', () => {
    render(
      <Sheet isOpen onClose={() => {}} title="Settings">
        Body
      </Sheet>,
    );
    expect(screen.getByRole('dialog').hasAttribute('aria-describedby')).toBe(false);
  });

  test('moves focus in, closes on Escape and restores focus and scroll', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open' });
    opener.focus();
    await userEvent.click(opener);

    const dialog = await screen.findByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(document.body.style.overflow).toBe('');
  });

  test('close button and backdrop both close it', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(dialog.parentElement as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('clicking inside the panel does not close it', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Inside' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
