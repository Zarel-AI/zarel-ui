// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Pure utility: walks <EntityTable> children, picks out <EntityColumn>
// elements, and merges them with catalog fields into a final ordered list of
// "resolved columns" the table will render.

import { Children, isValidElement } from 'react';
import type { ReactNode } from 'react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { EntityColumn } from './entity-column.js';
import type { EntityColumnProps } from './entity-column.js';

export interface ResolvedColumn {
    name: string;
    /** Present for catalog-backed columns (override or default cell). Absent for virtual. */
    field?: FieldToolDefinition;
    virtual: boolean;
    headerLabel?: string;
    header?: React.ReactNode;
    render?: EntityColumnProps['render'];
    align?: EntityColumnProps['align'];
    className?: string;
    sortable: boolean;
}

interface ResolveColumnsInput {
    fields: ReadonlyArray<FieldToolDefinition>;
    children: ReactNode;
    hiddenFields?: ReadonlyArray<string>;
}

function extractEntityColumnProps(node: ReactNode): EntityColumnProps[] {
    const out: EntityColumnProps[] = [];
    Children.forEach(node, (child) => {
        if (!isValidElement(child)) return;
        if (child.type === EntityColumn) {
            out.push(child.props as EntityColumnProps);
        }
    });
    return out;
}

export function resolveColumns(input: ResolveColumnsInput): ResolvedColumn[] {
    const hidden = new Set(input.hiddenFields ?? []);
    const overrides = extractEntityColumnProps(input.children);

    const overrideMap = new Map<string, EntityColumnProps>();
    const virtuals: EntityColumnProps[] = [];
    for (const ov of overrides) {
        if (ov.virtual) {
            const collidesWithCatalog = input.fields.some((f) => f.name === ov.name);
            if (collidesWithCatalog) {
                throw new Error('list.virtualColumnConflict');
            }
            virtuals.push(ov);
            continue;
        }
        const existsInCatalog = input.fields.some((f) => f.name === ov.name);
        if (!existsInCatalog) {
            throw new Error('list.unknownColumn');
        }
        if (overrideMap.has(ov.name)) {
            if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
                // eslint-disable-next-line no-console
                console.warn(
                    `[@zarel-ai/react] Duplicate <EntityColumn name='${ov.name}'>; last-wins.`,
                );
            }
        }
        overrideMap.set(ov.name, ov);
    }

    const catalogColumns: ResolvedColumn[] = [];
    for (const field of input.fields) {
        if (hidden.has(field.name)) continue;
        const ov = overrideMap.get(field.name);
        catalogColumns.push({
            name: field.name,
            field,
            virtual: false,
            headerLabel: ov?.headerLabel,
            header: ov?.header,
            render: ov?.render,
            align: ov?.align,
            className: ov?.className,
            // A `personal` field is sortable: the server orders by its sealed value (ADR-0153 Amendment 20).
            // A field the database cannot compute for every row (`not_queryable`) never is, whatever an
            // override says: the server refuses a sort by it.
            sortable: field.not_queryable !== undefined ? false : (ov?.sortable ?? true),
        });
    }

    let columns: ResolvedColumn[] = [...catalogColumns];

    for (const v of virtuals) {
        const resolved: ResolvedColumn = {
            name: v.name,
            virtual: true,
            headerLabel: v.headerLabel,
            header: v.header,
            render: v.render,
            align: v.align,
            className: v.className,
            sortable: v.sortable ?? false,
        };
        const pos = v.position ?? 'end';
        if (pos === 'start') {
            columns = [resolved, ...columns];
        } else if (pos === 'end') {
            columns.push(resolved);
        } else {
            const idx = Math.max(0, Math.min(columns.length, pos));
            columns.splice(idx, 0, resolved);
        }
    }

    return columns;
}
