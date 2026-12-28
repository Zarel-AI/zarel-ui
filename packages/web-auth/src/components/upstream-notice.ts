// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What a page says about an upstream round trip that came back (ADR-0148 D7). The identity provider
// tells the page in its query (`?upstream=<code>`), because the person arrives by a navigation, not a
// call: a code outside the closed sets below is not the provider's, and the page says nothing.

import type { AuthMessages } from '../messages.js';

/** The sign-in pages' codes: a round trip that did not sign anyone in. Held to the provider's published `UpstreamNotice` by `runtime/packages/public-fitness`. */
const SIGN_IN_NOTICES: ReadonlyMap<string, (copy: AuthMessages) => string> = new Map([
    ['no_account', (copy: AuthMessages): string => copy.upstreamNoAccount],
    ['declined', (copy: AuthMessages): string => copy.upstreamDeclined],
    ['rejected', (copy: AuthMessages): string => copy.upstreamRejected],
    ['unavailable', (copy: AuthMessages): string => copy.upstreamUnavailable],
    ['expired', (copy: AuthMessages): string => copy.upstreamExpired],
    ['already_linked', (copy: AuthMessages): string => copy.upstreamAlreadyLinked],
    ['invalid_code', (copy: AuthMessages): string => copy.redeemError],
]);

/** The account page's codes: a link written, a reauthentication kept, or why neither happened. Held to `AccountUpstreamNotice` the same way. */
const ACCOUNT_NOTICES: ReadonlyMap<string, { readonly ok: boolean; readonly text: (copy: AuthMessages) => string }> = new Map([
    ['linked', { ok: true, text: (copy) => copy.upstreamLinked }],
    ['reauthenticated', { ok: true, text: (copy) => copy.upstreamReauthenticated }],
    ['already_linked', { ok: false, text: (copy) => copy.upstreamAlreadyLinked }],
    ['expired', { ok: false, text: (copy) => copy.upstreamExpired }],
    ['proof_expired', { ok: false, text: (copy) => copy.upstreamProofExpired }],
    ['rejected', { ok: false, text: (copy) => copy.upstreamRejected }],
    ['declined', { ok: false, text: (copy) => copy.upstreamDeclined }],
    ['unavailable', { ok: false, text: (copy) => copy.upstreamUnavailable }],
]);

/** The sign-in page's text for its `?upstream=` code; null for no code or one the provider never sends. */
export function upstreamNoticeOf(code: string | null, copy: AuthMessages): string | null {
    const text = code === null ? undefined : SIGN_IN_NOTICES.get(code);
    return text === undefined ? null : text(copy);
}

/** The account page's notice for its `?upstream=` code — `ok` for what succeeded — or null. */
export function accountUpstreamNoticeOf(code: string | null, copy: AuthMessages): { readonly ok: boolean; readonly text: string } | null {
    const notice = code === null ? undefined : ACCOUNT_NOTICES.get(code);
    return notice === undefined ? null : { ok: notice.ok, text: notice.text(copy) };
}
