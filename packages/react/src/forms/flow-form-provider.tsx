// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * FlowFormProvider.
 *
 * Loads an existing flow (when editing), holds the editable declaration (`FlowEdit`, the body
 * `POST /contract/flows` and `PUT /contract/flows/{name}` parse: its trigger, its steps with their
 * inputs, its `on_completion`), and exposes submit via the dashboard-registered FlowsFetcher or a
 * caller-supplied submitFn. The flow's published labels are held beside it, read-only: no
 * flow route writes them.
 *
 * A refused save is held for the form to show (`serverError`) and still rethrown, so a host
 * awaiting `submit()` learns it failed. It is dropped on a new submit and on cancel; `<FlowForm>`
 * keys this provider by the flow, so moving to another flow starts a new one.
 */
import * as React from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { requireDefaultFlowsFetcher } from '../fetchers/flows-fetcher.js';
import type { Flow } from '../fetchers/schemas/index.js';
import type { ServerError } from '../server-errors/types.js';
import {
    useAuthRevokedDraftRecovery,
    isAuthRevokedError,
    type AuthRevokedDraftRecoveryReturn,
} from './use-auth-revoked-draft-recovery.js';
import { useSubmitRefusal } from './use-submit-refusal.js';
import type { FlowEdit, FlowStepEdit, FlowTriggerInputEdit, LocalizedContent } from './types.js';

export type FlowSubmitFn = (input: FlowEdit) => Promise<Flow>;

export interface FlowFormProviderProps {
    readonly flow?: string;
    readonly submitFn?: FlowSubmitFn;
    readonly onSuccess?: (saved: Flow) => void;
    readonly onCancel?: () => void;
    readonly children: React.ReactNode;
}

export interface FlowFormContextValue {
    readonly value: FlowEdit;
    readonly setValue: React.Dispatch<React.SetStateAction<FlowEdit>>;
    /** The labels the last publish resolved for this flow; `undefined` while creating one. */
    readonly publishedI18n: LocalizedContent | undefined;
    readonly mode: 'create' | 'update';
    readonly submit: () => Promise<void>;
    readonly cancel: () => void;
    readonly isSubmitting: boolean;
    readonly isLoadingInitial: boolean;
    /**
     * Set when the flow being edited could not be loaded or did not parse: the form shows that,
     * never an empty declaration it would then save over the flow.
     */
    readonly loadFailure: { readonly issues?: ReadonlyArray<{ readonly path: ReadonlyArray<string | number>; readonly message: string }> } | undefined;
    readonly retryLoad: () => void;
    readonly draftRecovery: AuthRevokedDraftRecoveryReturn<FlowEdit>;
    /** Why the last submit was refused, or `null` (`useSubmitRefusal`). */
    readonly serverError: ServerError | null;
}

const FlowFormContext = React.createContext<FlowFormContextValue | undefined>(undefined);

export function useFlowForm(): FlowFormContextValue {
    const ctx = React.useContext(FlowFormContext);
    if (!ctx) throw new Error('useFlowForm must be inside <FlowFormProvider>');
    return ctx;
}

// A new flow starts conversational, the start mode an operator writing one in this form most
// often means; the intent is theirs to write. `steps` starts empty and the route refuses a flow
// with none, in its own words.
const EMPTY_FLOW: FlowEdit = {
    name: '',
    trigger: { type: 'conversational', intent: '' },
    steps: [],
};

/**
 * The declaration a loaded flow states, and nothing else of it. The route answers the row — its
 * labels, `tenant_name`, `is_active` — and the write body is `.strict()`, so sending the loaded
 * value back as it came would be refused on the first key the declaration has no word for.
 */
function declarationOf(flow: Flow): FlowEdit {
    return {
        name: flow.name,
        trigger: triggerOf(flow.trigger),
        steps: flow.steps.map(stepOf),
        ...(flow.on_completion === undefined
            ? {}
            : { on_completion: flow.on_completion.map((c) => ({ name: c.name, ...(c.condition === undefined ? {} : { condition: c.condition }) })) }),
    };
}

function triggerOf(trigger: Flow['trigger']): FlowEdit['trigger'] {
    if (trigger.type === 'headless') return { type: 'headless' };
    return {
        type: 'conversational',
        intent: trigger.intent,
        ...(trigger.confidence_threshold === undefined ? {} : { confidence_threshold: trigger.confidence_threshold }),
        ...(trigger.inputs === undefined
            ? {}
            : {
                // Whole, as the server sent it: a declaration read back with a member dropped loses it on save, and
                // the load schema has already held `type` to the vocabulary's names.
                inputs: trigger.inputs.map((i) => ({ ...i }) as FlowTriggerInputEdit),
            }),
    };
}

