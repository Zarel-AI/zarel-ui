// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T037b / FR-020 — auth-revoked draft recovery suite.
 *
 * Verifies that `useAuthRevokedDraftRecovery` preserves the in-memory
 * draft when a 403-equivalent error is surfaced, and that
 * `copyToClipboard()` correctly serialises the draft.
 *
 * This is the shared (hook-level) test; per-editor wiring tests (RoleForm,
 * PolicyMatrix, StateMachineForm, FlowForm) will land alongside
 * each editor implementation in Phase 3-7. The shared hook test must
 * remain hook-only — no editor-specific imports — so it's the single
 * contract any future editor can implement against.
 */
import { renderHook, act } from '@testing-library/react';
import {
    useAuthRevokedDraftRecovery,
    isAuthRevokedError,
} from '../../forms/use-auth-revoked-draft-recovery.js';

describe('useAuthRevokedDraftRecovery (T037b / FR-020)', () => {
    it('initial state: revoked=false, draft=undefined', () => {
        const { result } = renderHook(() => useAuthRevokedDraftRecovery<{ name: string }>());
        expect(result.current.revoked).toBe(false);
        expect(result.current.draft).toBeUndefined();
    });

    it('markRevoked(draft) flips revoked=true and stores the snapshot', () => {
        const { result } = renderHook(() => useAuthRevokedDraftRecovery<{ name: string }>());
        act(() => result.current.markRevoked({ name: 'pending_edit' }));
        expect(result.current.revoked).toBe(true);
        expect(result.current.draft).toEqual({ name: 'pending_edit' });
    });

    it('clear() resets revoked + draft', () => {
        const { result } = renderHook(() => useAuthRevokedDraftRecovery<{ name: string }>());
        act(() => result.current.markRevoked({ name: 'pending_edit' }));
        act(() => result.current.clear());
        expect(result.current.revoked).toBe(false);
        expect(result.current.draft).toBeUndefined();
    });

    it('copyToClipboard returns false when draft is undefined', async () => {
        const { result } = renderHook(() => useAuthRevokedDraftRecovery<{ name: string }>());
        let outcome: boolean | undefined;
        await act(async () => {
            outcome = await result.current.copyToClipboard();
        });
        expect(outcome).toBe(false);
    });

    it('copyToClipboard writes pretty-JSON to navigator.clipboard.writeText', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText },
        });
        const { result } = renderHook(() => useAuthRevokedDraftRecovery<{ a: number }>());
        act(() => result.current.markRevoked({ a: 7 }));
        let outcome: boolean | undefined;
        await act(async () => {
            outcome = await result.current.copyToClipboard();
        });
        expect(outcome).toBe(true);
        expect(writeText).toHaveBeenCalledWith(JSON.stringify({ a: 7 }, null, 2));
    });

    it('copyToClipboard returns false when clipboard.writeText rejects', async () => {
        const writeText = vi.fn().mockRejectedValue(new Error('denied'));
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText },
        });
        const { result } = renderHook(() => useAuthRevokedDraftRecovery<{ a: number }>());
        act(() => result.current.markRevoked({ a: 7 }));
        let outcome: boolean | undefined;
        await act(async () => {
            outcome = await result.current.copyToClipboard();
        });
        expect(outcome).toBe(false);
    });
});

describe('isAuthRevokedError matcher', () => {
    it('matches { status: 403 }', () => {
        expect(isAuthRevokedError({ status: 403 })).toBe(true);
    });
    it('matches { statusCode: 403 }', () => {
        expect(isAuthRevokedError({ statusCode: 403 })).toBe(true);
    });
    it('matches { code: "forbidden" }', () => {
        expect(isAuthRevokedError({ code: 'forbidden' })).toBe(true);
    });
    it('matches { code: "FORBIDDEN" }', () => {
        expect(isAuthRevokedError({ code: 'FORBIDDEN' })).toBe(true);
    });
    it('does NOT match other 4xx', () => {
        expect(isAuthRevokedError({ status: 404 })).toBe(false);
        expect(isAuthRevokedError({ status: 422 })).toBe(false);
    });
    it('does NOT match null / undefined / primitive', () => {
        expect(isAuthRevokedError(null)).toBe(false);
        expect(isAuthRevokedError(undefined)).toBe(false);
        expect(isAuthRevokedError('forbidden')).toBe(false);
    });
});
