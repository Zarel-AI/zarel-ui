// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Default <tr> renderer used by <EntityTable>'s default layout. When
// `rowHref` returns a non-empty string, every cell's content is wrapped in
// a native <a> so the browser's row-click semantics work end-to-end —
// right-click → "Open in new tab", middle-click → new tab, hover preview,
// screen-reader role correctness, browser history coherent. Virtual columns
// (e.g., `actions`) opt out of the anchor wrap so their interactive content
// behaves normally; consumers must still call e.stopPropagation() in their
// own onClick handlers (FR-G03).

import type { RecordData } from '@zarel-ai/sdk';
import { CellInner, DefaultCellRenderer } from './default-cell-renderer.js';
import type { ResolvedColumn } from './column-resolver.js';

export interface DefaultRowRendererProps {
    record: RecordData;
    columns: ReadonlyArray<ResolvedColumn>;
    rowHref?: (record: RecordData) => string;
    rowKey: string | number;
}

const ALIGN_CLASS: Record<NonNullable<ResolvedColumn['align']>, string> = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
};

export function DefaultRowRenderer({ record, columns, rowHref, rowKey }: DefaultRowRendererProps): React.JSX.Element {
    const href = rowHref ? rowHref(record) : '';
    if (!href) {
        return (
            <tr key={rowKey} className="entity-table-row">
                {columns.map((col) => (
                    <DefaultCellRenderer key={col.name} column={col} record={record} />
                ))}
            </tr>
        );
    }

    return (
        <tr key={rowKey} className="entity-table-row entity-table-row-link hover:bg-muted/50">
            {columns.map((col) => {
                const align = col.align ?? 'left';
                const baseClass = `px-3 py-2 border-b border-border ${ALIGN_CLASS[align]}`;
                const className = col.className ? `${baseClass} ${col.className}` : baseClass;

                if (col.virtual) {
                    return (
                        <td key={col.name} className={className}>
                            <CellInner column={col} record={record} />
                        </td>
                    );
                }
                return (
                    <td key={col.name} className={`${className} p-0`}>
                        <a
                            href={href}
                            style={{ display: 'block', padding: '0.5rem 0.75rem', color: 'inherit', textDecoration: 'none' }}
                        >
                            <CellInner column={col} record={record} />
                        </a>
                    </td>
                );
            })}
        </tr>
    );
}
