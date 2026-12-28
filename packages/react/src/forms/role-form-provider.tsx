// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * RoleFormProvider.
 *
 * Mirrors the pattern from EntityFormProvider: a provider that
 * loads the existing role (when editing), composes default values, wires
 * up react-hook-form + zod validation, exposes a submitFn override
 * extension point, and integrates the auth-revoked draft recovery.
 *
 * Kept lean (≤ 200 lines) because the schema is much smaller than an
 * entity's variable-field shape — just `name` + `auto_assign`, and the shape of the
 * `i18n` that <RoleForm> shows read-only.
 */
import * as React from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { requireDefaultRolesFetcher } from '../fetchers/roles-fetcher.js';
import type { ServerError } from '../server-errors/types.js';
import { useSubmitRefusal } from './use-submit-refusal.js';
import type { RoleEdit } from './types.js';
import {
    useAuthRevokedDraftRecovery,
    isAuthRevokedError,
    type AuthRevokedDraftRecoveryReturn,
} from './use-auth-revoked-draft-recovery.js';

/**
 * Caller-supplied submission override. When omitted, the provider uses the
 * dashboard-registered RolesFetcher (create or update based on mode).
 */
export type RoleSubmitFn = (input: RoleEdit) => Promise<RoleEdit>;

export interface RoleFormProviderProps {
    /** Role name when editing. Undefined for create mode. */
    role?: string;
    /** Optional override; see {@link RoleSubmitFn}. */
    submitFn?: RoleSubmitFn;
    onSuccess?: (saved: RoleEdit) => void;
    onCancel?: () => void;
    children: React.ReactNode;
}

export interface RoleFormContextValue {
    readonly form: UseFormReturn<RoleEdit>;
    readonly mode: 'create' | 'update';
    readonly submit: () => Promise<void>;
    readonly cancel: () => void;
    readonly isSubmitting: boolean;
    readonly isLoadingInitial: boolean;
    readonly draftRecovery: AuthRevokedDraftRecoveryReturn<RoleEdit>;
    /** Why the last submit was refused, or `null` (`useSubmitRefusal`). */
    readonly serverError: ServerError | null;
}

const RoleFormContext = React.createContext<RoleFormContextValue | undefined>(undefined);

const NAME_PATTERN = /^[a-z][a-z0-9_]*$/;

// Local i18n schema mirror — keeps RoleFormProvider free of cross-editor
// coupling. Validates the structural shape (per-locale records of
// {label?, description?}); the zod inferred type is widened with
// `.passthrough()` for unknown keys, so the cast to LocalizedContent is
// a documented narrowing (passthrough means "extra keys allowed") that
// the lint-no-unsafe-casts rule treats as an intentional schema bridge
// rather than an unsafe cast.
const i18nSchema = z
    .record(
        z.string(),
        z.object({
            label: z.string().optional(),
            description: z.string().optional(),
        }).passthrough(),
    )
    .and(
        z.object({
            layout: z
                .object({ nodes: z.record(z.string(), z.object({ x: z.number(), y: z.number() })).optional() })
                .optional(),
        }).partial(),
    );

const roleSchema = z.object({
    // Use a stable issue key consumed by translateIssue/the form's
    // i18n catalog — the form's error renderer passes message strings
    // through t() so this becomes the localized human-readable text.
    name: z.string().regex(NAME_PATTERN, 'roles.validation.namePattern'),
    // Optional: the form cannot write `i18n`, so a role read without it must still save.
    i18n: i18nSchema.optional(),
    auto_assign: z.boolean().optional(),
});


// `i18n: {}`, not a blank `en` block: that block existed for the editor. Update mode shows this
// value until the row loads, or for good if it never does, and read-only a blank `en` label would
// read as a published one.
const EMPTY_ROLE: RoleEdit = { name: '', i18n: {}, auto_assign: false };