function stepOf(step: Flow['steps'][number]): FlowStepEdit {
    return {
        name: step.name,
        ...(step.capability === undefined ? {} : { capability: step.capability }),
        ...(step.action === undefined ? {} : { action: step.action }),
        ...(step.depends_on === undefined ? {} : { depends_on: step.depends_on }),
        ...(step.condition === undefined ? {} : { condition: step.condition }),
        input: step.input,
        ...(step.output_key === undefined ? {} : { output_key: step.output_key }),
        ...(step.on_error === undefined
            ? {}
            : {
                on_error: {
                    action: step.on_error.action,
                    ...(step.on_error.fallback === undefined ? {} : { fallback: step.on_error.fallback }),
                },
            }),
    };
}

export function FlowFormProvider(props: FlowFormProviderProps): React.ReactElement {
    const mode: 'create' | 'update' = props.flow === undefined ? 'create' : 'update';
    const queryClient = useQueryClient();

    // See role-list.tsx for the timing rationale on dropping the render-time
    // fetcher gate.
    const flowQuery = useQuery({
        queryKey: ['@zarel-ai/react', 'flows', props.flow] as const,
        queryFn: () => requireDefaultFlowsFetcher().get(props.flow as string),
        enabled: mode === 'update',
    });

    const [value, setValue] = React.useState<FlowEdit>(EMPTY_FLOW);
    const draftRecovery = useAuthRevokedDraftRecovery<FlowEdit>();

    // FR-002 — narrow Result<Flow, ParseError>. A flow that did not load or parse is a
    // `loadFailure` the form shows, never an empty draft it could save over the flow.
    const loadedFlow = flowQuery.data && flowQuery.data.ok ? flowQuery.data.value : undefined;
    const loadedDeclaration = React.useMemo(() => (loadedFlow ? declarationOf(loadedFlow) : undefined), [loadedFlow]);

    const lastSyncedRef = React.useRef<FlowEdit | undefined>(undefined);
    React.useEffect(() => {
        if (mode === 'update' && loadedDeclaration && loadedDeclaration !== lastSyncedRef.current) {
            setValue(loadedDeclaration);
            lastSyncedRef.current = loadedDeclaration;
        }
    }, [mode, loadedDeclaration]);

    const mutation = useMutation({
        mutationFn: async (input: FlowEdit): Promise<Flow> => {
            if (props.submitFn) return await props.submitFn(input);
            const f = requireDefaultFlowsFetcher();
            if (mode === 'create') return await f.create(input);
            return await f.update(props.flow as string, input);
        },
        onSuccess: (saved) => {
            void queryClient.invalidateQueries({ queryKey: ['@zarel-ai/react', 'flows'] });
            props.onSuccess?.(saved);
        },
    });

    const refusal = useSubmitRefusal();
    const { refused, clear } = refusal;
    const submit = React.useCallback(async (): Promise<void> => {
        clear();
        try {
            await mutation.mutateAsync(value);
        } catch (err) {
            if (isAuthRevokedError(err)) {
                draftRecovery.markRevoked(value);
                return;
            }
            refused(err);
            throw err;
        }
    }, [mutation, value, draftRecovery, refused, clear]);

    const cancel = React.useCallback(() => {
        setValue(loadedDeclaration ?? EMPTY_FLOW);
        clear();
        props.onCancel?.();
    }, [loadedDeclaration, props, clear]);

    const loadFailure = React.useMemo(() => {
        if (mode !== 'update' || flowQuery.isPending || loadedFlow !== undefined) return undefined;
        return flowQuery.data && !flowQuery.data.ok ? { issues: flowQuery.data.error.issues } : {};
    }, [mode, flowQuery.isPending, flowQuery.data, loadedFlow]);
    const { refetch } = flowQuery;
    const retryLoad = React.useCallback(() => {
        void refetch();
    }, [refetch]);

    const ctx = React.useMemo<FlowFormContextValue>(
        () => ({
            value,
            setValue,
            publishedI18n: loadedFlow?.i18n as LocalizedContent | undefined,
            mode,
            submit,
            cancel,
            isSubmitting: mutation.isPending,
            isLoadingInitial: mode === 'update' && flowQuery.isPending,
            loadFailure,
            retryLoad,
            draftRecovery,
            serverError: refusal.serverError,
        }),
        [value, loadedFlow, mode, submit, cancel, mutation.isPending, flowQuery.isPending, loadFailure, retryLoad, draftRecovery, refusal.serverError],
    );

    return <FlowFormContext.Provider value={ctx}>{props.children}</FlowFormContext.Provider>;
}
