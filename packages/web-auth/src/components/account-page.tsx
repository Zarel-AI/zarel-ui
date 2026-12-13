// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <AccountPage> — a signed-in person's own identity on a tenant (ADR-0148 D6): the ways they can
// recover access, their password, and where they are signed in. It shows the tenant and names no one
// else; a person goes back only to the surface they came from, one of the tenant's own.
//
// ADR-0148 D7 — and the accounts linked to it: each upstream the application offers, linked since
// when or not, linked or removed with a fresh proof. A person with no password signs in through their
// links alone, so they are offered no password change and no recovery method, and prove themselves
// again through one of their links before linking or removing one.

import * as React from 'react';
import { usePrimitives } from '@zarel-ai/react';
import { AccountRefusal, type AccountApi, type AccountConsent, type AccountMe, type AccountMethod, type AccountSessionView, type AccountUpstream } from '../account-api';
import { fill, resolveMessages, MIN_PASSWORD_LENGTH, type AuthMessages } from '../messages';
import { lockedMessage } from './locked-message';
import { accountUpstreamNoticeOf } from './upstream-notice';

export interface AccountPageProps {
    readonly api: AccountApi;
    readonly me: AccountMe;
    readonly messages?: Partial<AuthMessages>;
    /** This session ended — every session, or the one a removed link had opened: the host shows the signed-out state. */
    readonly onSignedOut: () => void;
    /**
     * Moves the browser to an upstream, to link it or to prove the person again. The page passes it
     * only what `api.linkUpstream` / `api.reauthUpstream` resolved to — the API's implementation is
     * what vets that URL — so the component holds no navigation of its own and the host decides how
     * a navigation happens.
     */
    readonly navigate: (url: string) => void;
    /** The `?upstream=` code the provider sent the person back to this page with, or null. */
    readonly upstreamNotice: string | null;
}

const codeOf = (err: unknown): string => (err instanceof AccountRefusal ? err.code : 'unavailable');

function RecoveryMethods({ api, me, copy }: { api: AccountApi; me: AccountMe; copy: AuthMessages }): React.JSX.Element {
    const { Input, Button, Label } = usePrimitives();
    const [methods, setMethods] = React.useState<readonly AccountMethod[] | null>(null);
    const [address, setAddress] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [codes, setCodes] = React.useState<Record<number, string>>({});
    const [error, setError] = React.useState<string | null>(null);
    const [busy, setBusy] = React.useState(false);

    const reload = React.useCallback(async () => {
        try { setMethods(await api.methods()); } catch { setError(copy.genericError); }
    }, [api, copy]);
    React.useEffect(() => { void reload(); }, [reload]);

    const act = async (run: () => Promise<void>, refusal: Record<string, string> = {}): Promise<void> => {
        setBusy(true);
        setError(null);
        try {
            await run();
            await reload();
        } catch (err) {
            setError((Object.prototype.hasOwnProperty.call(refusal, codeOf(err)) ? refusal[codeOf(err)] : undefined) ?? copy.genericError);
        } finally {
            setBusy(false);
        }
    };

    // The refusals of the fresh proof a write of a way in asks.
    const proofRefusals = { invalid_credentials: copy.wrongCurrentPassword, identifier_locked: lockedMessage(copy, undefined) };

    if (!me.recovery.enabled) return <p>{copy.recoveryNotOffered}</p>;
    return (
        <div>
            <p>{copy.recoveryIntro}</p>
            {/* Adding or removing a way to recover the account asks the current password: each is a way in. */}
            <Label htmlFor="zarel-recovery-password">{copy.addMethodPasswordLabel}</Label>
            <Input id="zarel-recovery-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
            {methods !== null && methods.length === 0 && <p>{copy.recoveryNone}</p>}
            <ul>
                {(methods ?? []).map((m) => (
                    <li key={m.id} data-testid="recovery-method">
                        <span>{m.hint}</span> · <span>{m.verified ? copy.methodVerified : copy.methodPending}</span>
                        {!m.verified && (
                            <form onSubmit={(e) => { e.preventDefault(); void act(() => api.verifyMethod(m.id, (codes[m.id] ?? '').trim()), { invalid_code: copy.verifyError }); }} noValidate>
                                <Label htmlFor={`zarel-verify-${m.id}`}>{copy.verifyCodeLabel}</Label>
                                <Input id={`zarel-verify-${m.id}`} autoComplete="one-time-code" value={codes[m.id] ?? ''}
                                    onChange={(e) => setCodes({ ...codes, [m.id]: e.target.value })} disabled={busy} />
                                <Button type="submit" disabled={busy}>{copy.verifyLabel}</Button>
                                <Button type="button" variant="ghost" disabled={busy} onClick={() => { void act(() => api.resendCode(m.id), { too_many_codes: copy.tooManyCodes }); }}>{copy.resendLabel}</Button>
                            </form>
                        )}
                        <Button type="button" variant="ghost" disabled={busy || password === ''}
                            onClick={() => { void act(async () => { await api.removeMethod(m.id, password); setPassword(''); }, proofRefusals); }}>{copy.removeLabel}</Button>
                    </li>
                ))}
            </ul>
            {me.recovery.kinds.includes('email') && (
                <form onSubmit={(e) => {
                    e.preventDefault();
                    void act(async () => { await api.addMethod('email', address, password); setAddress(''); setPassword(''); },
                        { ...proofRefusals, invalid_address: copy.invalidAddress, too_many_methods: copy.tooManyMethods, too_many_codes: copy.tooManyCodes });
                }} noValidate>
                    <Label htmlFor="zarel-add-email">{copy.emailLabel}</Label>
                    <Input id="zarel-add-email" type="email" autoComplete="email" value={address} onChange={(e) => setAddress(e.target.value)} disabled={busy} />
                    <Button type="submit" disabled={busy || address.trim() === '' || password === ''}>{copy.addMethodLabel}</Button>
                </form>
            )}
            {error !== null && <p role="alert">{error}</p>}
        </div>
    );
}

