// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — internal layout (NOT exported). Born I5-contained: a single flex
// column bounded to its parent, the history pane is the ONLY internal scroller
// (overflow-y-auto), the composer is pinned below it. The component never relies
// on the page to absorb its overflow (QI-006).

import { useLayoutEffect, useRef } from 'react';
import { cn } from '../lib/cn.js';
import { useI18n } from '../i18n/use-i18n.js';
import { useConversation } from './use-conversation.js';
import { MessageList } from './message-list.js';
import { Composer } from './composer.js';
import { ChangesetRegion } from './changeset-region.js';
import { ConfirmationRegion } from './confirmation-region.js';
import { ConnectionRegion } from './connection-region.js';

export interface DefaultConversationLayoutProps {
    className?: string;
}

/** How close to the end of the history a reader still counts as reading the end, in pixels. */
const AT_THE_END = 48;

export function DefaultConversationLayout({ className }: DefaultConversationLayoutProps): React.JSX.Element {
    const { t } = useI18n();
    const { status, turns, pendingConfirmation, connectionsRequired, activeChangesetId } = useConversation();

    // The history follows its end: a new turn, or a region that takes height below it, would
    // otherwise leave the newest turn out of view, on a phone after the second exchange. A reader
    // who scrolled up to read an earlier turn is left where they are.
    const history = useRef<HTMLDivElement>(null);
    const followsTheEnd = useRef(true);
    useLayoutEffect(() => {
        const pane = history.current;
        if (pane !== null && followsTheEnd.current) pane.scrollTop = pane.scrollHeight;
    }, [status, turns, pendingConfirmation, connectionsRequired, activeChangesetId]);

    return (
        <div
            data-testid="conversation-root"
            className={cn('flex h-full min-h-0 flex-col overflow-hidden', className)}
        >
            <div
                ref={history}
                data-testid="conversation-history"
                className="min-h-0 flex-1 overflow-y-auto"
                onScroll={(event) => {
                    const pane = event.currentTarget;
                    followsTheEnd.current = pane.scrollHeight - pane.scrollTop - pane.clientHeight <= AT_THE_END;
                }}
            >
                {status === 'loading' ? (
                    <p className="p-4 text-sm text-muted-foreground">{t('conversation.loading')}</p>
                ) : (
                    <MessageList turns={turns} />
                )}
            </div>
            {/* Spec 3 — pinned changeset region (self-hides when no pending changeset). */}
            <ChangesetRegion />
            {/* The contract-required confirmation (self-hides when none is pending). */}
            <ConfirmationRegion />
            {/* A person-run server the person must connect to (self-hides when none). */}
            <ConnectionRegion />
            <Composer />
        </div>
    );
}
