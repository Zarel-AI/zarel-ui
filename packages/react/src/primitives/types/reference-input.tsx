// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// NG-002 — editable reference INPUT (typeahead picker). Searches the target
// entity by its effective display field (`field.display_field`, projected from the
// contract, ADR-0134 T007) and stores the selected record's id. Single + multi
// (`reference[]`, chips). When no display field is resolvable, falls back to the
// raw-id input (US3). Built from the `usePrimitives` contract only — no
// Popover/Combobox primitive is required.

import * as React from 'react';
import { usePrimitives } from '../../provider/index.js';
import { useI18n } from '../../i18n/use-i18n.js';
import { cn } from '../../lib/cn.js';
import { stringFromInput, numberFromInput } from '../../validation/coercers.js';
import { useRecordSearch, MIN_SEARCH_QUERY_LENGTH, type RecordSearchResult } from '../../records/use-record-search.js';
import { singleRefLabel, refLabelAt } from './ref-label.js';
import type { PerTypeInputProps } from './shared.js';
import { useCompositeValue } from './use-composite-value.js';

type RefId = string | number;

function fallbackLabel(references: string | undefined, id: unknown): string {
    return `${references ?? '?'}#${stringFromInput(id)}`;
}

/**
 * The clear / remove glyph, drawn rather than typed.
 *
 * It was the character U+2715 (MULTIPLICATION X), and this package cannot know which fonts its
 * host loads. Measured on the website, whose three families are `next/font/google` with
 * `subsets: ['latin']`: U+2715 is in none of them, and it is in none of the 16 fonts the host
 * carries either, so the browser had nothing to fall back to and the button rendered as an empty
 * box. The geometry is lucide-react's `X`, inlined — this package publishes to npm and does not
 * take a runtime dependency for one glyph.
 *
 * Both call sites carry their own `aria-label`, so this is decorative.
 */
function ClearGlyph(): React.JSX.Element {
    return (
        <svg
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 24 24"
            width="12"
            height="12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
        >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
        </svg>
    );
}

export function ReferenceInput(props: PerTypeInputProps): React.JSX.Element {
    // No resolvable display field → honest raw-id fallback (US3, FR-008).
    if (!props.field.display_field) {
        return <RawIdReferenceInput {...props} />;
    }
    if (props.field.type === 'reference[]') {
        return <MultiReferenceInput {...props} />;
    }
    return <SingleReferenceInput {...props} />;
}

// ---------------------------------------------------------------------------
// Shared typeahead state (open / keyboard nav / outside-click). The query is
// owned by the component (fed straight to useRecordSearch), so this hook is
// purely presentation state — no query mirror.
// ---------------------------------------------------------------------------

interface Typeahead {
    open: boolean;
    setOpen: (v: boolean) => void;
    activeIndex: number;
    setActiveIndex: (v: number) => void;
    // `| null`, because React 19 says so and the code already agreed. `useRef<T>(null)` now
    // types as `RefObject<T | null>` — the ref IS null until the element mounts, and the
    // click-outside handler below has always guarded on `containerRef.current &&`. The old
    // signature was the lie; this is the type catching up to the behaviour.
    containerRef: React.RefObject<HTMLDivElement | null>;
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
    showDropdown: boolean;
    listId: string;
    /**
     * The caller's `onSelect`, wrapped with this typeahead's own close-on-select policy.
     *
     * It lives HERE because the alternative was circular: the single-reference input declared a
     * `select` that called `setOpen(false)` and then passed `select` INTO `useTypeahead` — a
     * function closing over a `const` declared two lines below it. It works (the call happens
     * later) and `react-hooks` refuses it, correctly: nothing in the source says the order is
     * safe. The MULTI input deliberately does not close, so the policy is a parameter rather
     * than a rule.
     */
    select: (r: RecordSearchResult) => void;
}