function ChangePassword({ api, copy }: { api: AccountApi; copy: AuthMessages }): React.JSX.Element {
    const { Input, Button, Label } = usePrimitives();
    const [current, setCurrent] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [confirmation, setConfirmation] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);

    const submit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (busy) return;
        if (password.length < MIN_PASSWORD_LENGTH) { setNotice({ ok: false, text: copy.passwordTooShort }); return; }
        if (password !== confirmation) { setNotice({ ok: false, text: copy.passwordMismatch }); return; }
        setBusy(true);
        setNotice(null);
        try {
            await api.changePassword(current, password, confirmation);
            setCurrent(''); setPassword(''); setConfirmation('');
            setNotice({ ok: true, text: copy.passwordChanged });
        } catch (err) {
            const code = codeOf(err);
            setNotice({
                ok: false,
                text: code === 'invalid_credentials' ? copy.wrongCurrentPassword
                    : code === 'identifier_locked' ? lockedMessage(copy, err instanceof AccountRefusal ? err.retryAfterSeconds : undefined)
                        : code === 'invalid_password' ? copy.passwordTooShort
                            : code === 'passwords_differ' ? copy.passwordMismatch : copy.genericError,
            });
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={(event) => { void submit(event); }} noValidate>
            <Label htmlFor="zarel-current-password">{copy.currentPasswordLabel}</Label>
            <Input id="zarel-current-password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} disabled={busy} />
            <Label htmlFor="zarel-new-password">{copy.newPasswordLabel}</Label>
            <Input id="zarel-new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
            <p>{copy.passwordHint}</p>
            <Label htmlFor="zarel-new-password-confirmation">{copy.passwordConfirmationLabel}</Label>
            <Input id="zarel-new-password-confirmation" type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} disabled={busy} />
            {notice !== null && <p role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>}
            <Button type="submit" disabled={busy}>{copy.changePasswordLabel}</Button>
        </form>
    );
}

/** The language the person asks to be addressed in: link 2a of the locale resolution, held by their identity. */
function Language({ api, me, copy }: { api: AccountApi; me: AccountMe; copy: AuthMessages }): React.JSX.Element {
    const { Label } = usePrimitives();
    const [language, setLanguage] = React.useState<'' | 'es' | 'en'>(me.language);
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);
    const choose = async (value: '' | 'es' | 'en'): Promise<void> => {
        if (busy) return;
        setBusy(true);
        setNotice(null);
        try {
            await api.setLanguage(value);
            setLanguage(value);
            setNotice({ ok: true, text: copy.languageSaved });
        } catch {
            setNotice({ ok: false, text: copy.genericError });
        } finally {
            setBusy(false);
        }
    };
    return (
        <div>
            <Label htmlFor="zarel-language">{copy.languageLabel}</Label>
            <select id="zarel-language" value={language} disabled={busy}
                onChange={(e) => { void choose(e.target.value as '' | 'es' | 'en'); }}>
                <option value="">{copy.languageNone}</option>
                <option value="en">{copy.languageEnglish}</option>
                <option value="es">{copy.languageSpanish}</option>
            </select>
            {notice !== null && <p role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>}
        </div>
    );
}

