// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Top-of-table chip toolbar. Coordinates active chip pills + the popover
// that opens for "+ Add filter" or chip-body click.

import { useMemo, useState } from 'react';
import type { FieldToolDefinition, FilterExpr, FilterValue } from '@zarel-ai/sdk';
import { usePrimitives } from '../provider';
import { canonicaliseFilterValue } from './filter-expr';
import { FilterChip } from './filter-chip';
import { FilterPopover, type PendingFilter } from './filter-popover';

export interface FilterToolbarProps {
    fields: ReadonlyArray<FieldToolDefinition>;
    filters: Record<string, FilterValue>;
    onFiltersChange: (next: Record<string, FilterValue>) => void;
}

export function FilterToolbar({ fields, filters, onFiltersChange }: FilterToolbarProps): React.JSX.Element {
    const { Button } = usePrimitives();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<PendingFilter | null>(null);

    const fieldByName = useMemo(() => {
        const map = new Map<string, FieldToolDefinition>();
        for (const f of fields) map.set(f.name, f);
        return map;
    }, [fields]);
    // A `personal` field is never offered as a filter, nor one the database cannot compute for every
    // row (`not_queryable`): the server refuses either.
    const filterable = useMemo(() => fields.filter((f) => f.personal !== true && f.not_queryable === undefined), [fields]);

    // Display chips in add-time (insertion) order — Object.entries preserves
    // it for string keys (Research R6).
    const chips: { field: FieldToolDefinition; expr: FilterExpr }[] = [];
    for (const [name, value] of Object.entries(filters)) {
        const def = fieldByName.get(name);
        if (!def) continue;
        const exprs = canonicaliseFilterValue(value);
        for (const expr of exprs) {
            chips.push({ field: def, expr });
        }
    }

    const onSubmit = (pending: PendingFilter): void => {
        const next = { ...filters };
        const expr: FilterExpr = { op: pending.op };
        if (pending.value !== undefined) expr.value = pending.value;
        next[pending.field] = expr;
        onFiltersChange(next);
        setOpen(false);
        setEditing(null);
    };

    const onRemove = (fieldName: string): void => {
        const next = { ...filters };
        delete next[fieldName];
        onFiltersChange(next);
    };

    const onEditChip = (fieldName: string, expr: FilterExpr): void => {
        setEditing({ field: fieldName, op: expr.op, value: expr.value });
        setOpen(true);
    };

    return (
        <div className="relative flex flex-wrap items-center gap-2 p-2 border-b border-border" data-testid="filter-toolbar">
            {chips.map(({ field, expr }) => (
                <FilterChip
                    key={`${field.name}-${expr.op}`}
                    field={field}
                    expr={expr}
                    onEdit={() => onEditChip(field.name, expr)}
                    onRemove={() => onRemove(field.name)}
                />
            ))}
            <Button
                variant="outline"
                size="sm"
                onClick={() => { setEditing(null); setOpen(true); }}
                data-testid="filter-add-button"
            >
                + Add filter
            </Button>
            {open && (
                <FilterPopover
                    open={open}
                    onOpenChange={setOpen}
                    fields={filterable}
                    initial={editing}
                    onSubmit={onSubmit}
                />
            )}
        </div>
    );
}
