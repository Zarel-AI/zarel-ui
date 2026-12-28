// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { Bell } from 'lucide-react';
import { cn } from '../lib/utils.js';
import { LanguageMenu, ThemeMenu, type LanguageMenuProps, type ThemeMenuProps } from './preference-menus.js';

// The bar every Zarel application wears across its top: the Desk's and an installation's dashboard.
// One component, so the two look alike and carry the same controls — the mark on the left; on the
// right the health of what the person operates, the decisions waiting on them, the theme and
// language menus, and the session's own actions. It is presentational: the caller owns the state
// (its preferences, its session, its counts) and the words, since each surface speaks its
// reader's language. What only one surface has (the Desk's notices, a sign-in pair, an account
// menu) arrives in a slot; the bar never reads a session or a route.

export type HealthStatus = 'ok' | 'degraded' | 'down';

export interface TopBarHealth {
    readonly status: HealthStatus;
    /** The indicator's words in the reader's language, e.g. "All systems operational". */
    readonly label: string;
}

export interface TopBarPendingDecisions {
    /** How many decisions wait on the person. Nothing renders for 0: the bar is unchanged then. */
    readonly count: number;
    /** The control's accessible name and tooltip, already carrying the EXACT count: the badge shows `99+` above 99. */
    readonly label: string;
    readonly onOpen: () => void;
}

export interface TopBarProps {
    /** The product mark: a logo, a name. */
    readonly brand: React.ReactNode;
    readonly theme: ThemeMenuProps;
    readonly language: LanguageMenuProps;
    readonly health?: TopBarHealth;
    readonly pendingDecisions?: TopBarPendingDecisions;
    /** Surface-specific notices, rendered before the pending decisions' bell. */
    readonly notifications?: React.ReactNode;
    /** The session's own controls (account, sign out, sign in), at the bar's end. */
    readonly session?: React.ReactNode;
    readonly className?: string;
}

const HEALTH_DOT: Record<HealthStatus, string> = {
    ok: 'bg-emerald-500',
    degraded: 'bg-amber-500',
    down: 'bg-destructive',
};

/** A dot coloured by status beside the words that say it; the dot alone never carries the meaning. */
function HealthIndicator({ health }: { readonly health: TopBarHealth }): React.JSX.Element {
    return (
        <div
            role="status"
            data-testid="top-bar-health"
            data-status={health.status}
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-muted-foreground"
        >
            <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', HEALTH_DOT[health.status])} />
            <span className="hidden sm:inline">{health.label}</span>
            <span className="sr-only sm:hidden">{health.label}</span>
        </div>
    );
}

/** The most the badge writes in full: a three-digit count would cover the bell. */
const BADGE_CEILING = 99;

function PendingDecisionsButton({ pending }: { readonly pending: TopBarPendingDecisions }): React.JSX.Element {
    return (
        <button
            type="button"
            data-testid="top-bar-pending-decisions"
            onClick={pending.onOpen}
            aria-label={pending.label}
            title={pending.label}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
            <Bell className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            {/* The badge is decoration: the control's accessible name (`label`) carries the exact count. */}
            <span aria-hidden="true" data-testid="top-bar-pending-count" className="absolute -right-1 -top-1 inline-flex min-w-[0.9rem] items-center justify-center rounded-full bg-primary px-1 text-[0.6rem] font-semibold leading-[0.9rem] text-primary-foreground">
                {pending.count > BADGE_CEILING ? `${BADGE_CEILING}+` : pending.count}
            </span>
        </button>
    );
}

export function TopBar({
    brand, theme, language, health, pendingDecisions, notifications, session, className,
}: TopBarProps): React.JSX.Element {
    return (
        <header
            className={cn(
                'flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-background/80 px-2.5 backdrop-blur-sm supports-backdrop-filter:bg-background/60 sm:px-4',
                className,
            )}
        >
            <div className="min-w-0 truncate whitespace-nowrap text-sm font-semibold tracking-tight">{brand}</div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                {health !== undefined && <HealthIndicator health={health} />}
                {/* An empty slot takes no gap. */}
                <div data-testid="notifications-slot" className="empty:hidden">
                    {notifications}
                    {pendingDecisions !== undefined && pendingDecisions.count > 0 && (
                        <PendingDecisionsButton pending={pendingDecisions} />
                    )}
                </div>
                <ThemeMenu {...theme} />
                <LanguageMenu {...language} />
                {session}
            </div>
        </header>
    );
}
