// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <Register>: a person registers themselves, on a tenant's sign-in pages (ADR-0148 decision C).
//
// Renders the tenant's registration form — the self-creatable `users` fields, labelled in the
// page's language, as the identity provider answered them — over @zarel-ai/react primitives. It
// does NOT use <EntityForm>: that is catalog-driven and needs an authenticated read, which a
// person registering cannot make. Server-side, the tenant's contract still decides what is valid.
//
// Under the form, the tenant's agreement — its terms and privacy policy — when the tenant declares
// where they are; the pages never name anyone else's.
//
// ADR-0148 D7 — when an upstream identity provider sent the person here for an identity this
// application has no account for, the same form registers them with NO password: what the upstream
// reported prefills the fields it fits, and the record is created with its link.

import * as React from 'react';
import { usePrimitives } from '@zarel-ai/react';
import { SignInRefusal, type RegistrationFieldDef, type SignInTransport, type UpstreamPrefill } from '../sign-in-transport';
import { fill, resolveMessages, MIN_PASSWORD_LENGTH, type AuthMessages } from '../messages';

/** The most bytes a password may have: the one hasher reads no further (ADR-0147 D4). */
const MAX_PASSWORD_BYTES = 72;

export interface RegistrationAgreement {
    readonly termsUrl: string | null;
    readonly privacyUrl: string | null;
}

/** A registration an upstream sent the person to: its name in the page's language, and what it reported. */
export interface UpstreamRegistration {
    readonly label: string;
    readonly prefill: UpstreamPrefill;
}

export interface RegisterProps {
    readonly transport: Pick<SignInTransport, 'register' | 'registerWithUpstream'>;
    readonly fields: ReadonlyArray<RegistrationFieldDef>;
    /** Where the tenant's terms and privacy policy are; absent or empty, no agreement line. */
    readonly agreement?: RegistrationAgreement;
    /** Present, the person registers through this upstream: no password, the fields prefilled. */
    readonly upstream?: UpstreamRegistration;
    readonly messages?: Partial<AuthMessages>;
}

/**
 * The values an upstream's report fills in: the field named `name` (the record's name) with the
 * upstream's username, else its email; a field named `email` with its email. Only fields the form has.
 */
function prefilled(fields: ReadonlyArray<RegistrationFieldDef>, prefill: UpstreamPrefill): Record<string, string> {
    const offered = new Map([['name', prefill.preferredUsername ?? prefill.email], ['email', prefill.email]]);
    const values: Record<string, string> = {};
    for (const f of fields) {
        const value = offered.get(f.name);
        if (value !== undefined) values[f.name] = value;
    }
    return values;
}

function Agreement({ agreement, copy }: { agreement: RegistrationAgreement; copy: AuthMessages }): React.JSX.Element | null {
    const links = [
        agreement.termsUrl === null ? null : <a key="terms" href={agreement.termsUrl} target="_blank" rel="noopener noreferrer" className="underline">{copy.termsOfService}</a>,
        agreement.privacyUrl === null ? null : <a key="privacy" href={agreement.privacyUrl} target="_blank" rel="noopener noreferrer" className="underline">{copy.privacyPolicy}</a>,
    ].filter((l) => l !== null);
    if (links.length === 0) return null;
    return (
        <p className="text-xs text-muted-foreground">
            {copy.registerAgreementPrefix} {links[0]}{links.length === 2 ? <> {copy.agreementAnd} {links[1]}</> : null}.
        </p>
    );
}

export function Register({ transport, fields, agreement, upstream, messages }: RegisterProps): React.JSX.Element {
    const { Input, Button, Label } = usePrimitives();
    const copy = resolveMessages(messages);

    const [values, setValues] = React.useState<Record<string, string>>(() => (upstream === undefined ? {} : prefilled(fields, upstream.prefill)));
    const [password, setPassword] = React.useState('');
    const [confirmation, setConfirmation] = React.useState('');
    const [submitting, setSubmitting] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const [badField, setBadField] = React.useState<string | null>(null);

    const onSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (submitting) return;
        setError(null);
        setBadField(null);
        if (upstream === undefined) {
            if (password.length < MIN_PASSWORD_LENGTH) {
                setError(copy.passwordTooShort);
                return;
            }
            if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
                setError(copy.passwordTooLong);
                return;
            }
            if (password !== confirmation) {
                setError(copy.passwordMismatch);
                return;
            }
        }
        // A field left empty is not sent: `field: ''` is a value the contract would judge.
        const filled: Record<string, string> = {};
        for (const [key, value] of Object.entries(values)) {
            if (value !== '') filled[key] = value;
        }
        setSubmitting(true);
        try {
            if (upstream === undefined) await transport.register({ fields: filled, password, passwordConfirmation: confirmation });
            else await transport.registerWithUpstream({ fields: filled });
        } catch (err) {
            const refusal = err instanceof SignInRefusal ? err : new SignInRefusal('unavailable');
            if ((refusal.code === 'name_taken' || refusal.code === 'invalid_fields') && refusal.field !== undefined) setBadField(refusal.field);
            setError(
                refusal.code === 'name_taken' ? copy.registrationConflict
                    : refusal.code === 'invalid_fields' ? copy.fieldInvalid
                        : refusal.code === 'registration_disabled' ? copy.registrationDisabled
                            : refusal.code === 'already_linked' ? copy.upstreamAlreadyLinked
                                // The upstream round trip's ten minutes passed: start again from the application.
                                : refusal.code === 'upstream_expired' ? copy.upstreamExpired
                                    : refusal.code === 'invalid_password' ? copy.passwordTooShort
                                        : refusal.code === 'passwords_differ' ? copy.passwordMismatch
                                            : refusal.code === 'expired' ? copy.signInExpired
                                                : copy.genericError,
            );
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={(event) => { void onSubmit(event); }} noValidate>
            {upstream !== undefined && <p>{fill(copy.registerWithUpstream, { label: upstream.label })}</p>}
            {fields.map((f) => (
                <React.Fragment key={f.name}>
                    <Label htmlFor={`zarel-reg-${f.name}`}>{f.label}</Label>
                    <Input
                        id={`zarel-reg-${f.name}`}
                        name={f.name}
                        required={f.required}
                        aria-invalid={badField === f.name}
                        value={(Object.prototype.hasOwnProperty.call(values, f.name) ? values[f.name] : undefined) ?? ''}
                        onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                        disabled={submitting}
                    />
                </React.Fragment>
            ))}
            {upstream === undefined && (
                <>
                    <Label htmlFor="zarel-reg-password">{copy.passwordLabel}</Label>
                    <Input
                        id="zarel-reg-password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={submitting}
                    />
                    <p id="zarel-reg-password-hint">{copy.passwordHint}</p>
                    <Label htmlFor="zarel-reg-password-confirmation">{copy.passwordConfirmationLabel}</Label>
                    <Input
                        id="zarel-reg-password-confirmation"
                        name="password_confirmation"
                        type="password"
                        autoComplete="new-password"
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        disabled={submitting}
                    />
                </>
            )}
            {error !== null && <p role="alert">{badField === null ? error : `${fields.find((f) => f.name === badField)?.label ?? badField}: ${error}`}</p>}
            {agreement !== undefined && <Agreement agreement={agreement} copy={copy} />}
            <Button type="submit" disabled={submitting}>
                {submitting ? copy.registerSubmittingLabel : copy.registerSubmitLabel}
            </Button>
        </form>
    );
}