function useTypeahead(
    query: string,
    results: RecordSearchResult[],
    onSelect: (r: RecordSearchResult) => void,
    listId: string,
    closeOnSelect: boolean,
): Typeahead {
    const [open, setOpen] = React.useState(false);
    const [activeIndex, setActiveIndex] = React.useState(-1);
    const containerRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        if (!open) return;
        function onDocMouseDown(e: MouseEvent): void {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        }
        document.addEventListener('mousedown', onDocMouseDown);
        return (): void => document.removeEventListener('mousedown', onDocMouseDown);
    }, [open]);

    // New results highlight their first row in the render that brings them, never one row of the list before.
    const [highlighted, setHighlighted] = React.useState<RecordSearchResult[] | null>(null);
    if (highlighted !== results) {
        setHighlighted(results);
        setActiveIndex(results.length > 0 ? 0 : -1);
    }

    const showDropdown = open && query.trim().length >= MIN_SEARCH_QUERY_LENGTH;

    function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!open) setOpen(true);
            setActiveIndex(Math.min(activeIndex + 1, results.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex(Math.max(activeIndex - 1, 0));
        } else if (e.key === 'Enter') {
            // Gate on showDropdown (not just `open`): useRecordSearch retains its
            // last rows through the debounce window, so a hidden dropdown must not
            // let Enter select a no-longer-shown candidate.
            if (showDropdown && activeIndex >= 0 && results[activeIndex]) {
                e.preventDefault();
                select(results[activeIndex]);
            }
        } else if (e.key === 'Escape') {
            if (open) {
                e.preventDefault();
                setOpen(false);
            }
        }
    }

    function select(r: RecordSearchResult): void {
        onSelect(r);
        if (closeOnSelect) setOpen(false);
    }

    return { open, setOpen, activeIndex, setActiveIndex, containerRef, onKeyDown, showDropdown, listId, select };
}

// ---------------------------------------------------------------------------
// Single `reference`
// ---------------------------------------------------------------------------

