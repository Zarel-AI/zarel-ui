// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SortIndicator } from '../../sort/sort-indicator.js';

describe('<SortIndicator>', () => {
    it('renders nothing when dir is null', () => {
        const { container } = render(<SortIndicator dir={null} priorityIndex={0} totalSorts={0} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders ↑ for asc / ↓ for desc; no priority badge when totalSorts=1', () => {
        const { rerender, container } = render(<SortIndicator dir="asc" priorityIndex={0} totalSorts={1} />);
        expect(screen.getByTestId('sort-indicator')).toBeInTheDocument();
        expect(container.textContent).toContain('↑');
        expect(screen.queryByTestId('sort-priority-badge')).toBeNull();

        rerender(<SortIndicator dir="desc" priorityIndex={0} totalSorts={1} />);
        expect(container.textContent).toContain('↓');
    });

    it('renders priority badge when totalSorts >= 2', () => {
        render(<SortIndicator dir="asc" priorityIndex={1} totalSorts={3} />);
        const badge = screen.getByTestId('sort-priority-badge');
        expect(badge.textContent).toBe('2');
    });
});