export function RoleFormProvider(props: RoleFormProviderProps): React.ReactElement {
    const mode: 'create' | 'update' = props.role === undefined ? 'create' : 'update';
    const queryClient = useQueryClient();

    // See role-list.tsx for the timing rationale on dropping the render-time
    // fetcher gate. `enabled` here still depends on mode (update-only fetch),
    // not on fetcher availability.
    const roleQuery = useQuery({
        queryKey: ['@zarel-ai/react', 'roles', props.role] as const,
        queryFn: () => requireDefaultRolesFetcher().get(props.role as string),
        enabled: mode === 'update',
    });

    // FR-002 — narrow the Result<Role, ParseError>. On parse failure we
    // still mount the form against EMPTY_ROLE; the caller is expected to
    // wrap the form in <ResourceLoadError /> when it observes the Err.
    // Loading fresh data into the form happens in the effect below.
    const loadedRole = roleQuery.data && roleQuery.data.ok ? (roleQuery.data.value as RoleEdit) : undefined;
    const initialValues: RoleEdit = loadedRole ?? EMPTY_ROLE;

    const form = useForm<RoleEdit>({
        defaultValues: initialValues,
        // Zod schema validates name + auto_assign and the shape of the read-only i18n;
        // RoleEdit.referencedBy is server-derived and not validated. Under
        // @hookform/resolvers v5 the resolver is strictly typed to the
        // schema's output, so view the schema as ZodType<RoleEdit> (the
        // documented subset narrowing, same intent as the EMPTY_ROLE cast).
        resolver: zodResolver(roleSchema as z.ZodType<RoleEdit, RoleEdit>),
        mode: 'onTouched',
    });

    // Sync the form to the server-loaded row when it arrives. Using a ref
    // to track the last-synced data so we don't clobber user-dirty edits
    // on subsequent unrelated re-renders.
    const lastSyncedRef = React.useRef<RoleEdit | undefined>(undefined);
    React.useEffect(() => {
        if (mode === 'update' && loadedRole && loadedRole !== lastSyncedRef.current) {
            form.reset(loadedRole);
            lastSyncedRef.current = loadedRole;
        }
        // form is stable across renders
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, loadedRole]);

    const draftRecovery = useAuthRevokedDraftRecovery<RoleEdit>();

    const submitMutation = useMutation({
        mutationFn: async (values: RoleEdit): Promise<RoleEdit> => {
            if (props.submitFn) return await props.submitFn(values);
            const f = requireDefaultRolesFetcher();
            if (mode === 'create') return await f.create(values);
            return await f.update(props.role as string, values);
        },
        onSuccess: (saved) => {
            void queryClient.invalidateQueries({ queryKey: ['@zarel-ai/react', 'roles'] });
            props.onSuccess?.(saved);
        },
    });

    const refusal = useSubmitRefusal();
    const { refused, clear } = refusal;
    const submit = React.useCallback(async (): Promise<void> => {
        clear();
        await form.handleSubmit(async (values) => {
            try {
                await submitMutation.mutateAsync(values);
            } catch (err) {
                if (isAuthRevokedError(err)) {
                    // Handled — render the draft recovery panel; the caller
                    // doesn't need to know about this error class.
                    draftRecovery.markRevoked(values);
                    return;
                }
                // Held for the form to show, and re-thrown so the consumer's error handler
                // (or React Query devtools, or sentry) sees it.
                refused(err);
                throw err;
            }
        })();
    }, [form, submitMutation, draftRecovery, refused, clear]);

    const cancel = React.useCallback(() => {
        form.reset(initialValues);
        clear();
        props.onCancel?.();
    }, [form, initialValues, props, clear]);

    const value: RoleFormContextValue = React.useMemo(
        () => ({
            form,
            mode,
            submit,
            cancel,
            isSubmitting: submitMutation.isPending,
            isLoadingInitial: mode === 'update' && roleQuery.isPending,
            draftRecovery,
            serverError: refusal.serverError,
        }),
        [form, mode, submit, cancel, submitMutation.isPending, roleQuery.isPending, draftRecovery, refusal.serverError],
    );

    return <RoleFormContext.Provider value={value}>{props.children}</RoleFormContext.Provider>;
}

export function useRoleForm(): RoleFormContextValue {
    const ctx = React.useContext(RoleFormContext);
    if (!ctx) {
        throw new Error('useRoleForm must be called inside <RoleFormProvider>');
    }
    return ctx;
}
