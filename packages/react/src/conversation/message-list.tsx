// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — renders the ordered conversation. Role-styled turns; a refusal
// arrives as an ordinary assistant turn (the provider already mapped it from the
// send response). Error turns are visually distinct but inert; one carrying a
// `requestId` — the generic-message case, where the text says nothing actionable —
// prints it beneath as the operator's correlation handle.
//
// An assistant turn is the model's Markdown and renders formatted: `**Account #6**` was
// shown with its asterisks. It renders as UNTRUSTED text — no image, no link — because a model's
// words can carry a prompt injection's. A person's own turn and an error turn stay plain text: an
// error turn's words are as often a server's refusal or the library's own message as the model's,
// and those are shown exactly as written.

import { cn } from '../lib/cn.js';
import { useI18n } from '../i18n/use-i18n.js';
import { MarkdownText } from '../primitives/types/markdown-text.js';
import type { ConversationTurnView } from './types.js';

const BUBBLE = 'max-w-[80%] wrap-break-word rounded-lg px-3 py-2 text-sm';

/**
 * What the reset strips from rendered Markdown: block spacing, list markers, heading weight. A
 * reply's single line break is kept (`pre-line` on a paragraph and a tight list's item): a guard's
 * confirmation prompts and a `Name: …` / `Status: …` reply are written one per line, and Markdown
 * alone joins them. A code block scrolls inside the bubble instead of widening the history.
 */
const MARKDOWN_BODY = cn(
    '[&_p]:my-1 [&_p]:whitespace-pre-line [&_p:first-child]:mt-0 [&_p:last-child]:mb-0',
    // A loose list's item wraps its text in a paragraph, with a line break before it that
    // `pre-line` would show as an empty line: only a tight list's item, holding its text bare,
    // keeps its breaks itself.
    '[&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5',
    '[&_li:not(:has(>p))]:whitespace-pre-line',
    '[&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_strong]:font-semibold',
    '[&_code]:font-mono [&_pre]:my-1 [&_pre]:overflow-x-auto [&_pre]:whitespace-pre',
);

export interface MessageListProps {
    turns: ReadonlyArray<ConversationTurnView>;
}

export function MessageList({ turns }: MessageListProps): React.JSX.Element {
    const { t } = useI18n();

    if (turns.length === 0) {
        return (
            <p className="p-4 text-sm text-muted-foreground" data-testid="conversation-empty">
                {t('conversation.emptyHistory')}
            </p>
        );
    }

    return (
        <ul className="flex flex-col gap-3 p-4" data-testid="conversation-turns">
            {turns.map((turn) => {
                const isUser = turn.role === 'user';
                const isMarkdown = turn.role === 'assistant' && !turn.error;
                const label =
                    turn.role === 'user'
                        ? t('conversation.roleUser')
                        : turn.role === 'assistant'
                            ? t('conversation.roleAssistant')
                            : '';
                return (
                    <li
                        key={turn.turnNumber}
                        data-role={turn.role}
                        data-error={turn.error ? 'true' : undefined}
                        className={cn('flex flex-col gap-1', isUser ? 'items-end' : 'items-start')}
                    >
                        {label ? <span className="text-xs font-medium text-muted-foreground">{label}</span> : null}
                        {isMarkdown ? (
                            <div
                                data-testid={`conversation-markdown-${turn.turnNumber}`}
                                className={cn(BUBBLE, MARKDOWN_BODY, 'bg-muted text-foreground')}
                            >
                                <MarkdownText text={turn.content} untrusted />
                            </div>
                        ) : (
                            <div
                                className={cn(
                                    BUBBLE,
                                    'whitespace-pre-wrap',
                                    isUser ? 'bg-primary text-primary-foreground' : 'bg-destructive/10 text-destructive',
                                )}
                            >
                                {turn.content}
                            </div>
                        )}
                        {turn.requestId ? (
                            <span
                                className="text-xs text-muted-foreground"
                                data-testid={`conversation-request-id-${turn.turnNumber}`}
                            >
                                {t('conversation.errorRequestId', { id: turn.requestId })}
                            </span>
                        ) : null}
                    </li>
                );
            })}
        </ul>
    );
}
