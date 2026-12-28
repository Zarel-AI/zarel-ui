// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <Login>: smart-identifier + password sign-in, on a tenant's sign-in pages (ADR-0148 D6).
//
// Renders over injected @zarel-ai/react primitives (no bundled UI); the page's transport signs the
// person in and moves the browser on. The component owns only form state and the opaque error.

import * as React from 'react';
import { SignInRefusal, type SignInTransport } from '../sign-in-transport.js';
import { resolveMessages, type AuthMessages } from '../messages.js';
import { lockedMessage } from './locked-message.js';
import { AuthButton, AuthError, AuthField, AuthForm } from './auth-form.js';

export interface LoginProps {
    readonly transport: Pick<SignInTransport, 'signIn'>;
    /** The identifier the client asked for (`login_hint`), filled in. */
    readonly identifier?: string;
    /** Per-locale copy overrides (English defaults otherwise). */
    readonly messages?: Partial<AuthMessages>;
    /** Beside the password's label: the page's way to recover access, where it offers one. */
    readonly passwordAside?: React.ReactNode;
}

export function Login({ transport, identifier: hinted, messages, passwordAside }: LoginProps): React.JSX.Element {
    const copy = resolveMessages(messages);

    const [identifier, setIdentifier] = React.useState(hinted ?? '');
    const [password, setPassword] = React.useState('');
    const [submitting, setSubmitting] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const onSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (submitting) return;
        setError(null);
        // An empty field cannot be anyone: refused here as the server would, without asking it.
        if (identifier.trim() === '' || password === '') {
            setError(copy.invalidCredentials);
            return;
        }
        setSubmitting(true);
        try {
            await transport.signIn({ identifier, password });
        } catch (err) {
            // Only a refusal of WHO the person is reads as wrong credentials; a server that is down
            // or failed is said to have failed, so nobody retypes a correct password at an outage.
            const code = err instanceof SignInRefusal ? err.code : 'unavailable';
            setError(code === 'invalid_credentials' ? copy.invalidCredentials
                : code === 'identifier_locked' ? lockedMessage(copy, err instanceof SignInRefusal ? err.retryAfterSeconds : undefined)
                    : code === 'expired' ? copy.signInExpired : copy.genericError);
            setSubmitting(false);
        }
    };

    return (
        <AuthForm onSubmit={(event) => { void onSubmit(event); }}>
            <AuthField
                id="zarel-auth-identifier"
                label={copy.identifierLabel}
                name="identifier"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={submitting}
            />
            <AuthField
                id="zarel-auth-password"
                label={copy.passwordLabel}
                aside={passwordAside}
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
            />
            {error !== null && <AuthError>{error}</AuthError>}
            <AuthButton type="submit" disabled={submitting}>
                {submitting ? copy.submittingLabel : copy.submitLabel}
            </AuthButton>
        </AuthForm>
    );
}
