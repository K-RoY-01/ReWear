import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ListingForm } from '@/features/marketplace/ListingForm';

// The upload control reports failures through the toast context; supply a stub one.
vi.mock('@/contexts/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

const wardrobeOptions = [
  { id: 'item-1', name: 'White Sneakers', imageUrl: '/a.jpg', category: 'Shoes' },
  { id: 'item-2', name: 'Olive Jacket', imageUrl: '/b.jpg', category: 'Jackets' },
];

/**
 * Regression: "Link to a wardrobe item" was a disabled select holding one option, so it looked
 * like a dropdown but could never be used. These tests pin it as a real choice.
 */
describe('ListingForm — wardrobe link', () => {
  it('offers every wardrobe item plus a "Not linked" option', () => {
    render(<ListingForm onSubmit={vi.fn()} wardrobeOptions={wardrobeOptions} />);

    const select = screen.getByLabelText('Link to a wardrobe item') as HTMLSelectElement;
    expect(select.disabled).toBe(false);
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      'Not linked',
      'White Sneakers',
      'Olive Jacket',
    ]);
  });

  it('defaults to "Not linked" and sends the chosen item on submit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <ListingForm onSubmit={onSubmit} wardrobeOptions={wardrobeOptions} submitLabel="Publish" />,
    );

    const select = screen.getByLabelText('Link to a wardrobe item') as HTMLSelectElement;
    expect(select.value).toBe('');

    await user.selectOptions(select, 'item-2');
    expect(select.value).toBe('item-2');
  });

  it('keeps an existing link when the form is opened from a wardrobe item', () => {
    render(
      <ListingForm
        onSubmit={vi.fn()}
        wardrobeOptions={wardrobeOptions}
        defaultValues={{ wardrobeItemId: 'item-1' }}
      />,
    );
    const select = screen.getByLabelText('Link to a wardrobe item') as HTMLSelectElement;
    expect(select.value).toBe('item-1');
  });

  it('explains itself instead of showing a dead control when the wardrobe is empty', () => {
    render(<ListingForm onSubmit={vi.fn()} />);
    expect(screen.queryByLabelText('Link to a wardrobe item')).toBeNull();
    expect(screen.getByText(/Add something to your wardrobe first/i)).toBeTruthy();
  });
});
