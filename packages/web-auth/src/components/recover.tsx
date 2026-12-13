// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <Recover> — recovering access on a tenant's sign-in pages (ADR-0148 D6). First the person says
// what they sign in with and asks for a code; the page then says the same thing whoever asked — a
// code is on its way IF the account has a recovery method — and asks for the code and a new
// password. The code is typed: no link ever carries one.

import * as React from 'react';
import { usePrimitives } from '@zarel-ai/react';
import { SignInRefusal, type SignInTransport } from '../sign-in-transport';
import { resolveMessages, MIN_PASSWORD_LENGTH, type AuthMessages } from '../messages';

export interface RecoverProps {
    readonly transport: Pick<SignInTransport, 'recover' | 'recoverRedeem'>;
    /** What the person was signing in with, when the page knows it. */
    readonly identifier?: string;
    readonly messages?: Partial<AuthMessages>;
}

export function Recover({ transport, identifier: known, messages }: RecoverProps): React.JSX.Element {
    const { Input, Button, Label } = usePrimitives();
    const copy = resolveMessages(messages);
    const [identifier, setIdentifier] = React.useState(known ?? '');
    const [asked, setAsked] = React.useState(false);
    const [code, setCode] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [confirmation, setConfirmation] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const failure = (err: unknown): string => {
        const refused = err instanceof SignInRefusal ? err.code : 'unavailable';
        return refused === 'invalid_code' ? copy.redeemError
            : refused === 'invalid_password' ? copy.passwordTooShort
                : refused === 'passwords_differ' ? copy.passwordMismatch
                    : refused === 'recovery_disabled' ? copy.recoverDisabled
                        : refused === 'expired' ? copy.signInExpired
                            : copy.genericError;
    };

    const ask = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (busy || identifier.trim() === '') return;
        setError(null);
        setBusy(true);
        try {
            await transport.recover(identifier.trim());
            setAsked(true);
        } catch (err) {
            setError(failure(err));
        } finally {
            setBusy(false);
        }
    };

    const redeem = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (busy) return;
        setError(null);
        if (code.trim() === '') { setError(copy.redeemError); return; }
        if (password.length < MIN_PASSWORD_LENGTH) { setError(copy.passwordTooShort); return; }
        if (password !== confirmation) { setError(copy.passwordMismatch); return; }
        setBusy(true);
        try {
            await transport.recoverRedeem({ identifier: identifier.trim(), code: code.trim(), password, passwordConfirmation: confirmation });
        } catch (err) {
            setError(failure(err));
            setBusy(false);
        }
    };

    if (!asked) {
        return (
            <form onSubmit={(event) => { void ask(event); }} noValidate>
                <p>{copy.recoverIntro}</p>
                <Label htmlFor="zarel-recover-identifier">{copy.identifierLabel}</Label>
                <Input id="zarel-recover-identifier" name="identifier" autoComplete="username" value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)} disabled={busy} />
                {error !== null && <p role="alert">{error}</p>}
                <Button type="submit" disabled={busy}>{busy ? copy.recoverSubmittingLabel : copy.recoverSubmitLabel}</Button>
            </form>
        );
    }

    return (
        <form onSubmit={(event) => { void redeem(event); }} noValidate>
            <p role="status">{copy.recoverSent}</p>
            <Label htmlFor="zarel-recover-code">{copy.redeemCodeLabel}</Label>
            <Input id="zarel-recover-code" name="code" autoComplete="one-time-code" value={code}
                onChange={(e) => setCode(e.target.value)} disabled={busy} />
            <Label htmlFor="zarel-recover-password">{copy.newPasswordLabel}</Label>
            <Input id="zarel-recover-password" name="password" type="password" autoComplete="new-password" value={password}
                onChange={(e) => setPassword(e.target.value)} disabled={busy} />
            <p>{copy.passwordHint}</p>
            <Label htmlFor="zarel-recover-password-confirmation">{copy.passwordConfirmationLabel}</Label>
            <Input id="zarel-recover-password-confirmation" name="password_confirmation" type="password" autoComplete="new-password"
                value={confirmation} onChange={(e) => setConfirmation(e.target.value)} disabled={busy} />
            {error !== null && <p role="alert">{error}</p>}
            <Button type="submit" disabled={busy}>{busy ? copy.redeemSubmittingLabel : copy.recoverRedeemSubmitLabel}</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => { setAsked(false); setCode(''); }}>{copy.recoverAgain}</Button>
        </form>
    );
}
