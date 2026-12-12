import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from '@/components/common/Modal';

/**
 * Every dialog caller passes `onClose={() => setOpen(false)}` — a brand-new function on each render.
 * The focus effect used to depend on it, so typing one character re-ran the effect: the dialog
 * re-focused its first focusable element (the close button) and the caret left the field. The user
 * had to click back into the box for every single letter.
 *
 * These tests pin the contract the dialogs rely on:
 *  - opening moves the caret into the first field, not onto a button;
 *  - typing never moves it again, no matter how often the parent re-renders;
 *  - Escape still closes (the handler follows the latest onClose through a ref);
 *  - focus returns to whatever was focused before the dialog opened.
 */
function EditDialog({ onSubmit }: { onSubmit?: () => void }) {
  const [open, setOpen] = useState(true);
  const [name, setName] = useState('');

  return (
    <div>
      <button type="button">Open</button>
      <Modal
        open={open}
        // Deliberately inline, exactly like the real callers.
        onClose={() => setOpen(false)}
        title="Edit item"
        footer={<button type="button" onClick={onSubmit}>Save changes</button>}
      >
        <label htmlFor="edit-name">Item name</label>
        <input id="edit-name" value={name} onChange={(event) => setName(event.target.value)} />
        <label htmlFor="edit-notes">Notes</label>
        <textarea id="edit-notes" />
      </Modal>
    </div>
  );
}

describe('dialog focus', () => {
  it('puts the caret in the first field when it opens', async () => {
    render(<EditDialog />);

    await waitFor(() => expect(screen.getByLabelText('Item name')).toHaveFocus());
  });

  it('keeps the caret in the field while the whole phrase is typed', async () => {
    const user = userEvent.setup();
    render(<EditDialog />);

    const name = screen.getByLabelText('Item name') as HTMLInputElement;
    await waitFor(() => expect(name).toHaveFocus());

    await user.keyboard('Embroidered jacket');

    expect(name).toHaveValue('Embroidered jacket');
    // The bug: after the first character this was the close button, so every letter needed a click.
    expect(name).toHaveFocus();
  });

  it('keeps the caret when the parent re-renders with a new onClose on every keystroke', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const { rerender } = render(<EditDialog onSubmit={onSubmit} />);

    const name = screen.getByLabelText('Item name');
    await waitFor(() => expect(name).toHaveFocus());

    // Force a new onClose identity without going through the input, then type again.
    rerender(<EditDialog onSubmit={() => onSubmit()} />);
    await user.keyboard('Linen');
    expect(name).toHaveFocus();

    await user.tab();
    expect(screen.getByLabelText('Notes')).toHaveFocus();

    await user.keyboard('Loose fit');
    expect(screen.getByLabelText('Notes')).toHaveFocus();
    expect(screen.getByLabelText('Notes')).toHaveValue('Loose fit');
  });

  it('still closes on Escape and gives focus back to what had it before', async () => {
    const user = userEvent.setup();

    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Edit
          </button>
          <Modal open={open} onClose={() => setOpen(false)} title="Edit item">
            <label htmlFor="name">Item name</label>
            <input id="name" />
          </Modal>
        </div>
      );
    }

    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Edit' });
    await user.click(opener);
    await waitFor(() => expect(screen.getByLabelText('Item name')).toHaveFocus());

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByLabelText('Item name')).not.toBeInTheDocument());
    expect(opener).toHaveFocus();
  });
});
