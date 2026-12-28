// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { moduleNamed } from '../test-helpers.js';

// SC-011 (M1) + SC-020 (M2): assert that src/index.ts exports exactly the
// public surface listed in design §5.1 / contracts/components-public-api.md.
// Internal modules (per-type renderers, default form layout, internal helpers,
// inline-skeleton, inline-alert, etc.) must not leak.

const INDEX_PATH = resolve(__dirname, '../../index.ts');

const EXPECTED_RUNTIME_EXPORTS = new Set([
    // spec-041 — user preferences
    'defaultPreferences',
    'PersistedPreferencesProvider',
    'PREFERENCES_STORAGE_KEY',
    'detectInitialLanguage',
    'readStoredPreferences',
    'usePreferenceSetters',
    'PreferencesProvider',
    'usePreferences',
    // spec-040 — i18n chrome
    'I18nProvider',
    'useI18n',
    'defaultMessages',
    'formatMessage',
    'translateIssue',
    'parseIssue',
    // spec-036 / ADR-0093 — primitive injection provider
    'PrimitivesProvider',
    'usePrimitives',
    // A schedule's cron in words
    'CronText', 'describeCron',
    // Time, injected
    'SchedulerProvider',
    'useScheduler',
    'browserScheduler',
    'createManualScheduler',
    // M1
    'FieldDisplay',
    'FieldInput',
    'EntityProvider',
    'useEntityContext',
    'useOptionalEntityContext',
    'useEntityPermittedActions',
    'EntityField',
    'EntityFieldDisplay',
    'compileFieldValidator',
    'setDefaultEntityCatalogFetcher',
    'USER_TOOL_CATALOG_KEY',
    // spec 20260818-injected-constraint-checker — the constraint-predicate port
    'FieldConstraintProvider',
    'useFieldConstraintChecker',
    'deferAllConstraints',
    // M2 — forms (drop-in + compound API)
    'EntityForm',
    'EntityFormProvider',
    'EntityFormField',
    'useEntityForm',
    'compileFormSchema',
    // M2 — records
    'EntityRecordDetail',
    'useEntityRecord',
    'setDefaultRecordsFetcher',
    // M2 — mutations
    'useCreateRecord',
    'useUpdateRecord',
    'recordsInvalidationKey',
    // M2 — server errors
    'defaultServerErrorMapper',
    // A server refusal named by rule, worded like the form's own checks
    'serverViolation',
    // M3 — list (drop-in + compound API + override marker + data hook)
    'EntityTable',
    'EntityTableProvider',
    'useEntityTable',
    'EntityColumn',
    'useEntityRecords',
    'recordsListInvalidationKey',
    'canonicaliseFilterValue',
    // M4 — state machine UX
    'FieldTransitions',
    'EntityRecordTransitions',
    'ApprovalRequestQueue',
    'ApprovalRequestDetail',
    'TransitionTimeline',
    'useApprovalRequests',
    'useApprovalRequest',
    'useStateMachineEvents',
    'useCreateApprovalRequest',
    'useResolveApprovalRequest',
    'APPROVAL_REQUESTS_KEY',
    'approvalRequestsKey',
    'approvalRequestKey',
    'stateMachineEventsKey',
    'stateMachineInstancesKey',
    'setDefaultStateMachineFetcher',
    'getDefaultStateMachineFetcher',
    // M5 — actions
    'EntityActions',
    'EntityRecordActions',
    'EntityActionsProvider',
    'useEntityActions',
    'useActions',
    'useDispatchAction',
    'actionDispatchesKey',
    'setDefaultActionsFetcher',
    'getDefaultActionsFetcher',
    // M6 — workflow graph
    'WorkflowGraph',
    'EntityRecordWorkflow',
    'WorkflowGraphProvider',
    'useWorkflowGraph',
    'useStateMachineDefinition',
    // Spec-044 — contract resource fetcher registries (T023-T026)
    'setDefaultRolesFetcher',
    'getDefaultRolesFetcher',
    'requireDefaultRolesFetcher',
    'setDefaultFlowsFetcher',
    'getDefaultFlowsFetcher',
    'requireDefaultFlowsFetcher',
    // Spec-044 T037a — shared FR-020 helper
    'useAuthRevokedDraftRecovery',
    'isAuthRevokedError',
    // Spec-044 US1 — Roles (T043-T047)
    'RoleForm',
    'RoleFormProvider',
    'useRoleForm',
    'RoleList',
    'RoleDetail',
    // Spec-044 US3 — State Machines (T078-T082)
    'StateMachineViewer',
    'FlowGraph',
    'usePendingDecisions',
    'PENDING_APPROVAL_REQUESTS_KEY',
    'PENDING_PUBLICATIONS_KEY',
    'setDefaultPendingDecisionsFetcher',
    'getDefaultPendingDecisionsFetcher',
    'requireDefaultPendingDecisionsFetcher',
    'flowGraphModel',
    'StateMachineGraphProvider',
    'useStateMachineGraph',
    'computeDagreLayout',
    'StateMachineForm',
    'StateMachineFormProvider',
    'useStateMachineForm',
    // Spec-044 US4 — Flows (T092-T096)
    'FlowList',
    'FlowForm',
    'FlowRunHistory',
    'FlowFormProvider',
    'useFlowForm',
    // Spec-045 — fetcher schemas + parse helpers (T020-T024 / T025)
    'parseWith',
    'isParseError',
    'ok',
    'err',
    'isOk',
    'isErr',
    'localizedContentSchema',
    'roleSchema',
    'roleListSchema',
    'roleDetailSchema',
    'flowSchema',
    'flowListSchema',
    'flowDetailSchema',
    'stateMachineSchema',
    'ResourceLoadError',
    // Spec-045 — US2 helpers + US3 helper components
    'resolveLabel',
    'localizedField',
    'setLocalizedField',
    'localesToRender',
    'LocaleFieldset',
    'AddLocaleDropdown',
    'CURATED_LOCALES',
    // Sub-spec E — reusable Conversation component
    'Conversation',
    'ConversationProvider',
    'useConversation',
    'AskAssistant',
    'setDefaultAskAssistantFetcher',
    'getDefaultAskAssistantFetcher',
    'setDefaultConversationFetcher',
    'getDefaultConversationFetcher',
    // The one mapping from a runtime conversation reply to the send result, for every host
    'conversationSendResultOf',
    // And from any turn's answer, a `202` whose reply the host waits for included
    'conversationSendResultOfAnswer',
    // Spec 3 — opt-in staged-changeset capability
    'setDefaultChangesetFetcher',
    // The dry run's window and pace, one source for every surface that runs one
    'DRY_RUN_WINDOW_DAYS',
    'DRY_RUN_POLL_MS',
    'getDefaultChangesetFetcher',
]);

