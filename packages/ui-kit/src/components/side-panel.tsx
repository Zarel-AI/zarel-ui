// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '../lib/utils.js';

/**
 * The left panel every Zarel product surface wears — the dashboard's and the Desk's — so the two
 * look alike and behave alike: one rail that collapses to icons, named groups that fold, and rows
 * that read the same whether they navigate, select, or link out.
 *
 * Presentational, the same way `ThemeMenu` and `LanguageMenu` are. The caller owns
 *
 *   the STATE    — the dashboard keeps `sidebar_collapsed` in the user's preferences (a PATCH per
 *                  toggle) and per-section state in localStorage; the Desk keeps both in its own
 *                  preferences. Neither belongs to a component that must run in both.
 *   the WORDS    — each surface speaks its reader's language, and they do not share a catalogue
 *                  (`react-i18next` on one side, a literal copy table on the other).
 *   the LINK     — `SidePanelItem` renders a `<button>` for `onSelect` and an `<a>` for `href`,
 *                  and hands the row to `render` for anything else. That last one is not
 *                  speculative: the dashboard's rows are react-router `NavLink`s whose `className`
 *                  is a FUNCTION of the router's own `isActive`, which nothing outside the router
 *                  can answer. `render` gives it that class builder rather than asking it to
 *                  compute activeness twice.
 */

export interface SidePanelLabels {
    /** The collapse toggle's accessible name while the panel is collapsed, e.g. "Expand". */
    readonly expand: string;
    /** …and while it is expanded. */
    readonly collapse: string;
}

export interface SidePanelProps {
    readonly collapsed: boolean;
    readonly onCollapsedChange: (collapsed: boolean) => void;
    readonly labels: SidePanelLabels;
    /** Header content left of the toggle — a wordmark, a tenant badge. Hidden while collapsed. */
    readonly brand?: React.ReactNode;
    /** Pinned below the scrolling body, e.g. an account link. */
    readonly footer?: React.ReactNode;
    /**
     * Replaces the toggle's tooltip while set. The dashboard writes the rail's width to the
     * server on every click and needs somewhere to say the write failed; the accessible NAME
     * stays the action either way, so a screen reader is never told about a transport.
     */
    readonly collapseError?: string;
    readonly children: React.ReactNode;
    readonly className?: string;
}

/** The rail itself: a fixed-width column that narrows to icons. */
export function SidePanel({
    collapsed,
    onCollapsedChange,
    labels,
    brand,
    footer,
    collapseError,
    children,
    className,
}: SidePanelProps): React.JSX.Element {
    // The icon names the ACTION the click performs, not the current state.
    const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
    const label = collapsed ? labels.expand : labels.collapse;

    return (
        <aside
            className={cn(
                'flex shrink-0 flex-col border-r bg-muted/30',
                collapsed ? 'w-16' : 'w-60',
                className,
            )}
        >
            <div
                className={cn(
                    'flex h-14 items-center border-b',
                    collapsed ? 'justify-center px-2' : 'justify-between px-4',
                )}
            >
                {collapsed ? null : brand}
                <button
                    type="button"
                    data-testid="side-panel-collapse-toggle"
                    aria-label={label}
                    aria-expanded={!collapsed}
                    title={collapseError ?? label}
                    onClick={() => onCollapsedChange(!collapsed)}
                    className="inline-flex items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                    <Icon className="h-4 w-4" />
                </button>
            </div>

            <nav className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto p-3">
                {children}
            </nav>

            {footer === undefined ? null : <div className="border-t p-3">{footer}</div>}
        </aside>
    );
}

/**
 * A section's body, and the collapse state it should render itself for.
 *
 * A FUNCTION, because the same body appears in two places at two widths: in the rail, where the
 * caller's own `collapsed` is true, and inside the flyout below, where the rail is narrow but the
 * body has a full 18rem and must render expanded. The caller cannot compute that — it does not
 * know whether the flyout is open — so the section hands it the answer, exactly as `SidePanelItem`
 * hands `render` a class builder rather than asking a router to compute activeness twice.
 */
export type SidePanelSectionBody =
    | React.ReactNode
    | ((state: { readonly collapsed: boolean }) => React.ReactNode);

