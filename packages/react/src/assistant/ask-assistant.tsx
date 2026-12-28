// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `<AskAssistant>`: a button with the assistant's icon that opens a box holding a suggested instruction, which the
 * person edits, and Send and Cancel. Send opens a NEW assistant session, sends the text as its first message and hands the
 * session's key to `onStarted`, so the host can take the person to that conversation.
 *
 * Two steps can fail, and the person must lose neither the words they wrote nor leave a session behind per attempt:
 *   · the session is opened once. A send that fails keeps the session it opened, and the next Send sends to it instead of
 *     opening another one that would stay empty;
 *   · the text is the person's until a start succeeds: a failure, a Cancel or a closed box keep it.
 * A failure of either step is shown in the component itself.
 */

import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { usePrimitives } from '../provider/index.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { useI18n } from '../i18n/use-i18n.js';
import { requireDefaultAskAssistantFetcher } from './ask-assistant-fetcher.js';

export interface AskAssistantProps {
    /** The suggested instruction the box opens with; the person may edit it. Never sent unless they press Send. */
    readonly prompt: string;
    /** Called once the first message is kept, with the new session's key. */
    readonly onStarted: (sessionKey: string) => void;
    readonly className?: string;
}

/** 64 lowercase hex characters: the shape the API takes an idempotency key in. */
function newIdempotencyKey(): string {
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** What an attempt series holds between presses of Send: the session it opened, and the key of the message it sent. */
interface Attempt {
    sessionKey: string | undefined;
    message: string | undefined;
    idempotencyKey: string | undefined;
}

const FRESH: Attempt = { sessionKey: undefined, message: undefined, idempotencyKey: undefined };

export function AskAssistant({ prompt, onStarted, className }: AskAssistantProps): React.JSX.Element {
    const { Button, Textarea } = usePrimitives();
    const { t } = useI18n();
    const [open, setOpen] = React.useState(false);
    // What the person typed; null while they have not touched the suggestion, so a new `prompt` replaces it.
    const [edited, setEdited] = React.useState<string | null>(null);
    const [sending, setSending] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const attempt = React.useRef<Attempt>({ ...FRESH });
    const text = edited ?? prompt;
    const canSend = !sending && text.trim().length > 0;

    const send = async (): Promise<void> => {
        if (!canSend) return;
        setSending(true);
        setError(null);
        try {
            const fetcher = requireDefaultAskAssistantFetcher();
            const a = attempt.current;
            // The session is opened once per start: a retry after a failed send reuses it.
            if (a.sessionKey === undefined) {
                a.sessionKey = (await fetcher.createSession()).sessionKey;
            }
            // The same text is the same message, so its retry carries the same key; other words are a new message.
            if (a.message !== text || a.idempotencyKey === undefined) {
                a.message = text;
                a.idempotencyKey = newIdempotencyKey();
            }
            await fetcher.send({ sessionKey: a.sessionKey, message: text, idempotencyKey: a.idempotencyKey });
            const started = a.sessionKey;
            attempt.current = { ...FRESH };
            setEdited(null);
            setOpen(false);
            onStarted(started);
        } catch (err) {
            setError(`${t('assistant.ask.errorPrefix')}${thrownTextOf(err)}`);
        } finally {
            setSending(false);
        }
    };

    if (!open) {
        return (
            <Button type="button" variant="outline" className={className} onClick={() => setOpen(true)} data-testid="ask-assistant-open">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" className="mr-2">
                    <path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z" />
                </svg>
                {t('assistant.ask.open')}
            </Button>
        );
    }

    return (
        <div className={className ? `flex flex-col gap-2 ${className}` : 'flex flex-col gap-2'} data-testid="ask-assistant">
            <Textarea
                value={text}
                onChange={(e) => setEdited(e.target.value)}
                aria-label={t('assistant.ask.promptLabel')}
                disabled={sending}
                rows={4}
                className="w-full resize-none"
            />
            {error !== null && <InlineAlert>{error}</InlineAlert>}
            <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={sending}>{t('assistant.ask.cancel')}</Button>
                <Button type="button" onClick={() => { void send(); }} disabled={!canSend}>
                    {sending ? t('assistant.ask.sending') : t('assistant.ask.send')}
                </Button>
            </div>
        </div>
    );
}
