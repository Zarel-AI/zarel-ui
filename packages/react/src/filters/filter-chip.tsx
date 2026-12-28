// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Removable chip pill for an active filter. Clicking the body re-opens the
// popover (handled by parent); clicking × removes the filter outright.

import type { FieldToolDefinition, FilterExpr } from '@zarel-ai/sdk';
import { usePrimitives } from '../provider/index.js';
import { stringFromInput } from '../validation/coercers.js';
import { operatorLabel, operatorTakesValue } from './operator-menu.js';

export interface FilterChipProps {
    field: FieldToolDefinition;
    expr: FilterExpr;
    onEdit: () => void;
    onRemove: () => void;
}

function valueLabel(expr: FilterExpr): string {
    if (!operatorTakesValue(expr.op)) return '';
    if (Array.isArray(expr.value)) return expr.value.map(String).join(', ');
    if (expr.value === null || expr.value === undefined) return '';
    return stringFromInput(expr.value);
}

export function FilterChip({ field, expr, onEdit, onRemove }: FilterChipProps): React.JSX.Element {
    const { Badge, Button } = usePrimitives();
    const label = field.label ?? field.name;
    const op = operatorLabel(expr.op);
    const val = valueLabel(expr);
    return (
        <Badge
            variant="secondary"
            className="flex items-center gap-1 px-2 py-1"
            data-testid={`filter-chip-${field.name}`}
        >
            <button
                type="button"
                className="text-sm bg-transparent"
                onClick={onEdit}
                data-testid={`filter-chip-body-${field.name}`}
            >
                {label} {op}{val ? ` ${val}` : ''}
            </button>
            <Button
                variant="ghost"
                size="sm"
                className="h-4 w-4 p-0 ml-1"
                aria-label={`Remove filter on ${label}`}
                onClick={onRemove}
                data-testid={`filter-chip-remove-${field.name}`}
            >
                ×
            </Button>
        </Badge>
    );
}
