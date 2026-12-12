import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MarketplaceFilter,
  countMarketplaceFilters,
  emptyMarketplaceFilters,
  type MarketplaceFilterState,
} from '@/features/marketplace/MarketplaceFilter';

/**
 * The location control used to be a `<select>` of exact strings — a chooser, not a search. You could
 * not type "dhaka" and see Dhaka listings, which is exactly what people expect from a location
 * filter on a marketplace.
 *
 * These tests pin it as real search:
 *  - typing filters as you type (the API and demo both match on "contains", case-insensitively);
 *  - known locations come back as suggestions, and picking one fills the field;
 *  - free text that matches no saved location is still searched, rather than silently ignored;
 *  - clearing resets the filter and the result count.
 */
const LOCATIONS = ['Banani, Dhaka', 'Chattogram', 'Dhaka, Bangladesh', 'Sylhet'];

function setup(initial: Partial<MarketplaceFilterState> = {}) {
  const onChange = vi.fn();
  const filters: MarketplaceFilterState = { ...emptyMarketplaceFilters, ...initial };
  const view = render(
    <MarketplaceFilter
      filters={filters}
      onChange={onChange}
      locations={LOCATIONS}
      resultCount={7}
      total={42}
    />,
  );
  return { onChange, filters, view };
}

describe('marketplace location search', () => {
  it('is a text field, not a fixed dropdown', () => {
    setup();
    const field = screen.getByLabelText('Search by location');
    expect(field.tagName).toBe('INPUT');
    expect(field).toHaveAttribute('role', 'combobox');
    // The suggestion list only exists once the field is focused — nothing is pre-opened.
    expect(screen.queryByRole('listbox', { name: 'Known locations' })).not.toBeInTheDocument();
  });

  it('narrows the suggestions while typing', async () => {
    const user = userEvent.setup();
    setup();

    const field = screen.getByLabelText('Search by location');
    await user.type(field, 'dhaka');

    // Scope to the suggestion list: the sort control's <option>s are also `role="option"`.
    const options = within(screen.getByRole('listbox', { name: 'Known locations' }))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toContain('Dhaka, Bangladesh');
    expect(options).toContain('Banani, Dhaka');
    expect(options).not.toContain('Sylhet');
  });

  it('filters on every keystroke, so a partial word is enough', async () => {
    const user = userEvent.setup();
    const { onChange } = setup();

    await user.type(screen.getByLabelText('Search by location'), 'cha');

    // "cha" is enough to match Chattogram — the value is sent as typed, not only on selection.
    expect(onChange).toHaveBeenLastCalledWith({ ...emptyMarketplaceFilters, location: 'cha' });
  });

  it('fills the field when a suggestion is chosen', async () => {
    const user = userEvent.setup();
    const { onChange } = setup();

    const field = screen.getByLabelText('Search by location');
    await user.type(field, 'syl');
    await user.click(
      within(screen.getByRole('listbox', { name: 'Known locations' })).getByRole('option', {
        name: 'Sylhet',
      }),
    );

    expect(onChange).toHaveBeenLastCalledWith({ ...emptyMarketplaceFilters, location: 'Sylhet' });
    expect(field).toHaveValue('Sylhet');
  });

  it('keeps searching free text that matches no saved location', async () => {
    const user = userEvent.setup();
    const { onChange } = setup();

    await user.type(screen.getByLabelText('Search by location'), 'Uttara Sector 7');

    expect(onChange).toHaveBeenLastCalledWith({
      ...emptyMarketplaceFilters,
      location: 'Uttara Sector 7',
    });
    expect(screen.getByText(/will still be searched/i)).toBeInTheDocument();
  });

  it('shows the active location as a removable chip', async () => {
    const user = userEvent.setup();
    const { onChange } = setup({ location: 'Dhaka, Bangladesh' });

    await user.click(screen.getByRole('button', { name: /Dhaka, Bangladesh/ }));

    expect(onChange).toHaveBeenLastCalledWith({ ...emptyMarketplaceFilters, location: '' });
  });

  it('clears the filter from the field itself', async () => {
    const user = userEvent.setup();
    const { onChange } = setup({ location: 'Chattogram' });

    await user.click(screen.getByRole('button', { name: 'Clear location' }));

    expect(onChange).toHaveBeenLastCalledWith({ ...emptyMarketplaceFilters, location: '' });
  });

  it('counts an active location as one filter', () => {
    expect(countMarketplaceFilters({ ...emptyMarketplaceFilters, location: 'Sylhet' })).toBe(1);
    expect(countMarketplaceFilters(emptyMarketplaceFilters)).toBe(0);
  });
});
