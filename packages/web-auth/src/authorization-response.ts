// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * An OAuth authorization response that has just come back to a page of the application, taken off
 * the address once (RFC 6749 §4.1.2, RFC 9207's `iss`). The same reading `handleCallback` makes of
 * the application's own sign-in, for a page that finishes a third party's authorization — a
 * person's connection to a person-run MCP server (ADR-0152 D2) — whose code the application
 * redeems on the server, not here.
 *
 * The query is REMOVED from the address as it is read (`history.replaceState`), so the code lives in
 * no history entry, bookmark or later referrer — provided it runs before anything can navigate away
 * with the address (a silent session restore takes it as where to return). A reload therefore finds
 * nothing, which is right: a code is redeemed once.
 */

export type AuthorizationResponse =
    | { readonly kind: 'code'; readonly code: string; readonly state: string; readonly iss?: string }
    | { readonly kind: 'error'; readonly error: string }
    | { readonly kind: 'none' };

export function takeAuthorizationResponse(
    location: Pick<Location, 'href'>,
    history: Pick<History, 'replaceState'>,
): AuthorizationResponse {
    const url = new URL(location.href);
    const params = url.searchParams;
    const code = params.get('code');
    const state = params.get('state');
    const iss = params.get('iss');
    const error = params.get('error');
    if (code === null && state === null && error === null) return { kind: 'none' };
    history.replaceState(null, '', url.pathname);
    if (error !== null) return { kind: 'error', error };
    if (code === null || code === '' || state === null || state === '') return { kind: 'error', error: 'invalid_callback' };
    return { kind: 'code', code, state, ...(iss !== null ? { iss } : {}) };
}
