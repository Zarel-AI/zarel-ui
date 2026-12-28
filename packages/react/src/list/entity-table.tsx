// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Drop-in <EntityTable entity="..." /> — composes <EntityTableProvider> with
// a default layout: chip-toolbar (M3 US3, wired in Phase 5), table with
// catalog-derived columns, prev/next pagination. Optional <EntityColumn>
// children override catalog cells or add virtual columns.

import { useEffect, useMemo } from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import type { FilterValue, RecordData, SortSpec } from '@zarel-ai/sdk';
import { useEntityContext } from '../context/entity-context.js';
import { TablePagination } from '../pagination/table-pagination.js';
import { InlineSkeleton } from '../lib/inline-skeleton.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { FilterToolbar } from '../filters/filter-toolbar.js';
import { SortHeader } from '../sort/sort-header.js';
import { usePrimitives } from '../provider/index.js';
import { useI18n } from '../i18n/use-i18n.js';
import { isSearchTooWide } from '../server-errors/search-too-wide.js';
import { DefaultRowRenderer } from './default-row-renderer.js';
import { resolveColumns } from './column-resolver.js';
import { useEntityTable } from './use-entity-table.js';
import type { EntityTableProviderProps } from './entity-table-provider.js';
import { EntityTableProvider } from './entity-table-provider.js';

export interface EntityTableProps {
    entity: string;
    /** Initial filter state applied on first paint. */
    defaultFilters?: Record<string, FilterValue>;
    /**
     * Initial sort state. Defaults to `[]`: the server applies the entity's declared
     * `default_sort`, and the table shows it as the order received.
     */
    defaultSort?: SortSpec[];
    defaultPage?: number;
    defaultPageSize?: number;
    /**
     * Hide catalog fields from the rendered table by name. Hidden fields
     * still flow through the catalog and can be filtered/sorted via the
     * compound provider.
     */
    hiddenFields?: string[];
    /**
     * When supplied and returns a non-empty string for a record, each row's
     * cells are wrapped in a native <a href="..."> so right-click /
     * middle-click / hover-preview semantics work end-to-end.
     */
    rowHref?: (record: RecordData) => string;
    /** Optional <EntityColumn> children for cell overrides + virtual columns. */
    children?: React.ReactNode;
    /** Optional outer className applied to the wrapping <div>. */
    className?: string;
    /** Stable row key extractor. Defaults to `record.id`. */
    getRowKey?: (record: RecordData) => string | number;
    /** Reserved for future opt-in URL state sync. */
    urlSync?: boolean | string;
    /** Server-error callback. */
    onError?: (err: unknown) => void;
}

