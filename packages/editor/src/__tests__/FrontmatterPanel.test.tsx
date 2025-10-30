import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FrontmatterPanel } from '../FrontmatterPanel';

const baseFrontmatter = {
  title: 'Sample',
  pinned: true
} as const;

describe('FrontmatterPanel', () => {
  it('emits updates when values change', () => {
    const handleChange = vi.fn();
    render(<FrontmatterPanel frontmatter={baseFrontmatter} onChange={handleChange} />);

    const titleInput = screen.getByDisplayValue('Sample');
    fireEvent.change(titleInput, { target: { value: 'Updated' } });

    expect(handleChange).toHaveBeenCalledWith({ title: 'Updated', pinned: true });
  });

  it('allows adding a new property', () => {
    const handleChange = vi.fn();
    render(<FrontmatterPanel frontmatter={baseFrontmatter} onChange={handleChange} />);

    fireEvent.change(screen.getByPlaceholderText('Name'), { target: { value: 'alias' } });
    const valueInputs = screen.getAllByPlaceholderText('Value');
    fireEvent.change(valueInputs[valueInputs.length - 1], { target: { value: 'Starter' } });

    const addButton = screen.getByRole('button', { name: /add/i });
    fireEvent.click(addButton);

    expect(handleChange).toHaveBeenCalledWith({ title: 'Sample', pinned: true, alias: 'Starter' });
  });
});
