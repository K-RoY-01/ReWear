import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Field, Input } from '@/components/forms/Field';

/**
 * A field error that is only announced once is half an error. When the user tabs back to the
 * control they need to hear why it was rejected, which means the message has to be linked, not
 * merely present in the tree.
 */
describe('Field error association', () => {
  it('binds the label to the control', () => {
    render(
      <Field label="Item name" htmlFor="name">
        <Input id="name" />
      </Field>,
    );
    expect(screen.getByLabelText('Item name')).toHaveAttribute('id', 'name');
  });

  it('links the error message to the control it belongs to', () => {
    render(
      <Field label="Item name" htmlFor="name" error="Give the item a name">
        <Input id="name" />
      </Field>,
    );

    const input = screen.getByLabelText('Item name');
    expect(input).toHaveAttribute('aria-describedby', 'name-error');

    const message = document.getElementById('name-error');
    expect(message).toHaveTextContent('Give the item a name');
    expect(message).toHaveAttribute('role', 'alert');
  });

  it('does not link anything while the field is valid', () => {
    render(
      <Field label="Item name" htmlFor="name">
        <Input id="name" />
      </Field>,
    );
    expect(screen.getByLabelText('Item name')).not.toHaveAttribute('aria-describedby');
    expect(document.getElementById('name-error')).toBeNull();
  });

  it('keeps the caller props on the control it wraps', () => {
    render(
      <Field label="Item name" htmlFor="name" error="Required">
        <Input id="name" placeholder="e.g. White Oxford Shirt" />
      </Field>,
    );
    const input = screen.getByLabelText('Item name');
    expect(input).toHaveAttribute('placeholder', 'e.g. White Oxford Shirt');
  });
});