function DefaultListLayout(props: {
    children?: React.ReactNode;
    rowHref?: EntityTableProps['rowHref'];
    hiddenFields?: string[];
    getRowKey: (record: RecordData) => string | number;
    onError?: (err: unknown) => void;
}): React.JSX.Element {
    const { Button } = usePrimitives();
    const { t } = useI18n();
    const ctx = useEntityTable();
    const entityCtx = useEntityContext();

    const fieldsArr = useMemo(
        () => Array.from(entityCtx.fields.values()),
        [entityCtx.fields],
    );

    const columns = useMemo(
        () => resolveColumns({
            fields: fieldsArr,
            children: props.children,
            hiddenFields: props.hiddenFields,
        }),
        [fieldsArr, props.children, props.hiddenFields],
    );

    // FR-A06: notify onError exactly once per distinct error instance.
    // Effect-gated so unrelated re-renders (parent state, context updates)
    // don't fire the callback again for the same error.
    const { onError } = props;
    const serverError = ctx.isError ? ctx.error : null;
    useEffect(() => {
        if (serverError && onError) onError(serverError);
    }, [serverError, onError]);

    if (entityCtx.loading) {
        return <InlineSkeleton count={5} />;
    }
    if (entityCtx.error) {
        return <InlineAlert>{thrownTextOf(entityCtx.error)}</InlineAlert>;
    }
    if (entityCtx.fields.size === 0) {
        return <InlineAlert>{t('forms.entityNotFound', { entity: ctx.entity })}</InlineAlert>;
    }

    if (ctx.isError) {
        // A search over personal values that reached too many records is told in the reader's language, with
        // what to do (ADR-0153 Amendment 20): the server's own words are the model's and an integrator's.
        return <InlineAlert>{isSearchTooWide(ctx.error) ? t('list.searchTooWide') : thrownTextOf(ctx.error)}</InlineAlert>;
    }

    if (ctx.isLoading) {
        return (
            <div className="entity-table" aria-busy="true">
                <table className="w-full text-sm">
                    <thead>
                        <tr>
                            {columns.map((col) => (
                                <th key={col.name} className="px-3 py-2 text-left border-b border-border">
                                    {col.header ?? col.headerLabel ?? col.field?.label ?? col.name}
                                </th>
                            ))}
                        </tr>
                    </thead>
                </table>
                <InlineSkeleton count={5} />
            </div>
        );
    }

    const empty = ctx.records.length === 0;
    const filtersActive = Object.keys(ctx.filters).length > 0;

    return (
        <div className="entity-table">
            <FilterToolbar
                fields={fieldsArr}
                filters={ctx.filters}
                onFiltersChange={ctx.setFilters}
            />
            {/* Scroll containment lives on the table only — NOT the whole layout —
                so a wide table never pushes the page out, while the FilterToolbar
                (with its absolutely-positioned "+ Add filter" popover) and the
                pagination footer stay outside the scroll/clip context. */}
            <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                    <thead>
                        <tr>
                            {columns.map((col) => {
                                const headerContent = col.header ?? col.headerLabel ?? col.field?.label ?? col.name;
                                return (
                                    <th
                                        key={col.name}
                                        className="px-3 py-2 text-left border-b border-border bg-muted/40"
                                        scope="col"
                                    >
                                        <SortHeader
                                            fieldName={col.name}
                                            sortable={col.sortable && !col.virtual}
                                            sort={ctx.sort}
                                            declaredSort={ctx.declaredSort}
                                            onSortChange={ctx.setSort}
                                        >
                                            {headerContent}
                                        </SortHeader>
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        {empty
                            ? null
                            : ctx.records.map((record) => (
                                <DefaultRowRenderer
                                    key={props.getRowKey(record)}
                                    record={record}
                                    columns={columns}
                                    rowHref={props.rowHref}
                                    rowKey={props.getRowKey(record)}
                                />
                            ))
                        }
                    </tbody>
                </table>
            </div>
            {empty && (
                <div className="px-3 py-6 text-center text-muted-foreground">
                    {filtersActive ? (
                        <>
                            <p>{t('list.noMatchingRecords')}</p>
                            <Button variant="outline" size="sm" className="mt-2" onClick={() => ctx.setFilters({})}>
                                {t('list.clearFilters')}
                            </Button>
                        </>
                    ) : (
                        <p>{t('list.noRecords')}</p>
                    )}
                </div>
            )}
            <TablePagination
                page={ctx.page}
                pageSize={ctx.pageSize}
                total={ctx.total}
                onPageChange={ctx.setPage}
            />
        </div>
    );
}

export function EntityTable(props: EntityTableProps): React.JSX.Element {
    const providerProps: EntityTableProviderProps = {
        entity: props.entity,
        children: (
            <DefaultListLayout
                rowHref={props.rowHref}
                hiddenFields={props.hiddenFields}
                getRowKey={props.getRowKey ?? defaultGetRowKey}
                onError={props.onError}
            >
                {props.children}
            </DefaultListLayout>
        ),
    };
    if (props.defaultFilters) providerProps.defaultFilters = props.defaultFilters;
    if (props.defaultSort) providerProps.defaultSort = props.defaultSort;
    if (props.defaultPage !== undefined) providerProps.defaultPage = props.defaultPage;
    if (props.defaultPageSize !== undefined) providerProps.defaultPageSize = props.defaultPageSize;
    if (props.urlSync !== undefined) providerProps.urlSync = props.urlSync;

    return (
        <div className={props.className}>
            <EntityTableProvider {...providerProps} />
        </div>
    );
}

function defaultGetRowKey(record: RecordData): string | number {
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id;
    // Fallback — record without id; React will warn but the table still renders.
    return JSON.stringify(record);
}
