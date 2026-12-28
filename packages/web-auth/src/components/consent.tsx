// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <Consent> — the consent page of a tenant's identity provider.
//
// Two kinds of client end their authorization here: the CLI on every device sign-in — the explicit
// confirmation that names the CLI, the application and the person, so a code someone else started
// is not approved by mistake — and an external (MCP) client the person has not allowed yet, which
// will act as them with their tools. The page states who asks, for which application, and who is
// signed in; the person allows it or not.

import * as React from 'react';
import { usePrimitives } from '@zarel-ai/react';
import { fill, resolveMessages, type AuthMessages } from '../messages.js';
import { AuthError } from './auth-form.js';

/** Who is asking, as the provider names it. */
export type ConsentClient =
    | { readonly kind: 'cli' }
    | { readonly kind: 'external'; readonly name: string; readonly uri: string | null };

export interface ConsentProps {
    readonly client: ConsentClient;
    /** The person who signed in and is asked. */
    readonly person: string;
    /** The application, in the page's language. */
    readonly application: string;
    /** Sends the person's answer; resolves once the page is on its way. */
    readonly answer: (allow: boolean) => Promise<void>;
    readonly messages?: Partial<AuthMessages>;
}

export function Consent({ client, person, application, answer, messages }: ConsentProps): React.JSX.Element {
    const { Button } = usePrimitives();
    const copy = resolveMessages(messages);
    const [sending, setSending] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const send = (allow: boolean): void => {
        if (sending) return;
        setSending(true);
        setError(null);
        answer(allow).catch(() => {
            setSending(false);
            setError(copy.genericError);
        });
    };

    return (
        <div className="flex flex-col gap-4">
            <p>
                {client.kind === 'cli'
                    ? fill(copy.consentCli, { application })
                    : fill(copy.consentExternal, { client: client.name, application })}
            </p>
            <p className="text-sm text-muted-foreground">{fill(copy.consentSignedInAs, { person })}</p>
            {client.kind === 'external' && <p className="text-sm text-muted-foreground">{copy.consentExternalRevocable}</p>}
            {error !== null && <AuthError>{error}</AuthError>}
            <div className="flex gap-2">
                <Button type="button" onClick={() => send(true)} disabled={sending}>{copy.consentAllow}</Button>
                <Button type="button" variant="outline" onClick={() => send(false)} disabled={sending}>{copy.consentDeny}</Button>
            </div>
        </div>
    );
}
