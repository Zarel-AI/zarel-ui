// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <EntityColumn> — marker child component for <EntityTable> compound override.
//
// Rendering itself is a no-op: <EntityTable> walks its children, picks out the
// EntityColumn elements, and dispatches their `render` / `header` props
// through the table's own layout. This pattern matches React's
// "marker component" idiom (e.g., Tabs.Tab, Select.Option) and lets us keep
// the public API declarative ("describe the columns; the table renders them")
// without coupling to a specific layout implementation.

import type { RecordData } from '@zarel-ai/sdk';

export type EntityColumnPosition = 'start' | 'end' | number;

export interface EntityColumnProps {
    /** Column name. For non-virtual columns, MUST match a catalog field name. */
    name: string;
    /**
     * When true, this column does not correspond to a catalog field — it's
     * a synthesised column (e.g., an `actions` column with edit/delete buttons).
     * The `render` prop is required for virtual columns.
     */
    virtual?: boolean;
    /**
     * For virtual columns only. Where to insert relative to the catalog
     * columns. 'start' → first; 'end' → last (default); number → 0-indexed
     * insert position counting catalog + virtual columns left-to-right.
     */
    position?: EntityColumnPosition;
    /** Header text override. Falls back to header (ReactNode) → catalog label → name. */
    headerLabel?: string;
    /** ReactNode header override. Trumps headerLabel when both present. */
    header?: React.ReactNode;
    /** Cell renderer. For non-virtual columns, overrides the default <FieldDisplay> cell. */
    render?: (record: RecordData) => React.ReactNode;
    /** Horizontal alignment of cell + header. Defaults to 'left'. */
    align?: 'left' | 'center' | 'right';
    /** Optional className applied to <td> + <th>. */
    className?: string;
    /**
     * Whether this column header is sortable. Catalog columns default to
     * true; virtual columns default to false.
     */
    sortable?: boolean;
}

export function EntityColumn(_props: EntityColumnProps): null {
    // Marker component — actual rendering happens inside <EntityTable>.
    return null;
}

EntityColumn.displayName = 'EntityColumn';
