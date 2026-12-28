// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <UpstreamChoices>: one button per upstream identity provider the application offers (ADR-0148 D7,
// D8), named in the page's language and in the order the provider gave — the installation's first.
// Choosing one starts the round trip; the page's transport moves the browser to the upstream. With no
// upstream offered, it renders nothing.

import * as React from 'react';
import { SignInRefusal, type SignInTransport, type UpstreamOption } from '../sign-in-transport.js';
import { fill, resolveMessages, type AuthMessages } from '../messages.js';
import { AuthButton, AuthError } from './auth-form.js';
import { UpstreamMark } from './upstream-mark.js';

export interface UpstreamChoicesProps {
    readonly transport: Pick<SignInTransport, 'upstream'>;
    readonly upstreams: ReadonlyArray<UpstreamOption>;
    readonly messages?: Partial<AuthMessages>;
}

export function UpstreamChoices({ transport, upstreams, messages }: UpstreamChoicesProps): React.JSX.Element | null {
    const copy = resolveMessages(messages);
    const [starting, setStarting] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    if (upstreams.length === 0) return null;

    const choose = async (name: string): Promise<void> => {
        if (starting) return;
        setError(null);
        setStarting(true);
        try {
            await transport.upstream(name);
        } catch (err) {
            const code = err instanceof SignInRefusal ? err.code : 'unavailable';
            setError(code === 'upstream_unavailable' ? copy.upstreamUnavailable
                : code === 'expired' ? copy.signInExpired : copy.genericError);
            setStarting(false);
        }
    };

    return (
        <div className="flex flex-col gap-3">
            {upstreams.map((u) => (
                <AuthButton key={u.name} type="button" variant="outline" className="gap-2" disabled={starting} onClick={() => { void choose(u.name); }}>
                    <UpstreamMark kind={u.kind} />
                    {fill(copy.upstreamContinue, { label: u.label })}
                </AuthButton>
            ))}
            {error !== null && <AuthError>{error}</AuthError>}
        </div>
    );
}