/** The clients the person allowed: each named as they saw it, each removable. */
function ConnectedClients({ api, copy, locale }: { api: AccountApi; copy: AuthMessages; locale: string }): React.JSX.Element {
    const { Button } = usePrimitives();
    const [consents, setConsents] = React.useState<readonly AccountConsent[] | null>(null);
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const reload = React.useCallback(async () => {
        try { setConsents(await api.consents()); } catch { setError(copy.genericError); }
    }, [api, copy]);
    React.useEffect(() => { void reload(); }, [reload]);

    const revoke = async (consent: AccountConsent): Promise<void> => {
        setBusy(true);
        try { await api.revokeConsent(consent.id); await reload(); } catch { setError(copy.genericError); } finally { setBusy(false); }
    };

    return (
        <div>
            {consents !== null && consents.length === 0 && <p className="text-sm text-muted-foreground">{copy.connectedNone}</p>}
            <ul>
                {(consents ?? []).map((c) => (
                    <li key={c.id} data-testid="account-consent">
                        <strong>{c.clientName}</strong>
                        <div>{copy.connectedSince}: {new Date(c.grantedAt).toLocaleString(locale)}</div>
                        <Button type="button" variant="ghost" disabled={busy} onClick={() => { void revoke(c); }}>{copy.connectedRevoke}</Button>
                    </li>
                ))}
            </ul>
            {error !== null && <p role="alert">{error}</p>}
        </div>
    );
}

function Sessions({ api, copy, locale, onSignedOut }: { api: AccountApi; copy: AuthMessages; locale: string; onSignedOut: () => void }): React.JSX.Element {
    const { Button } = usePrimitives();
    const [sessions, setSessions] = React.useState<readonly AccountSessionView[] | null>(null);
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const reload = React.useCallback(async () => {
        try { setSessions(await api.sessions()); } catch { setError(copy.genericError); }
    }, [api, copy]);
    React.useEffect(() => { void reload(); }, [reload]);
    const when = (iso: string | null): string => (iso === null ? '—' : new Date(iso).toLocaleString(locale));

    const end = async (session: AccountSessionView): Promise<void> => {
        setBusy(true);
        try {
            await api.endSession(session.id);
            if (session.current) { onSignedOut(); return; }
            await reload();
        } catch { setError(copy.genericError); } finally { setBusy(false); }
    };
    const endAll = async (): Promise<void> => {
        setBusy(true);
        try { await api.endAllSessions(); onSignedOut(); } catch { setError(copy.genericError); setBusy(false); }
    };

    return (
        <div>
            <ul>
                {(sessions ?? []).map((s) => (
                    <li key={s.id} data-testid="account-session">
                        <strong>{s.userAgent ?? copy.unknownBrowser}</strong>
                        {s.current && <span> · {copy.sessionCurrent}</span>}
                        <div>{copy.sessionSignedIn}: {when(s.signedInAt)} · {copy.sessionLastUsed}: {when(s.lastUsedAt)}</div>
                        {!s.current && <Button type="button" variant="ghost" disabled={busy} onClick={() => { void end(s); }}>{copy.endSession}</Button>}
                    </li>
                ))}
            </ul>
            <Button type="button" disabled={busy} onClick={() => { void endAll(); }}>{copy.endAllSessions}</Button>
            {error !== null && <p role="alert">{error}</p>}
        </div>
    );
}