export interface SidePanelSectionProps {
    readonly title: string;
    /** Whole-panel collapse: the header and its chevron are suppressed, the rows stay. */
    readonly collapsed: boolean;
    /** Per-section open state. Omit for a section that only has a heading. */
    readonly open?: boolean;
    readonly onOpenChange?: (open: boolean) => void;
    /** Distinguishes this section's toggle in a test or a persisted key. */
    readonly sectionKey?: string;
    /**
     * What the section BECOMES while the rail is collapsed: one icon that opens the body in a
     * flyout beside the rail.
     *
     * Optional, and its absence keeps the old behaviour — the rows render into the 4rem rail and
     * the section is whatever they amount to there. That is fine for rows that carry an icon and
     * useless for a body that does not: the Desk's receipts section is a column of cards that
     * returns `null` when collapsed, so the section vanished entirely, heading and all. A reader
     * who collapsed the rail lost a surface with no way to know it was there.
     */
    readonly icon?: React.ComponentType<{ className?: string }>;
    readonly children: SidePanelSectionBody;
    readonly className?: string;
}

const SECTION_HEADING = 'px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground';

function resolveBody(children: SidePanelSectionBody, collapsed: boolean): React.ReactNode {
    return typeof children === 'function' ? children({ collapsed }) : children;
}

/** A named group of rows, foldable when the caller supplies `open`/`onOpenChange`. */
export function SidePanelSection({
    title,
    collapsed,
    open,
    onOpenChange,
    sectionKey,
    icon,
    children,
    className,
}: SidePanelSectionProps): React.JSX.Element {
    // Folding is only meaningful while the panel is expanded — collapsed, there is no header to
    // click, so the rows are shown whatever `open` says.
    const foldable = !collapsed && open !== undefined && onOpenChange !== undefined;
    const folded = foldable && !open;
    const ChevronIcon = folded ? ChevronRight : ChevronDown;

    if (collapsed && icon !== undefined) {
        return (
            <CollapsedSectionFlyout title={title} icon={icon} sectionKey={sectionKey} className={className}>
                {children}
            </CollapsedSectionFlyout>
        );
    }

    return (
        <div className={className}>
            {collapsed ? null : foldable ? (
                <button
                    type="button"
                    data-testid={sectionKey === undefined ? undefined : `side-panel-section-toggle-${sectionKey}`}
                    onClick={() => onOpenChange(!open)}
                    aria-expanded={open}
                    className={cn('flex w-full items-center justify-between rounded-md hover:text-foreground', SECTION_HEADING)}
                >
                    <span>{title}</span>
                    <ChevronIcon className="h-3.5 w-3.5" />
                </button>
            ) : (
                <p className={SECTION_HEADING}>{title}</p>
            )}
            {folded ? null : <div className="space-y-1">{resolveBody(children, collapsed)}</div>}
        </div>
    );
}

interface CollapsedSectionFlyoutProps {
    readonly title: string;
    readonly icon: React.ComponentType<{ className?: string }>;
    readonly sectionKey?: string;
    readonly children: SidePanelSectionBody;
    readonly className?: string;
}

/**
 * The section as one icon in the 4rem rail, with its body in a panel beside it.
 *
 * ══ THE OPEN STATE IS THIS COMPONENT'S, AND ONLY THIS ONE ══
 *
 * Everything else here is presentational because the caller has a reason to own it: the rail's
 * width and each section's fold are REMEMBERED — the dashboard writes them to the user's
 * preferences, the Desk to its own. A flyout is the opposite kind of state. It must not survive a
 * reload, a click elsewhere, or the rail being expanded, so handing it to a caller that persists
 * things would be handing it to the wrong owner. It is also why it resets for free: expanding the
 * rail renders the other branch and this component unmounts.
 *
 * Built from a button and a positioned div rather than a menu. `DropdownMenu` would put these
 * bodies under `role="menu"`, where every child is a `menuitem` and the arrow keys belong to the
 * menu — and these bodies are a list of cards with their own links and a "load more" button, not
 * a list of commands. A dialog that is dismissed by Escape or by looking away is what they are.
 *
 * ══ `fixed`, NOT `absolute`, AND THAT IS NOT A PREFERENCE ══
 *
 * The rail's `<nav>` is `overflow-y-auto`. CSS computes `overflow-x: visible` to `auto` when the
 * other axis is not visible, so that element is a scroll container on BOTH axes — and an
 * absolutely positioned child at `left: 100%` is outside it. It would be clipped, or reachable
 * only by scrolling the rail sideways. A flyout whose whole job is to leave a 4rem column cannot
 * be positioned inside the thing it is leaving.
 *
 * So it is `fixed`, placed from the trigger's own rect, which no ancestor's overflow clips. Its
 * height is bounded by the distance to the bottom of the viewport rather than by a guess, so it
 * scrolls internally instead of running off the screen. The rect is read when it OPENS: nothing
 * moves the trigger while it is open — the collapsed rail holds two rows and does not scroll —
 * except a resize, which closes it rather than pretending the measurement still holds.
 */
