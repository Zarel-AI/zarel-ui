// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Pure function: turns (page, pageSize, total) into the display boundaries
// shown by <TablePagination> ("Showing X–Y of Z" + Prev/Next disable rules).

export interface PageBounds {
    /** 1-indexed display position of the first row on this page. 0 when total is 0. */
    from: number;
    /** 1-indexed display position of the last row on this page. 0 when total is 0. */
    to: number;
    hasPrev: boolean;
    hasNext: boolean;
    /** Last achievable page number (>= 1). 1 when total is 0. */
    lastPage: number;
}

export function derivePageBounds(input: {
    page: number;
    pageSize: number;
    total: number;
}): PageBounds {
    const { pageSize, total } = input;
    if (total <= 0 || pageSize <= 0) {
        return { from: 0, to: 0, hasPrev: false, hasNext: false, lastPage: 1 };
    }
    const lastPage = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.max(1, Math.min(input.page, lastPage));
    const from = (page - 1) * pageSize + 1;
    const to = Math.min(page * pageSize, total);
    return {
        from,
        to,
        hasPrev: page > 1,
        hasNext: page < lastPage,
        lastPage,
    };
}