const EXPECTED_TYPE_EXPORTS = new Set([
    // spec-041 — user preferences
    'UserPreferences',
    'PreferencesProviderProps',
    'PreferenceSetters',
    // spec-040 — i18n chrome
    'I18nProviderProps',
    'I18nContextValue',
    'I18nMessages',
    'LibraryMessageKey',
    'LibraryI18n',
    'ValidationIssue',
    // spec-036 / ADR-0093 — primitive injection types
    'Primitives',
    'PrimitivesProviderProps',
    'CronTextProps',
    // Time, injected
    'Scheduler', 'CancelScheduled', 'ManualScheduler', 'SchedulerProviderProps',
    'ButtonProps', 'ButtonVariant', 'ButtonSize',
    'InputProps', 'TextareaProps',
    'BadgeProps', 'BadgeVariant',
    'CheckboxProps', 'DatePickerProps', 'LabelProps',
    'SelectProps', 'SelectTriggerProps', 'SelectValueProps',
    'SelectContentProps', 'SelectItemProps',
    'DialogProps', 'DialogContentProps', 'DialogHeaderProps', 'DialogFooterProps',
    'DialogTitleProps', 'DialogDescriptionProps',
    // M1
    'FieldDisplayProps',
    'FieldInputProps',
    'EntityProviderProps',
    'EntityContextValue',
    'EntityPermittedActions',
    'EntityVerb',
    'FieldToolDefinition',
    // spec 20260818-injected-constraint-checker — the constraint-predicate port
    'FieldConstraintProviderProps',
    'FieldConstraintChecker',
    'FieldConstraintResult',
    'FieldConstraintViolation',
    'ConstrainedField',
    // M2
    'EntityFormProps',
    'EntityFormProviderProps',
    'EntityFormFieldProps',
    'UseEntityFormReturn',
    'EntityRecordDetailProps',
    'RecordsFetcher',
    'ServerError',
    'ServerErrorMapper',
    // spec-037 / ADR-0094 — submitFn extension point on <EntityFormProvider>
    'SubmitFn',
    'SubmitFnContext',
    // M3
    'EntityTableProps',
    'EntityTableProviderProps',
    'UseEntityTableReturn',
    'EntityColumnProps',
    'UseEntityRecordsOptions',
    'UseEntityRecordsReturn',
    'FilterOp',
    'FilterExpr',
    'FilterValue',
    'SortDir',
    'SortSpec',
    // M4
    'FieldTransitionsProps',
    'EntityRecordTransitionsProps',
    'ApprovalRequestQueueProps',
    'ApprovalRequestDetailProps',
    'TransitionTimelineProps',
    'UseStateMachineEventsParams',
    'ResolveTransitionVariables',
    'StateMachineFetcher',
    'UserVisibleTransitionTool',
    'Transition',
    // M5
    'EntityActionsProps',
    'EntityRecordActionsProps',
    'EntityActionsProviderProps',
    'UseEntityActionsReturn',
    'UseActionsResult',
    'UseDispatchActionResult',
    'DispatchActionVariables',
    'ActionsFetcher',
    'UserVisibleActionTool',
    'ActionDispatchParams',
    'ActionDispatchSuccessResponse',
    // M6
    'WorkflowGraphProps',
    'EntityRecordWorkflowProps',
    'WorkflowGraphProviderProps',
    'StateMachineDefinitionResult',
    'EmphasisClass',
    'WorkflowStateNode',
    'WorkflowTransitionEdge',
    'WorkflowGraphData',
    // Spec-044 — shared editor types (T037)
    'RoleEdit',
    'RoleReference',
    'StateEdit',
    'TransitionEdit',
    'StateMachineLayout',
    'StateMachineEdit',
    'FlowStepEdit',
    'FlowTriggerEdit',
    'OnCompletionHandler',
    'FlowEdit',
    'FlowRun',
    // Spec-044 — fetcher interfaces
    'RolesFetcher',
    'FlowsFetcher',
    // Spec-044 T037a — auth-revoked draft recovery
    'AuthRevokedDraftRecoveryReturn',
    // Spec-044 US1 — Roles props
    'RoleFormProps',
    'RoleFormProviderProps',
    'RoleFormContextValue',
    'RoleSubmitFn',
    'RoleListProps',
    'RoleDetailProps',
    // Spec-044 US3 — State Machines props
    'StateMachineViewerProps',
    'FlowGraphProps',
    'PendingDecisions',
    'PendingDecisionsFetcher',
    'FlowGraphStep',
    'RoleGrantView',
    'RoleGrantsView',
    'StateMachineGraphContextValue',
    'StateMachineGraphProviderProps',
    'StateMachineFormProps',
    'StateMachineFormProviderProps',
    'StateMachineFormContextValue',
    'StateMachineSubmitFn',
    // Spec-044 US4 — Flows props
    'FlowListProps',
    'FlowFormProps',
    'FlowRunHistoryProps',
    'FlowFormProviderProps',
    'FlowFormContextValue',
    'FlowSubmitFn',
    // Spec-045 — schema-output types + parse-result types
    'Ok',
    'Err',
    'Result',
    'ParseError',
    'ResourceFamily',
    'LocalizedContentSchemaOutput',
    'Role',
    'Flow',
    'FlowStep',
    'StateMachine',
    'StateMachineState',
    'StateMachineTransition',
    'ResourceLoadErrorProps',
    'LocaleFieldsetProps',
    'AddLocaleDropdownProps',
    // Sub-spec E — reusable Conversation component
    'ConversationProps',
    'ConversationProviderProps',
    'UseConversationReturn',
    'AskAssistantProps',
    'AskAssistantFetcher',
    'ConversationFetcher',
    'ConversationScope',
    'ConversationTurnView',
    'LlmServiceOption',
    'ConversationSessionRef',
    'ConversationSendResult',
    'ConversationStatus',
    // A contract-required confirmation, decided by an explicit control
    'PendingConfirmationView',
    'ConfirmationDecision',
    'ConnectionRequiredView',
    'ConversationReplyWire',
    'ConversationAcceptedWire',
    'ConversationReplayWire',
    'ConversationSettledWire',
    // Spec 3 — staged-changeset capability
    'ChangesetFetcher',
    'ChangesetView',
    'ChangesetChange',
    'ChangesetDelta',
    'ApplyOutcome',
    // A changeset's dry run
    'DryRunStartOutcome',
    'DryRunView',
    // A staged rule's label, shown and rewritten in the changeset region
    'CheckLabelLocale',
    'CheckLabelText',
    'StagedCheckLabelView',
]);

