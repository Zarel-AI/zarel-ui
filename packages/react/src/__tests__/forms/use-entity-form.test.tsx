// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, renderHook, screen, waitFor, act } from '@testing-library/react';
import { FormProvider } from 'react-hook-form';
import { EntityFormProvider, useEntityForm } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk } from './test-helpers.js';

describe('useEntityForm (FR-B04, SC-004)', () => {
    beforeEach(() => {
        installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    // `renderHook` rather than a probe component that assigns to an outer `let`: a component may
    // not write to a binding declared outside it, because a render React discards would leave its
    // value behind. `result.current` is the supported way to hold a hook's return, and the package
    // already uses it in `use-entity-records.test.tsx`.
    function FormHarness({ children }: { children: React.ReactNode }): React.JSX.Element {
        return (
            <RenderEnv>
                <EntityFormProvider entity="tasks" mode="create">{children}</EntityFormProvider>
            </RenderEnv>
        );
    }

    it('returns a real RHF UseFormReturn with M2 extras spread on top', async () => {
        const { result } = renderHook(() => useEntityForm(), { wrapper: FormHarness });
        await waitFor(() => expect(result.current).toBeDefined());
        const captured = result.current;

        // RHF surface present.
        expect(typeof captured.register).toBe('function');
        expect(typeof captured.handleSubmit).toBe('function');
        expect(typeof captured.setValue).toBe('function');
        expect(typeof captured.getValues).toBe('function');
        expect(typeof captured.watch).toBe('function');
        expect(typeof captured.setError).toBe('function');
        expect(typeof captured.reset).toBe('function');
        expect(captured.formState).toBeDefined();
        expect(captured.control).toBeDefined();

        // M2 extras spread on top.
        expect(typeof captured.submit).toBe('function');
        expect(captured.isCreating).toBe(false);
        expect(captured.isUpdating).toBe(false);
        expect(captured.isLoadingInitial).toBe(false);
        expect(captured.serverError).toBe(null);
    });

    it('setValue / watch round-trip works (RHF identity preserved)', async () => {
        const { result } = renderHook(() => useEntityForm(), { wrapper: FormHarness });

        await waitFor(() => expect(result.current).toBeDefined());
        act(() => { result.current.setValue('title', 'Set via setValue'); });
        await waitFor(() => expect(result.current.watch('title')).toBe('Set via setValue'));
    });

    it('returned object can be spread into RHF FormProvider for deep consumers', async () => {
        function DeepConsumer(): React.JSX.Element {
            // Should not throw — uses the same form context tree as useEntityForm.
            return <span data-testid="deep">deep ok</span>;
        }

        function Wrapper(): React.JSX.Element {
            const form = useEntityForm();
            return (
                <FormProvider {...form}>
                    <DeepConsumer />
                </FormProvider>
            );
        }

        const { unmount } = render(
            <RenderEnv>
                <EntityFormProvider entity="tasks" mode="create">
                    <Wrapper />
                </EntityFormProvider>
            </RenderEnv>,
        );
        expect(screen.getByTestId('deep')).toBeInTheDocument();
        unmount();
    });
});