function SingleReferenceInput(props: PerTypeInputProps): React.JSX.Element {
    const { Input } = usePrimitives();
    const { t } = useI18n();
    const { id, field, value, onChange, disabled, className, displayLabel } = props;
    const targetEntity = field.references ?? '';
    const listId = `${id ?? 'ref'}-listbox`;

    const [query, setQuery] = React.useState('');
    // Label of the value the user just picked — remembered here because the
    // record's `ref_labels` (displayLabel) reflects the ORIGINAL fetch and is
    // stale/absent for a freshly-picked id.
    const [chosenLabel, setChosenLabel] = React.useState<string | undefined>(undefined);

    const { results, isSearching, hasMore, isError, tooWide, wholeAnswered } = useRecordSearch(targetEntity, field.display_field, query, { cap: 10 });

    function select(r: RecordSearchResult): void {
        onChange(r.id);
        setChosenLabel(r.label);
        setQuery('');
    }
    // DESTRUCTURED, not held as `ta`: the object carries `containerRef`, and reading any
    // property off an object that holds a ref counts as reading the ref during render. Bound
    // separately, only `containerRef` is a ref and it is only ever handed to `ref=`.
    const {
        containerRef, open, setOpen, activeIndex, setActiveIndex, showDropdown, onKeyDown, select: pick,
    } = useTypeahead(query, results, select, listId, true);

    function clear(): void {
        onChange(undefined);
        setChosenLabel(undefined);
        setQuery('');
        setOpen(false);
    }

    const hasValue = value !== null && value !== undefined && value !== '';
    const effectiveLabel = chosenLabel
        ?? singleRefLabel(displayLabel)
        ?? (hasValue ? fallbackLabel(field.references, value) : '');
    // While typing, show the query; otherwise show the current selection's label
    // (kept visible on focus — the onFocus select-all lets typing replace it).
    const inputValue = query !== '' ? query : effectiveLabel;

    return (
        <div ref={containerRef} className={cn('relative', className)}>
            <div className="flex items-center gap-1">
                <Input
                    id={id}
                    type="text"
                    role="combobox"
                    aria-expanded={open}
                    aria-controls={listId}
                    aria-autocomplete="list"
                    aria-activedescendant={showDropdown && activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined}
                    autoComplete="off"
                    placeholder={t('records.reference.placeholder')}
                    value={inputValue}
                    disabled={disabled}
                    onFocus={(e) => { setOpen(true); e.currentTarget.select(); }}
                    onChange={(e) => { setQuery(e.target.value); if (!open) setOpen(true); }}
                    onKeyDown={onKeyDown}
                    aria-describedby={props['aria-describedby']}
                    aria-invalid={props['aria-invalid']}
                    aria-labelledby={props['aria-labelledby']}
                />
                {hasValue ? (
                    <button
                        type="button"
                        aria-label={t('records.reference.clear')}
                        className="text-muted-foreground hover:text-foreground px-1"
                        disabled={disabled}
                        onClick={clear}
                    >
                        <ClearGlyph />
                    </button>
                ) : null}
            </div>
            {showDropdown ? (
                <ResultsList listId={listId} results={results} isSearching={isSearching} isError={isError} tooWide={tooWide} wholeAnswered={wholeAnswered} hasMore={hasMore} activeIndex={activeIndex} onPick={pick} onHover={setActiveIndex} />
            ) : null}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Multi `reference[]`
// ---------------------------------------------------------------------------

/** The value as a list of ids, every number OR string kept verbatim; a non-list reads as empty. */
function idsOf(value: unknown): RefId[] {
    return Array.isArray(value) ? value.filter((v): v is RefId => typeof v === 'number' || typeof v === 'string') : [];
}

/** The label of each chip: the one already remembered, else the record's own at that position. A removed chip keeps none. */
function labelsOf(ids: ReadonlyArray<RefId>, displayLabel: PerTypeInputProps['displayLabel'], remembered: Record<string, string>): Record<string, string> {
    const next: Record<string, string> = {};
    ids.forEach((rid, i) => {
        const k = String(rid);
        const label = Object.prototype.hasOwnProperty.call(remembered, k) ? remembered[k] : refLabelAt(displayLabel, i);
        if (typeof label === 'string' && !Object.prototype.hasOwnProperty.call(next, k)) next[k] = label;
    });
    return next;
}

function MultiReferenceInput(props: PerTypeInputProps): React.JSX.Element {
    const { Input, Badge } = usePrimitives();
    const { t } = useI18n();
    const { id, field, value, onChange, disabled, className, displayLabel } = props;
    const targetEntity = field.references ?? '';
    const listId = `${id ?? 'ref'}-listbox`;

    // Preserve every id verbatim (number OR string) — never silently drop ids we
    // don't recognize, or an edit would write pre-existing members out of the value.
    const ids: RefId[] = React.useMemo(() => idsOf(value), [value]);
    // A pick and a removal — or two removals — in one batch merge onto each other, not onto the
    // stale prop.
    const composite = useCompositeValue(value, onChange);

    // Chip labels: seed positional labels from the record's ref_labels, remember
    // labels of newly-added rows, and prune labels for removed chips.
    const [labelById, setLabelById] = React.useState<Record<string, string>>({});
    const [labelled, setLabelled] = React.useState<{ value: unknown; displayLabel: unknown } | null>(null);
    if (labelled === null || labelled.value !== value || labelled.displayLabel !== displayLabel) {
        setLabelled({ value, displayLabel });
        setLabelById((prev) => labelsOf(ids, displayLabel, prev));
    }

    const [query, setQuery] = React.useState('');
    const { results: rawResults, isSearching, hasMore, isError, tooWide, wholeAnswered } = useRecordSearch(targetEntity, field.display_field, query, { cap: 10 });
    // Hide already-selected rows from the candidate list.
    const results = React.useMemo(() => rawResults.filter((r) => !ids.some((x) => x === r.id)), [rawResults, ids]);

    function select(r: RecordSearchResult): void {
        const held = idsOf(composite.latest());
        if (!held.some((x) => x === r.id)) {
            setLabelById((prev) => ({ ...prev, [String(r.id)]: r.label }));
            composite.emit([...held, r.id]);
        }
        setQuery('');
    }
    function remove(rid: RefId): void {
        composite.emit(idsOf(composite.latest()).filter((x) => x !== rid));
    }
    // Destructured for the same reason as the single input above.
    const {
        containerRef, open, activeIndex, setActiveIndex, showDropdown, onKeyDown, setOpen, select: pick,
    } = useTypeahead(query, results, select, listId, false);

    return (
        <div ref={containerRef} className={cn('relative', className)}>
            {ids.length > 0 ? (
                <div className="mb-1 flex flex-wrap gap-1">
                    {ids.map((rid) => (
                        <Badge key={String(rid)} variant="secondary" className="flex items-center gap-1">
                            {(Object.prototype.hasOwnProperty.call(labelById, String(rid)) ? labelById[String(rid)] : undefined) ?? fallbackLabel(field.references, rid)}
                            <button
                                type="button"
                                aria-label={t('records.reference.remove')}
                                className="text-muted-foreground hover:text-foreground"
                                disabled={disabled}
                                onClick={() => remove(rid)}
                            >
                                <ClearGlyph />
                            </button>
                        </Badge>
                    ))}
                </div>
            ) : null}
            <Input
                id={id}
                type="text"
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={showDropdown && activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined}
                autoComplete="off"
                placeholder={t('records.reference.placeholder')}
                value={query}
                disabled={disabled}
                onFocus={() => setOpen(true)}
                onChange={(e) => { setQuery(e.target.value); if (!open) setOpen(true); }}
                onKeyDown={onKeyDown}
                aria-describedby={props['aria-describedby']}
                aria-invalid={props['aria-invalid']}
                aria-labelledby={props['aria-labelledby']}
            />
            {showDropdown ? (
                <ResultsList listId={listId} results={results} isSearching={isSearching} isError={isError} tooWide={tooWide} wholeAnswered={wholeAnswered} hasMore={hasMore} activeIndex={activeIndex} onPick={pick} onHover={setActiveIndex} />
            ) : null}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Shared results dropdown
// ---------------------------------------------------------------------------

function ResultsList(props: {
    listId: string;
    results: RecordSearchResult[];
    isSearching: boolean;
    isError: boolean;
    tooWide: boolean;
    wholeAnswered: boolean;
    hasMore: boolean;
    activeIndex: number;
    onPick: (r: RecordSearchResult) => void;
    onHover: (i: number) => void;
}): React.JSX.Element {
    const { t } = useI18n();
    const { listId, results, isSearching, isError, tooWide, wholeAnswered, hasMore, activeIndex, onPick, onHover } = props;
    return (
        <ul
            id={listId}
            role="listbox"
            className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover p-1 shadow-md"
        >
            {isSearching && results.length === 0 ? (
                <li className="px-2 py-1.5 text-sm text-muted-foreground" aria-live="polite">
                    {t('records.reference.searching')}
                </li>
            ) : null}
            {/* A failed search is an alert, never "No matches": that is what a working search
                says when it found nothing, so a broken picker would read as an empty one. It
                takes that line's place only. A failed REFETCH keeps the rows react-query already
                holds, which are real records, so they stay without an alert over them. */}
            {!isSearching && isError && results.length === 0 ? (
                <li role="alert" className="px-2 py-1.5 text-sm text-destructive">
                    {t('records.reference.searchFailed')}
                </li>
            ) : null}
            {/* Too many to search by a part, and the whole value matched nothing: told to the person, and not
                "No matches", which a part of the name might well contradict. */}
            {!isSearching && !isError && tooWide && results.length === 0 ? (
                <li className="px-2 py-1.5 text-sm text-muted-foreground" aria-live="polite">
                    {wholeAnswered ? t('records.reference.tooManyToSearch') : t('records.reference.searchTooWide')}
                </li>
            ) : null}
            {!isSearching && !isError && !tooWide && results.length === 0 ? (
                <li className="px-2 py-1.5 text-sm text-muted-foreground" aria-live="polite">
                    {t('records.reference.noMatches')}
                </li>
            ) : null}
            {results.map((r, i) => (
                <li
                    key={r.id}
                    id={`${listId}-opt-${i}`}
                    role="option"
                    aria-selected={i === activeIndex}
                    className={cn(
                        'cursor-pointer rounded px-2 py-1.5 text-sm',
                        i === activeIndex ? 'bg-accent text-accent-foreground' : '',
                    )}
                    onMouseEnter={() => onHover(i)}
                    onMouseDown={(e) => { e.preventDefault(); onPick(r); }}
                >
                    {r.label}
                </li>
            ))}
            {hasMore ? (
                <li className="px-2 py-1 text-xs text-muted-foreground">
                    {t('records.reference.refineToSeeMore')}
                </li>
            ) : null}
        </ul>
    );
}

// ---------------------------------------------------------------------------
// Raw-id fallback (US3 / no resolvable display field)
// ---------------------------------------------------------------------------

function RawIdReferenceInput(props: PerTypeInputProps): React.JSX.Element {
    const { Input } = usePrimitives();
    const { id, field, value, onChange, disabled, className } = props;
    const isArray = field.type === 'reference[]';
    const ariaProps = {
        'aria-describedby': props['aria-describedby'],
        'aria-invalid': props['aria-invalid'],
        'aria-labelledby': props['aria-labelledby'],
    };

    if (isArray) {
        const arr = Array.isArray(value) ? value : [];
        return (
            <Input
                id={id}
                type="text"
                value={arr.map((v) => stringFromInput(v)).join(', ')}
                onChange={(e) => {
                    const raw = e.target.value.trim();
                    if (raw === '') { onChange([]); return; }
                    onChange(raw.split(',').map((s) => numberFromInput(s.trim()) ?? s.trim()));
                }}
                disabled={disabled}
                className={className}
                {...ariaProps}
            />
        );
    }

    return (
        <Input
            id={id}
            type="number"
            value={stringFromInput(value)}
            onChange={(e) => {
                const raw = e.target.value;
                onChange(raw === '' ? undefined : numberFromInput(raw));
            }}
            disabled={disabled}
            className={className}
            {...ariaProps}
        />
    );
}
