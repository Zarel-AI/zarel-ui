// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Default <td> renderer used when <EntityColumn> doesn't supply a custom
// `render` prop. Pure: takes a resolved column + record, calls <FieldDisplay>
// for catalog-backed cells.
//
// The renderer is split into "inner content" and "td wrapper" so the row
// renderer (with `rowHref`) can wrap the inner content in a native anchor
// without producing invalid HTML.

import type { FieldToolDefinition, RecordData } from '@zarel-ai/sdk';
import { FieldDisplay } from '../primitives/field-display.js';
import type { ResolvedColumn } from './column-resolver.js';

const ALIGN_CLASS: Record<NonNullable<ResolvedColumn['align']>, string> = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
};

export interface DefaultCellRendererProps {
    column: ResolvedColumn;
    record: RecordData;
}

export function CellInner({ column, record }: DefaultCellRendererProps): React.JSX.Element | null {
    if (column.render) {
        return <>{column.render(record)}</>;
    }
    if (column.virtual || !column.field) {
        return null;
    }
    return (
        <FieldDisplay
            field={column.field as FieldToolDefinition}
            value={(Object.prototype.hasOwnProperty.call(record, column.name) ? record[column.name] : undefined)}
            displayLabel={(record.ref_labels != null && Object.prototype.hasOwnProperty.call(record.ref_labels, column.name) ? record.ref_labels[column.name] : undefined)}
        />
    );
}

export function DefaultCellRenderer({ column, record }: DefaultCellRendererProps): React.JSX.Element {
    const align = column.align ?? 'left';
    const baseClass = `px-3 py-2 border-b border-border ${ALIGN_CLASS[align]}`;
    const className = column.className ? `${baseClass} ${column.className}` : baseClass;
    return (
        <td className={className}>
            <CellInner column={column} record={record} />
        </td>
    );
}