function LinkedAccounts({ api, me, copy, navigate, onSignedOut }: { api: AccountApi; me: AccountMe; copy: AuthMessages; navigate: (url: string) => void; onSignedOut: () => void }): React.JSX.Element {
    const { Input, Button, Label } = usePrimitives();
    const [upstreams, setUpstreams] = React.useState<readonly AccountUpstream[]>(me.upstreams);
    const [password, setPassword] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);
    // The fresh proof: the current password, or — for a person with none — the reauthentication the
    // provider keeps for this session for a few minutes, which the call proves by sending none.
    const proof = me.password ? password : null;
    const proofMissing = me.password && password === '';

    const refused = (err: unknown): string => {
        const code = codeOf(err);
        return code === 'only_way_in' ? copy.onlyWayIn
            : code === 'reauth_required' ? copy.reauthRequired
                : code === 'invalid_credentials' ? copy.wrongCurrentPassword
                    : code === 'identifier_locked' ? lockedMessage(copy, err instanceof AccountRefusal ? err.retryAfterSeconds : undefined)
                        : code === 'already_linked' ? copy.upstreamAlreadyLinked
                            : code === 'upstream_unavailable' ? copy.upstreamUnavailable
                                : copy.genericError;
    };

    /** Starts a round trip at the upstream; on success the browser leaves, so the page stays busy. */
    const go = async (start: () => Promise<string>): Promise<void> => {
        setBusy(true);
        setNotice(null);
        try {
            navigate(await start());
        } catch (err) {
            setNotice({ ok: false, text: refused(err) });
            setBusy(false);
        }
    };

    const unlink = async (name: string): Promise<void> => {
        setBusy(true);
        setNotice(null);
        try {
            await api.unlinkUpstream(name, proof);
        } catch (err) {
            setNotice({ ok: false, text: refused(err) });
            setBusy(false);
            return;
        }
        setPassword('');
        // Removing a link ends the sessions it opened — this one, if it was signed in through it.
        try {
            setUpstreams((await api.me()).upstreams);
        } catch (err) {
            if (codeOf(err) === 'not_signed_in') { onSignedOut(); return; }
            setUpstreams((list) => list.map((u) => (u.name === name ? { ...u, linkedAt: null } : u)));
        }
        setNotice({ ok: true, text: copy.upstreamUnlinked });
        setBusy(false);
    };

    return (
        <div>
            {!me.password && <p>{copy.linkReauthIntro}</p>}
            <ul>
                {upstreams.map((u) => (
                    <li key={u.name} data-testid="linked-account">
                        <strong>{u.label}</strong> · <span>{u.linkedAt === null ? copy.notLinked : fill(copy.linkedSince, { date: new Date(u.linkedAt).toLocaleDateString(me.locale) })}</span>
                        {u.linkedAt === null && (
                            <Button type="button" disabled={busy || proofMissing} onClick={() => { void go(() => api.linkUpstream(u.name, proof)); }}>{copy.linkLabel}</Button>
                        )}
                        {u.linkedAt !== null && !me.password && (
                            <Button type="button" variant="outline" disabled={busy} onClick={() => { void go(() => api.reauthUpstream(u.name)); }}>
                                {fill(copy.confirmWithUpstream, { label: u.label })}
                            </Button>
                        )}
                        {u.linkedAt !== null && (
                            <Button type="button" variant="ghost" disabled={busy || proofMissing} onClick={() => { void unlink(u.name); }}>{copy.removeLabel}</Button>
                        )}
                    </li>
                ))}
            </ul>
            {me.password && (
                <>
                    <Label htmlFor="zarel-link-password">{copy.linkPasswordLabel}</Label>
                    <Input id="zarel-link-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
                </>
            )}
            {notice !== null && <p role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>}
        </div>
    );
}

export function AccountPage({ api, me, messages, onSignedOut, navigate, upstreamNotice }: AccountPageProps): React.JSX.Element {
    const copy = resolveMessages(messages);
    const returned = accountUpstreamNoticeOf(upstreamNotice, copy);
    return (
        <div className="flex flex-col gap-6">
            <p>{copy.accountSignedInAs} <strong>{me.name}</strong></p>
            {returned !== null && <p role={returned.ok ? 'status' : 'alert'}>{returned.text}</p>}
            {!me.password && <p>{copy.noPassword}</p>}
            {me.password && (
                <section aria-labelledby="zarel-account-recovery">
                    <h3 id="zarel-account-recovery">{copy.recoveryHeading}</h3>
                    <RecoveryMethods api={api} me={me} copy={copy} />
                </section>
            )}
            {me.password && (
                <section aria-labelledby="zarel-account-password">
                    <h3 id="zarel-account-password">{copy.passwordHeading}</h3>
                    <ChangePassword api={api} copy={copy} />
                </section>
            )}
            <section aria-labelledby="zarel-account-language">
                <h3 id="zarel-account-language">{copy.languageHeading}</h3>
                <Language api={api} me={me} copy={copy} />
            </section>
            {me.upstreams.length > 0 && (
                <section aria-labelledby="zarel-account-linked">
                    <h3 id="zarel-account-linked">{copy.linkedAccountsHeading}</h3>
                    <LinkedAccounts api={api} me={me} copy={copy} navigate={navigate} onSignedOut={onSignedOut} />
                </section>
            )}
            <section aria-labelledby="zarel-account-connected">
                <h3 id="zarel-account-connected">{copy.connectedHeading}</h3>
                <ConnectedClients api={api} copy={copy} locale={me.locale} />
            </section>
            <section aria-labelledby="zarel-account-sessions">
                <h3 id="zarel-account-sessions">{copy.sessionsHeading}</h3>
                <Sessions api={api} copy={copy} locale={me.locale} onSignedOut={onSignedOut} />
            </section>
        </div>
    );
}
