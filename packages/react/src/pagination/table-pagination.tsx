// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Internal Prev/Next + "Showing X–Y of Z" component used by <EntityTable>'s
// default layout. NOT exported. Promotion to a shared primitive deferred
// until a second consumer demands it.

import { usePrimitives } from '../provider/index.js';
import { useI18n } from '../i18n/use-i18n.js';
import { derivePageBounds } from './derive-page-bounds.js';

export interface TablePaginationProps {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (next: number) => void;
}

export function TablePagination({ page, pageSize, total, onPageChange }: TablePaginationProps): React.JSX.Element {
    const { Button } = usePrimitives();
    const { t } = useI18n();
    const bounds = derivePageBounds({ page, pageSize, total });
    return (
        <div className="flex items-center justify-between px-3 py-2 border-t border-border text-sm">
            <span className="text-muted-foreground">
                {total === 0
                    ? t('list.pagination.noRecords')
                    : t('list.pagination.showingRange', { from: bounds.from, to: bounds.to, total })}
            </span>
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!bounds.hasPrev}
                    onClick={() => onPageChange(Math.max(1, page - 1))}
                >
                    {t('list.pagination.prev')}
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!bounds.hasNext}
                    onClick={() => onPageChange(page + 1)}
                >
                    {t('list.pagination.next')}
                </Button>
            </div>
        </div>
    );
}
