// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <RedeemCode> — set a password with a credential code (ADR-0147 phase 2b), on a tenant's sign-in
// pages (ADR-0148): an invitation sets the first one, an admin-issued reset replaces it, and the page
// cannot tell which and need not. The person types the code they were handed: no URL ever carries
// it. Every refusal of the code is one answer.
//
// ADR-0148 D7 (D-13) — an invitation may instead be redeemed by linking an upstream identity: under
// the password form, one button per upstream. The provider checks the code before the person leaves,
// and a code that replaces a password is redeemed only with a new one, which the page then says.

import * as React from 'react';
import { SignInRefusal, type SignInTransport, type UpstreamOption } from '../sign-in-transport.js';
import { fill, resolveMessages, MIN_PASSWORD_LENGTH, type AuthMessages } from '../messages.js';
import { AuthButton, AuthDivider, AuthError, AuthField, AuthForm } from './auth-form.js';
import { UpstreamMark } from './upstream-mark.js';

export interface RedeemCodeProps {
    readonly transport: Pick<SignInTransport, 'redeem' | 'redeemWithUpstream'>;
    /** The person, when the link named them (`login_hint`); absent, they type their account. */
    readonly name?: string;
    /** The upstreams an invitation may be redeemed through instead of a password; absent or empty, none. */
    readonly upstreams?: ReadonlyArray<UpstreamOption>;
    readonly messages?: Partial<AuthMessages>;
}

export function RedeemCode({ transport, name: named, upstreams = [], messages }: RedeemCodeProps): React.JSX.Element {
    const copy = resolveMessages(messages);

    const [name, setName] = React.useState(named ?? '');
    const [code, setCode] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [confirmation, setConfirmation] = React.useState('');
    const [submitting, setSubmitting] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    /** What the page says when a redemption — by password or by upstream — is refused. */
    const refusalOf = (err: unknown): string => {
        const refused = err instanceof SignInRefusal ? err.code : 'unavailable';
        return refused === 'invalid_code' ? copy.redeemError
            : refused === 'invalid_password' ? copy.passwordTooShort
                : refused === 'passwords_differ' ? copy.passwordMismatch
                    : refused === 'reset_needs_password' ? copy.resetNeedsPassword
                        : refused === 'upstream_unavailable' ? copy.upstreamUnavailable
                            : refused === 'expired' ? copy.signInExpired
                                : copy.genericError;
    };

    const onSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (submitting) return;
        setError(null);
        if (name.trim() === '' || code.trim() === '') {
            setError(copy.redeemError);
            return;
        }
        if (password.length < MIN_PASSWORD_LENGTH) {
            setError(copy.passwordTooShort);
            return;
        }
        if (password !== confirmation) {
            setError(copy.passwordMismatch);
            return;
        }
        setSubmitting(true);
        try {
            await transport.redeem({ name: name.trim(), code: code.trim(), password, passwordConfirmation: confirmation });
        } catch (err) {
            setError(refusalOf(err));
            setSubmitting(false);
        }
    };

    // The code is checked before the person is sent to the upstream; on success the browser is gone.
    const withUpstream = async (upstream: string): Promise<void> => {
        if (submitting) return;
        setError(null);
        if (name.trim() === '' || code.trim() === '') {
            setError(copy.redeemError);
            return;
        }
        setSubmitting(true);
        try {
            await transport.redeemWithUpstream({ name: name.trim(), code: code.trim(), upstream });
        } catch (err) {
            setError(refusalOf(err));
            setSubmitting(false);
        }
    };

    return (
        <AuthForm onSubmit={(event) => { void onSubmit(event); }}>
            <AuthField
                id="zarel-redeem-name"
                label={copy.redeemIdentityLabel}
                name="name"
                autoComplete="username"
                value={name}
                onChange={(e) => setName(e.target.value)}
                readOnly={named !== undefined}
                disabled={submitting}
            />
            <AuthField
                id="zarel-redeem-code"
                label={copy.redeemCodeLabel}
                name="code"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={submitting}
            />
            {upstreams.length > 0 && (
                <div className="flex flex-col gap-3">
                    <p className="text-sm text-muted-foreground">{copy.redeemWithUpstreamIntro}</p>
                    {upstreams.map((u) => (
                        <AuthButton key={u.name} type="button" variant="outline" className="gap-2" disabled={submitting} onClick={() => { void withUpstream(u.name); }}>
                            <UpstreamMark kind={u.kind} />
                            {fill(copy.upstreamContinue, { label: u.label })}
                        </AuthButton>
                    ))}
                    <AuthDivider label={copy.orDivider} />
                </div>
            )}
            <AuthField
                id="zarel-redeem-password"
                label={copy.passwordLabel}
                hint={copy.passwordHint}
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
            />
            <AuthField
                id="zarel-redeem-password-confirmation"
                label={copy.passwordConfirmationLabel}
                name="password_confirmation"
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                disabled={submitting}
            />
            {error !== null && <AuthError>{error}</AuthError>}
            <AuthButton type="submit" disabled={submitting}>
                {submitting ? copy.redeemSubmittingLabel : copy.redeemSubmitLabel}
            </AuthButton>
        </AuthForm>
    );
}
