// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TablePagination } from '../../pagination/table-pagination.js';

describe('<TablePagination> (US1 / FR-F03)', () => {
    it('renders "Showing 1–20 of 47" math correctly', () => {
        render(<TablePagination page={1} pageSize={20} total={47} onPageChange={vi.fn()} />);
        expect(screen.getByText(/Showing 1.20 of 47/)).toBeInTheDocument();
    });

    it('disables Prev on the first page', () => {
        render(<TablePagination page={1} pageSize={20} total={47} onPageChange={vi.fn()} />);
        const prev = screen.getByRole('button', { name: /prev/i });
        expect(prev).toBeDisabled();
    });

    it('disables Next on the last page', () => {
        render(<TablePagination page={3} pageSize={20} total={47} onPageChange={vi.fn()} />);
        const next = screen.getByRole('button', { name: /next/i });
        expect(next).toBeDisabled();
    });

    it('shows "No records" when total=0', () => {
        render(<TablePagination page={1} pageSize={20} total={0} onPageChange={vi.fn()} />);
        expect(screen.getByText(/No records/)).toBeInTheDocument();
    });

    it('fires onPageChange with next page when Next is clicked', async () => {
        const onPageChange = vi.fn();
        render(<TablePagination page={1} pageSize={20} total={47} onPageChange={onPageChange} />);
        await userEvent.setup().click(screen.getByRole('button', { name: /next/i }));
        expect(onPageChange).toHaveBeenCalledWith(2);
    });

    it('fires onPageChange with previous page when Prev is clicked', async () => {
        const onPageChange = vi.fn();
        render(<TablePagination page={2} pageSize={20} total={47} onPageChange={onPageChange} />);
        await userEvent.setup().click(screen.getByRole('button', { name: /prev/i }));
        expect(onPageChange).toHaveBeenCalledWith(1);
    });
});