interface ParsedExports {
    runtime: Set<string>;
    types: Set<string>;
    internalModuleRefs: string[];
}

/** A file's code with comments removed; strings are kept whole, so a `//` or `/*` inside one starts nothing. */
function stripComments(content: string): string {
    return content.replace(
        /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
        (_match, kept: string | undefined) => kept ?? ' ',
    );
}

function parseIndex(): ParsedExports {
    // Comments removed: a comment showing a forbidden `export * from` is prose, not a re-export.
    const source = stripComments(readFileSync(INDEX_PATH, 'utf8'));
    const runtime = new Set<string>();
    const types = new Set<string>();
    const internalModuleRefs: string[] = [];

    // Match `export [type] { A, B, C as D } from './path';`
    const pattern = /export\s+(type\s+)?\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(source)) !== null) {
        const isType = Boolean(match[1]);
        const list = match[2];
        const fromPath = moduleNamed(match[3]!);

        // Banned: re-exports from per-type renderer files, validation internals,
        // or any internal lib path. The only `./` paths we permit are listed
        // explicitly in design §4.3.
        const ALLOWED_INTERNAL_PATHS = new Set([
            // spec-041 — user preferences
            './preferences',
            // spec-040 — i18n chrome
            './i18n/i18n-provider',
            './i18n/use-i18n',
            './i18n/i18n-context',
            './i18n/default-messages',
            './i18n/format-message',
            './i18n/translate-issue',
            './validation/issue-types',
            // spec-036 / ADR-0093 — primitive injection provider
            './provider',
            // Time, injected
            './scheduler',
            './schedules/cron-text',
            './schedules/describe-cron',
            // The dry run's window and pace
            './conversation/changeset-region',
            // M1
            './primitives/field-display',
            './primitives/field-input',
            './context/entity-provider',
            './context/entity-context',
            './context/use-entity-permitted-actions',
            './context-aware/entity-field',
            './context-aware/entity-field-display',
            './context/use-entity-catalog',
            './context/use-user-tool-catalog',
            './validation/compile-field-validator',
            './validation/messages',
            '@zarel-ai/sdk',
            // M2 — forms
            './forms/entity-form',
            './forms/entity-form-provider',
            './forms/entity-form-field',
            './forms/use-entity-form',
            './forms/compile-form-schema',
            './forms/submit-fn',
            // M2 — records
            './records/entity-record-detail',
            './records/use-entity-record',
            './records/records-fetcher',
            // M2 — mutations
            './mutations/use-create-record',
            './mutations/use-update-record',
            './mutations/invalidation-keys',
            // M2 — server errors
            './server-errors/default-mapper',
            './server-errors/violation',
            './server-errors/types',
            // M3 — list
            './list/entity-table',
            './list/entity-table-provider',
            './list/use-entity-table',
            './list/entity-column',
            './list/use-entity-records',
            // M3 — filters
            './filters/filter-expr',
            // M4 — transitions
            './transitions/field-transitions',
            './transitions/entity-record-transitions',
            './transitions/approval-request-queue',
            './transitions/approval-request-detail',
            './transitions/transition-timeline',
            './transitions/hooks/use-approval-requests',
            './transitions/hooks/use-approval-request',
            './transitions/hooks/use-state-machine-events',
            './transitions/hooks/use-create-approval-request',
            './transitions/hooks/use-resolve-approval-request',
            './transitions/invalidation-keys',
            './transitions/state-machine-fetcher',
            // M5 — actions
            './actions/entity-actions',
            './actions/entity-record-actions',
            './actions/entity-actions-provider',
            './actions/use-actions',
            './actions/use-dispatch-action',
            './actions/invalidation-keys',
            './actions/actions-fetcher',
            // M6 — workflow
            './workflow/workflow-graph',
            './workflow/entity-record-workflow',
            './workflow/workflow-graph-provider',
            './workflow/use-state-machine-definition',
            './workflow/types',
            // Spec-044 — contract resource components
            './forms/types',
            './forms/use-auth-revoked-draft-recovery',
            './forms/role-form',
            './forms/role-form-provider',
            './list/role-list',
            './list/role-detail',
            './graph/state-machine-viewer',
            './graph/flow-graph',
            './transitions/hooks/use-pending-decisions',
            './fetchers/pending-decisions-fetcher',
            './graph/state-machine-graph-context',
            './forms/state-machine-form',
            './forms/state-machine-form-provider',
            './list/flow-list',
            './forms/flow-form',
            './list/flow-run-history',
            './forms/flow-form-provider',
            './fetchers/roles-fetcher',
            './fetchers/flows-fetcher',
            // Spec-045 — fetcher schemas + parse helpers + panel fallback +
            // locale resolution helpers + LocaleFieldset/AddLocaleDropdown.
            './fetchers/schemas',
            './forms/resource-load-error',
            './i18n/locale-resolution',
            './forms/locale-fieldset',
            './forms/add-locale-dropdown',
            // Sub-spec E — reusable Conversation component
            './conversation/conversation',
            './conversation/conversation-provider',
            './conversation/use-conversation',
            './conversation/conversation-fetcher',
            './assistant/ask-assistant',
            './assistant/ask-assistant-fetcher',
            './conversation/changeset-fetcher',
            './conversation/types',
            './conversation/send-result',
            // spec 20260818-injected-constraint-checker — the constraint-predicate port
            './validation/field-constraint-provider',
            './validation/use-field-constraint-checker',
            './validation/field-constraint-checker',
        ]);
        if (!ALLOWED_INTERNAL_PATHS.has(fromPath!)) {
            internalModuleRefs.push(fromPath!);
        }

        // Split the brace contents
        for (const raw of list!.split(',')) {
            const cleaned = raw.trim();
            if (!cleaned) continue;
            // Handle `name`, `name as alias` and the inline `type` modifier. The PUBLIC name is the one
            // after `as`: `export { FieldInput as Leaky }` publishes `Leaky`.
            const stripped = cleaned.replace(/^type\s+/, '');
            const name = stripped.split(/\s+as\s+/).pop()!.trim();
            const isInlineType = cleaned.startsWith('type ');
            if (isType || isInlineType) {
                types.add(name);
            } else {
                runtime.add(name);
            }
        }
    }
    // Every other way `index.ts` can publish a name, none of which names a module the allow-list could
    // judge: a star (`export * from`, `export * as ns from`), a list with no `from` (`export { X }` of
    // an imported name) and a declaration of the barrel's own. The barrel is re-exports and nothing
    // else, so each is a leak by shape.
    const unlisted = [
        ...[...source.matchAll(/\bexport\s*\*(?:\s+as\s+\w+)?\s+from\s+['"][^'"]+['"]/g)].map((m) => m[0]),
        ...[...source.matchAll(/\bexport\s+(?:type\s+)?\{[^}]*\}\s*(?!\s*from\b)/g)].map((m) => m[0]),
        ...[...source.matchAll(/\bexport\s+(?:declare\s+)?(?:const|let|var|function|async|class|enum|interface|abstract|default|namespace)\b[^\n]*/g)].map((m) => m[0]),
        ...[...source.matchAll(/\bexport\s+type\s+\w+(?:<[^>]*>)?\s*=[^\n]*/g)].map((m) => m[0]),
    ];
    internalModuleRefs.push(...unlisted);
    return { runtime, types, internalModuleRefs };
}

describe('public surface fitness (SC-011, FR-F02)', () => {
    const parsed = parseIndex();

    it('exports exactly the documented runtime values', () => {
        expect(parsed.runtime).toEqual(EXPECTED_RUNTIME_EXPORTS);
    });

    it('exports exactly the documented type names', () => {
        expect(parsed.types).toEqual(EXPECTED_TYPE_EXPORTS);
    });

    it('does not re-export internal modules outside the documented allow-list', () => {
        expect(parsed.internalModuleRefs).toEqual([]);
    });
});
