// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T037a / FR-020 — shared hook for "auth revoked mid-edit" recovery.
 *
 * When a `submitFn` resolves to a 403-equivalent error, the operator's
 * unsaved in-memory draft must NOT be discarded. This hook keeps a
 * caller-supplied draft accessible plus exposes a `copyToClipboard()`
 * action so the operator can preserve their work outside the app.
 *
 * Consumed by every editor's Provider (RoleFormProvider, PolicyMatrix
 * context, StateMachineFormProvider, FlowFormProvider).
 *
 * Contract: a callable hook + small return shape; no React-Router or
 * fetch coupling. The "revocation" signal is the `revoked` flag the
 * caller flips when its submitFn surfaces a 403. The hook just stores
 * the draft and provides the clipboard action.
 */
import { useCallback, useMemo, useState } from 'react';

export interface AuthRevokedDraftRecoveryReturn<T> {
    /** True once a 403-shaped error was surfaced; render the recovery panel. */
    readonly revoked: boolean;
    /** The draft snapshot taken at the moment of revocation. */
    readonly draft: T | undefined;
    /** Caller invokes this in its `onError(err)` when err matches a 403/forbidden. */
    readonly markRevoked: (draft: T) => void;
    /** Clears the revocation state — caller invokes after the operator dismisses. */
    readonly clear: () => void;
    /**
     * Copies the JSON-stringified draft to the clipboard. Resolves to true on
     * success; false when the clipboard API is unavailable or denied. The
     * draft is stringified with 2-space indent for readability.
     */
    readonly copyToClipboard: () => Promise<boolean>;
}

export function useAuthRevokedDraftRecovery<T>(): AuthRevokedDraftRecoveryReturn<T> {
    const [draft, setDraft] = useState<T | undefined>(undefined);
    const [revoked, setRevoked] = useState(false);

    const markRevoked = useCallback((next: T): void => {
        setDraft(next);
        setRevoked(true);
    }, []);

    const clear = useCallback((): void => {
        setRevoked(false);
        setDraft(undefined);
    }, []);

    const copyToClipboard = useCallback(async (): Promise<boolean> => {
        if (draft === undefined) return false;
        if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
        try {
            await navigator.clipboard.writeText(JSON.stringify(draft, null, 2));
            return true;
        } catch {
            return false;
        }
    }, [draft]);

    return useMemo(
        () => ({ revoked, draft, markRevoked, clear, copyToClipboard }),
        [revoked, draft, markRevoked, clear, copyToClipboard],
    );
}

/**
 * Heuristic that classifies an unknown thrown value as a 403/forbidden
 * response so providers can decide whether to surface the draft recovery
 * panel without each provider duplicating the matcher.
 */
export function isAuthRevokedError(err: unknown): boolean {
    if (err === null || err === undefined) return false;
    if (typeof err === 'object') {
        const o = err as { status?: unknown; code?: unknown; statusCode?: unknown };
        if (o.status === 403 || o.statusCode === 403) return true;
        if (o.code === 'forbidden' || o.code === 'FORBIDDEN') return true;
    }
    return false;
}