function CollapsedSectionFlyout({
    title,
    icon: Icon,
    sectionKey,
    children,
    className,
}: CollapsedSectionFlyoutProps): React.JSX.Element {
    const [placement, setPlacement] = React.useState<React.CSSProperties | null>(null);
    const open = placement !== null;
    const wrapper = React.useRef<HTMLDivElement>(null);
    const trigger = React.useRef<HTMLButtonElement>(null);

    const close = React.useCallback((): void => setPlacement(null), []);

    const toggle = React.useCallback((): void => {
        setPlacement((was) => {
            if (was !== null) return null;
            const rect = trigger.current?.getBoundingClientRect();
            if (rect === undefined) return {};
            // Past the RAIL, not past the row. The rail pads its `<nav>`, so the trigger's right
            // edge sits ~12px short of the rail's and a flyout placed off the button alone lands
            // ON TOP of the rail's border — measured at 59px against a rail ending at 64. Whichever
            // is further right, falling back to the row where there is no rail to clear.
            const rail = wrapper.current?.closest('aside')?.getBoundingClientRect();
            return {
                top: rect.top,
                left: Math.max(rect.right, rail?.right ?? 0) + 8,
                // The distance to the bottom of the viewport, so a long body scrolls inside the
                // flyout rather than off the screen. Measured, not guessed at with a `vh`.
                maxHeight: Math.max(120, window.innerHeight - rect.top - 16),
            };
        });
    }, []);

    React.useEffect(() => {
        if (!open) return;
        // `pointerdown`, not `click`: a click inside the flyout that unmounts its own target (a
        // row that navigates) never reaches a document-level `click` listener, so the flyout
        // would be left open over a body that had moved on.
        const onPointerDown = (event: PointerEvent): void => {
            if (!wrapper.current?.contains(event.target as Node)) close();
        };
        // ESCAPE IS ON THE DOCUMENT, NOT ON THE WRAPPER, and that was measured. A handler on the
        // wrapper only sees the key while focus is inside it — and clicking the flyout's own
        // text, which is not focusable, moves focus to `<body>`. Measured in a browser: open the
        // receipts flyout, click the sentence in it, press Escape, and it stays open. A reader
        // who clicks inside the thing they opened must not lose the way to close it.
        //
        // Capture phase, and it stops the event: only one flyout is open at a time, and it is the
        // topmost surface, so a dismissible behind it must not also act on the same key.
        const onKeyDown = (event: KeyboardEvent): void => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            close();
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown, true);
        // The placement was measured once; a resize invalidates it, and a flyout hanging beside
        // where its trigger used to be is worse than one that closed.
        window.addEventListener('resize', close);
        return (): void => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('resize', close);
        };
    }, [open, close]);

    return (
        <div ref={wrapper} className={cn('relative', className)}>
            <button
                ref={trigger}
                type="button"
                data-testid={sectionKey === undefined ? undefined : `side-panel-section-flyout-${sectionKey}`}
                aria-label={title}
                aria-expanded={open}
                aria-haspopup="dialog"
                title={title}
                onClick={toggle}
                className={cn(
                    'flex w-full items-center justify-center rounded-md px-3 py-2 transition-colors',
                    open ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
            >
                <Icon className="h-4 w-4 shrink-0" />
            </button>
            {placement === null ? null : (
                <div
                    role="dialog"
                    aria-label={title}
                    style={placement}
                    className="fixed z-50 w-72 overflow-y-auto rounded-md border bg-background p-3 shadow-lg"
                >
                    <p className={SECTION_HEADING}>{title}</p>
                    {/* Expanded: the flyout is 18rem wide, so the body renders as it does in an
                        open rail rather than as the crumbs a 4rem column would allow. */}
                    <div className="space-y-1">{resolveBody(children, false)}</div>
                </div>
            )}
        </div>
    );
}

/** What `render` is handed: everything the row needs, with the element left to the caller. */
export interface SidePanelRow {
    /**
     * The row's class for a given active state. A react-router `NavLink` passes this straight
     * through as its own `className`, which is why it is a function and not a string.
     */
    readonly className: (state: { readonly isActive: boolean }) => string;
    /** The tooltip a collapsed row needs (its label), and `undefined` when it is expanded. */
    readonly title: string | undefined;
    /** Icon, label and detail, already laid out for the collapse state. */
    readonly children: React.ReactNode;
}

export interface SidePanelItemProps {
    readonly label: string;
    readonly collapsed: boolean;
    /** Optional: a conversation row has no meaningful icon, a navigation row does. */
    readonly icon?: React.ComponentType<{ className?: string }>;
    /** A second, quieter line under the label. */
    readonly detail?: string;
    readonly active?: boolean;
    /**
     * A tooltip that replaces the default one, in BOTH states. The dashboard's session rows
     * show a truncated key and want the whole one on hover; the default (the label, and only
     * while collapsed) would drop exactly the part that was cut off.
     */
    readonly tooltip?: string;
    /** Exactly one of these decides the element: a link, a button, or the caller's own. */
    readonly href?: string;
    readonly onSelect?: () => void;
    readonly render?: (row: SidePanelRow) => React.ReactNode;
    /**
     * How many things wait behind this row. Expanded, a badge with the number at the row's end; collapsed, a dot
     * on its icon, the number kept for assistive technology. Nothing at zero or when absent. It is part of the row's
     * `children`, so a caller's `render` receives it too and nobody builds it by hand.
     */
    readonly count?: number;
}

/** One row. Collapsed, it is its icon and a tooltip; expanded, icon + label (+ detail). */
export function SidePanelItem({
    label,
    collapsed,
    icon: Icon,
    detail,
    active = false,
    tooltip,
    href,
    onSelect,
    render,
    count,
}: SidePanelItemProps): React.JSX.Element {
    const className = ({ isActive }: { isActive: boolean }): string =>
        cn(
            'relative flex w-full items-center rounded-md px-3 py-2 text-left text-sm font-medium transition-colors',
            collapsed ? 'justify-center' : 'gap-3',
            isActive
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        );

    const children = (
        <>
            {Icon === undefined ? null : <Icon className="h-4 w-4 shrink-0" />}
            {collapsed ? null : (
                <span className="min-w-0 flex-1">
                    <span className="block truncate">{label}</span>
                    {detail === undefined ? null : (
                        <span className="block truncate text-xs text-muted-foreground">{detail}</span>
                    )}
                </span>
            )}
            {count === undefined || count <= 0 ? null : collapsed ? (
                <span data-testid="side-panel-count-dot" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary">
                    <span className="sr-only">{count}</span>
                </span>
            ) : (
                <span data-testid="side-panel-count" className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[0.7rem] font-semibold leading-5 text-primary-foreground">
                    {count}
                </span>
            )}
        </>
    );

    const title = tooltip ?? (collapsed ? label : undefined);
    const row: SidePanelRow = { className, title, children };

    if (render !== undefined) return <>{render(row)}</>;
    if (href !== undefined) {
        return (
            <a href={href} title={title} className={className({ isActive: active })}>
                {children}
            </a>
        );
    }
    return (
        <button
            type="button"
            onClick={onSelect}
            title={title}
            aria-current={active}
            className={className({ isActive: active })}
        >
            {children}
        </button>
    );
}
