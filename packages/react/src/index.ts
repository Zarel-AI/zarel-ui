// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// ───────────────────────────── preferences (spec-041) ─────────────────────────────
export type { UserPreferences } from './preferences/index.js';
export {
    defaultPreferences,
    PreferencesProvider,
    usePreferences,
    PersistedPreferencesProvider,
    PREFERENCES_STORAGE_KEY,
    detectInitialLanguage,
    readStoredPreferences,
    usePreferenceSetters,
} from './preferences/index.js';
export type { PreferencesProviderProps, PreferenceSetters } from './preferences/index.js';

// ───────────────────────────── i18n chrome (spec-040) ─────────────────────────────
// Single host-provided provider + flat key/value catalogs. Library reads
// chrome strings exclusively via useI18n().t(...). Hosts merge their own
// catalog over defaultMessages (host-wins per FR-013a).
export { I18nProvider } from './i18n/i18n-provider.js';
export type { I18nProviderProps } from './i18n/i18n-provider.js';
export { useI18n } from './i18n/use-i18n.js';
export type { I18nContextValue, I18nMessages, LibraryMessageKey } from './i18n/i18n-context.js';
export type { LibraryI18n } from './i18n/use-i18n.js';
export type { ValidationIssue } from './validation/issue-types.js';
export { defaultMessages } from './i18n/default-messages.js';
export { formatMessage } from './i18n/format-message.js';

// ───────────────────────────── Provider (spec-036 / ADR-0093) ─────────────────────────────
// Public extension point: external adopters supply their own visual primitives.
export type { Primitives } from './provider/index.js';
export type {
    ButtonProps, ButtonVariant, ButtonSize,
    InputProps, TextareaProps,
    BadgeProps, BadgeVariant,
    CheckboxProps, DatePickerProps, LabelProps,
    SelectProps, SelectTriggerProps, SelectValueProps,
    SelectContentProps, SelectItemProps,
    DialogProps, DialogContentProps, DialogHeaderProps, DialogFooterProps,
    DialogTitleProps, DialogDescriptionProps,
} from './provider/index.js';
export { PrimitivesProvider, type PrimitivesProviderProps, usePrimitives } from './provider/index.js';

// ───────────────────────────── Schedules ─────────────────────────────
// A schedule's cron said in words, in the reader's language.
export { CronText, type CronTextProps } from './schedules/cron-text.js';
export { describeCron } from './schedules/describe-cron.js';

// ───────────────────────────── Scheduler ─────────────────────────────
// Time, injected: a component that waits reads it from <SchedulerProvider>, never the global timers.
export {
    SchedulerProvider, useScheduler, browserScheduler, createManualScheduler,
    type Scheduler, type CancelScheduled, type ManualScheduler, type SchedulerProviderProps,
} from './scheduler/index.js';

// ───────────────────────────── M1 (carry-forward) ─────────────────────────────
// Pure primitives (composable anywhere — no React context needed)
export { FieldDisplay } from './primitives/field-display.js';
export type { FieldDisplayProps } from './primitives/field-display.js';
export { FieldInput } from './primitives/field-input.js';
export type { FieldInputProps } from './primitives/field-input.js';

// Context-aware (drop-in DX layer)
export { EntityProvider } from './context/entity-provider.js';
export type {
    EntityProviderProps,
    EntityContextValue,
} from './context/entity-context.js';
export { useEntityContext, useOptionalEntityContext } from './context/entity-context.js';
export { useEntityPermittedActions } from './context/use-entity-permitted-actions.js';
export type { EntityPermittedActions, EntityVerb } from './context/use-entity-permitted-actions.js';
export { EntityField } from './context-aware/entity-field.js';
export { EntityFieldDisplay } from './context-aware/entity-field-display.js';
export {
    setDefaultEntityCatalogFetcher,
} from './context/use-entity-catalog.js';
// The catalog's one query key: a host that changes language invalidates it.
export { USER_TOOL_CATALOG_KEY } from './context/use-user-tool-catalog.js';

// Validation compiler (reusable outside any rendering surface).
// Spec-040: emits ValidationIssue ({key, params}) shapes; translate at
// display via translateIssue from the i18n module.
export { compileFieldValidator } from './validation/compile-field-validator.js';
export { translateIssue, parseIssue } from './i18n/translate-issue.js';

// The constraint-predicate PORT (spec 20260818-injected-constraint-checker). This package may not
// import the package that owns the rules (spec-036 FR-001 / ADR-0093), so a host injects them —
// `@zarel-ai/contract-model/field-types`'s `checkFieldConstraints` satisfies this shape verbatim, and
// that assignment is what proves the two agree.
export { FieldConstraintProvider, type FieldConstraintProviderProps } from './validation/field-constraint-provider.js';
export { useFieldConstraintChecker } from './validation/use-field-constraint-checker.js';
export { deferAllConstraints } from './validation/field-constraint-checker.js';
export type {
    FieldConstraintChecker,
    FieldConstraintResult,
    FieldConstraintViolation,
    ConstrainedField,
} from './validation/field-constraint-checker.js';

// Re-export of the SDK type so callers can import it from one place
export type { FieldToolDefinition } from '@zarel-ai/sdk';

// ───────────────────────────── M2 (record surfaces) ─────────────────────────────
// Forms — drop-in
export { EntityForm } from './forms/entity-form.js';
export type { EntityFormProps } from './forms/entity-form.js';

// Forms — compound API
export { EntityFormProvider } from './forms/entity-form-provider.js';
export type { EntityFormProviderProps } from './forms/entity-form-provider.js';
export type { SubmitFn, SubmitFnContext } from './forms/submit-fn.js';
export { EntityFormField } from './forms/entity-form-field.js';
export type { EntityFormFieldProps } from './forms/entity-form-field.js';
export { useEntityForm } from './forms/use-entity-form.js';
export type { UseEntityFormReturn } from './forms/use-entity-form.js';

// Forms — schema compiler
export { compileFormSchema } from './forms/compile-form-schema.js';

// Records — read-only detail + auto-fetch hook
export { EntityRecordDetail } from './records/entity-record-detail.js';
export type { EntityRecordDetailProps } from './records/entity-record-detail.js';
export { useEntityRecord } from './records/use-entity-record.js';
export {
    setDefaultRecordsFetcher,
} from './records/records-fetcher.js';
export type { RecordsFetcher } from './records/records-fetcher.js';

// Mutations — react-query useMutation wrappers
export { useCreateRecord } from './mutations/use-create-record.js';
export { useUpdateRecord } from './mutations/use-update-record.js';
export { recordsInvalidationKey } from './mutations/invalidation-keys.js';

// Server errors — default mapper + types
export { defaultServerErrorMapper } from './server-errors/default-mapper.js';
export { serverViolation } from './server-errors/violation.js';
export type { ServerError, ServerErrorMapper } from './server-errors/types.js';

// ───────────────────────────── M3 (record lists) ─────────────────────────────
// Drop-in
export { EntityTable } from './list/entity-table.js';
export type { EntityTableProps } from './list/entity-table.js';

// Compound API
export { EntityTableProvider } from './list/entity-table-provider.js';
export type { EntityTableProviderProps } from './list/entity-table-provider.js';
export { useEntityTable } from './list/use-entity-table.js';
export type { UseEntityTableReturn } from './list/use-entity-table.js';

// Hybrid override marker (children of EntityTable or compound provider)
export { EntityColumn } from './list/entity-column.js';
export type { EntityColumnProps } from './list/entity-column.js';

// Lower-level data hook + invalidation key helper
export { useEntityRecords, recordsListInvalidationKey } from './list/use-entity-records.js';
export type { UseEntityRecordsOptions, UseEntityRecordsReturn } from './list/use-entity-records.js';

// Filter primitives
export { canonicaliseFilterValue } from './filters/filter-expr.js';

// Re-export of M3 SDK wire types so callers can import from one place
export type {
    FilterOp,
    FilterExpr,
    FilterValue,
    SortDir,
    SortSpec,
} from '@zarel-ai/sdk';

// ───────────────────────────── M4 (state machine UX) ─────────────────────────────

// Components — public surface (5 components + 5 hooks + 2 helpers + 1 fetcher registry)
export { FieldTransitions } from './transitions/field-transitions.js';
export type { FieldTransitionsProps } from './transitions/field-transitions.js';

export { EntityRecordTransitions } from './transitions/entity-record-transitions.js';
export type { EntityRecordTransitionsProps } from './transitions/entity-record-transitions.js';

export { ApprovalRequestQueue } from './transitions/approval-request-queue.js';
export type { ApprovalRequestQueueProps } from './transitions/approval-request-queue.js';

export { ApprovalRequestDetail } from './transitions/approval-request-detail.js';
export type { ApprovalRequestDetailProps } from './transitions/approval-request-detail.js';

export { TransitionTimeline } from './transitions/transition-timeline.js';
export type { TransitionTimelineProps } from './transitions/transition-timeline.js';

// Hooks
export { useApprovalRequests } from './transitions/hooks/use-approval-requests.js';
export {
    usePendingDecisions,
    PENDING_APPROVAL_REQUESTS_KEY,
    PENDING_PUBLICATIONS_KEY,
    type PendingDecisions,
} from './transitions/hooks/use-pending-decisions.js';
export {
    setDefaultPendingDecisionsFetcher,
    getDefaultPendingDecisionsFetcher,
    requireDefaultPendingDecisionsFetcher,
    type PendingDecisionsFetcher,
} from './fetchers/pending-decisions-fetcher.js';
export { useApprovalRequest } from './transitions/hooks/use-approval-request.js';
export {
    useStateMachineEvents,
} from './transitions/hooks/use-state-machine-events.js';
export type { UseStateMachineEventsParams } from './transitions/hooks/use-state-machine-events.js';
export { useCreateApprovalRequest } from './transitions/hooks/use-create-approval-request.js';
export {
    useResolveApprovalRequest,
} from './transitions/hooks/use-resolve-approval-request.js';
export type { ResolveTransitionVariables } from './transitions/hooks/use-resolve-approval-request.js';

// Cache key helpers
export {
    APPROVAL_REQUESTS_KEY,
    approvalRequestsKey,
    approvalRequestKey,
    stateMachineEventsKey,
    stateMachineInstancesKey,
} from './transitions/invalidation-keys.js';

// Fetcher registry (mirrors M2's setDefaultRecordsFetcher)
export {
    setDefaultStateMachineFetcher,
    getDefaultStateMachineFetcher,
} from './transitions/state-machine-fetcher.js';
export type { StateMachineFetcher } from './transitions/state-machine-fetcher.js';

// Re-export of M4 SDK types
export type {
    UserVisibleTransitionTool,
    Transition,
} from '@zarel-ai/sdk';

// ───────────────────────────── M5 (actions) ─────────────────────────────

// Components — public surface (2 components + 1 provider)
export { EntityActions } from './actions/entity-actions.js';
export type { EntityActionsProps } from './actions/entity-actions.js';

export { EntityRecordActions } from './actions/entity-record-actions.js';
export type { EntityRecordActionsProps } from './actions/entity-record-actions.js';

// Compound API
export {
    EntityActionsProvider,
    useEntityActions,
} from './actions/entity-actions-provider.js';
export type {
    EntityActionsProviderProps,
    UseEntityActionsReturn,
} from './actions/entity-actions-provider.js';

// Hooks
export { useActions } from './actions/use-actions.js';
export type { UseActionsResult } from './actions/use-actions.js';
export { useDispatchAction } from './actions/use-dispatch-action.js';
export type {
    UseDispatchActionResult,
    DispatchActionVariables,
} from './actions/use-dispatch-action.js';

// Cache key helpers
export { actionDispatchesKey } from './actions/invalidation-keys.js';

// Fetcher registry
export {
    setDefaultActionsFetcher,
    getDefaultActionsFetcher,
} from './actions/actions-fetcher.js';
export type { ActionsFetcher } from './actions/actions-fetcher.js';

// Re-export of M5 SDK types
export type {
    UserVisibleActionTool,
    ActionDispatchParams,
    ActionDispatchSuccessResponse,
} from '@zarel-ai/sdk';

// ───────────────────────────── M6 (workflow graph) ─────────────────────────────

// Components — public surface (drop-in + convenience + provider/hook)
export { WorkflowGraph } from './workflow/workflow-graph.js';
export type { WorkflowGraphProps } from './workflow/workflow-graph.js';

export { EntityRecordWorkflow } from './workflow/entity-record-workflow.js';
export type { EntityRecordWorkflowProps } from './workflow/entity-record-workflow.js';

// Compound API
export {
    WorkflowGraphProvider,
    useWorkflowGraph,
} from './workflow/workflow-graph-provider.js';
export type { WorkflowGraphProviderProps } from './workflow/workflow-graph-provider.js';

// Hooks
export { useStateMachineDefinition } from './workflow/use-state-machine-definition.js';
export type { StateMachineDefinitionResult } from './workflow/use-state-machine-definition.js';

// Internal data shapes used by the compound API
export type {
    EmphasisClass,
    WorkflowStateNode,
    WorkflowTransitionEdge,
    WorkflowGraphData,
} from './workflow/types.js';

// ───────────────────────────── Spec-044 (contract resource components) ─────────────────────────────

// T037/T038 — shared in-memory editor types for Roles / Policies /
// State Machines / Flows. See data-model.md §2-§6 and
// contracts/library-public-surface.md "Shared types re-exports".
export type {
    RoleEdit,
    RoleReference,
    StateEdit,
    TransitionEdit,
    StateMachineLayout,
    StateMachineEdit,
    FlowStepEdit,
    FlowTriggerEdit,
    OnCompletionHandler,
    FlowEdit,
    FlowRun,
} from './forms/types.js';

// T023-T026 — fetcher registries for the four new resource families.
// Mirrors the existing setDefaultRecordsFetcher / setDefaultStateMachineFetcher
// pattern; consumers register once at app startup with their concrete client.
export {
    setDefaultRolesFetcher,
    getDefaultRolesFetcher,
    requireDefaultRolesFetcher,
} from './fetchers/roles-fetcher.js';
export type { RolesFetcher, RoleGrantView, RoleGrantsView } from './fetchers/roles-fetcher.js';

export {
    setDefaultFlowsFetcher,
    getDefaultFlowsFetcher,
    requireDefaultFlowsFetcher,
} from './fetchers/flows-fetcher.js';
export type { FlowsFetcher } from './fetchers/flows-fetcher.js';

// T037a — shared "auth revoked mid-edit" draft recovery hook (FR-020).
export {
    useAuthRevokedDraftRecovery,
    isAuthRevokedError,
} from './forms/use-auth-revoked-draft-recovery.js';
export type { AuthRevokedDraftRecoveryReturn } from './forms/use-auth-revoked-draft-recovery.js';

// US1 — Roles (T043-T047)
export { RoleForm } from './forms/role-form.js';
export type { RoleFormProps } from './forms/role-form.js';
export { RoleFormProvider, useRoleForm } from './forms/role-form-provider.js';
export type { RoleFormProviderProps, RoleFormContextValue, RoleSubmitFn } from './forms/role-form-provider.js';
export { RoleList } from './list/role-list.js';
export type { RoleListProps } from './list/role-list.js';
export { RoleDetail } from './list/role-detail.js';
export type { RoleDetailProps } from './list/role-detail.js';

// US2 — Policies: the PolicyMatrix family was removed (Sub-spec C; unused).

// US3 — State Machines (T078-T082)
export { FlowGraph, flowGraphModel } from './graph/flow-graph.js';
export type { FlowGraphProps, FlowGraphStep } from './graph/flow-graph.js';
export { StateMachineViewer } from './graph/state-machine-viewer.js';
export type { StateMachineViewerProps } from './graph/state-machine-viewer.js';
export {
    StateMachineGraphProvider,
    useStateMachineGraph,
    computeDagreLayout,
} from './graph/state-machine-graph-context.js';
export type {
    StateMachineGraphContextValue,
    StateMachineGraphProviderProps,
} from './graph/state-machine-graph-context.js';
export { StateMachineForm } from './forms/state-machine-form.js';
export type { StateMachineFormProps } from './forms/state-machine-form.js';
export { StateMachineFormProvider, useStateMachineForm } from './forms/state-machine-form-provider.js';
export type {
    StateMachineFormProviderProps,
    StateMachineFormContextValue,
    StateMachineSubmitFn,
} from './forms/state-machine-form-provider.js';

// US4 — Flows (T092-T096)
export { FlowList } from './list/flow-list.js';
export type { FlowListProps } from './list/flow-list.js';
export { FlowForm } from './forms/flow-form.js';
export type { FlowFormProps } from './forms/flow-form.js';
export { FlowRunHistory } from './list/flow-run-history.js';
export type { FlowRunHistoryProps } from './list/flow-run-history.js';
export { FlowFormProvider, useFlowForm } from './forms/flow-form-provider.js';
export type {
    FlowFormProviderProps,
    FlowFormContextValue,
    FlowSubmitFn,
} from './forms/flow-form-provider.js';


// Spec-045 — fetcher schemas + parse helpers (T020-T024)
export {
    parseWith,
    isParseError,
    ok,
    err,
    isOk,
    isErr,
    type Ok,
    type Err,
    type Result,
    type ParseError,
    type ResourceFamily,
    localizedContentSchema,
    type LocalizedContentSchemaOutput,
    roleSchema,
    roleListSchema,
    roleDetailSchema,
    type Role,
    flowSchema,
    flowListSchema,
    flowDetailSchema,
    type Flow,
    type FlowStep,
    stateMachineSchema,
    type StateMachine,
    type StateMachineState,
    type StateMachineTransition,
} from './fetchers/schemas/index.js';

export { ResourceLoadError, type ResourceLoadErrorProps } from './forms/resource-load-error.js';

// Spec-045 — locale-resolution helpers (T035) + LocaleFieldset + AddLocaleDropdown (T041, T043)
export {
    resolveLabel,
    localizedField,
    setLocalizedField,
    localesToRender,
} from './i18n/locale-resolution.js';
export { LocaleFieldset, type LocaleFieldsetProps } from './forms/locale-fieldset.js';
export { AddLocaleDropdown, CURATED_LOCALES, type AddLocaleDropdownProps } from './forms/add-locale-dropdown.js';

// Sub-spec E — reusable Conversation component (runtime/contract conversation over the injected
// ConversationFetcher registry; injected primitives + i18n; ADR-0093/0094/0087/0104).
export { Conversation, type ConversationProps } from './conversation/conversation.js';
export { ConversationProvider, type ConversationProviderProps } from './conversation/conversation-provider.js';
export { useConversation, type UseConversationReturn } from './conversation/use-conversation.js';
// a button that starts a conversation with the contract assistant from a suggested instruction.
export { AskAssistant, type AskAssistantProps } from './assistant/ask-assistant.js';
export {
    setDefaultAskAssistantFetcher,
    getDefaultAskAssistantFetcher,
    type AskAssistantFetcher,
} from './assistant/ask-assistant-fetcher.js';
export {
    setDefaultConversationFetcher,
    getDefaultConversationFetcher,
    type ConversationFetcher,
} from './conversation/conversation-fetcher.js';
export {
    conversationSendResultOf,
    conversationSendResultOfAnswer,
    type ConversationAcceptedWire,
    type ConversationReplayWire,
    type ConversationReplyWire,
    type ConversationSettledWire,
} from './conversation/send-result.js';
// Spec 3 — opt-in staged-changeset capability (contract-assistant UX).
export {
    setDefaultChangesetFetcher,
    getDefaultChangesetFetcher,
    type ChangesetFetcher,
} from './conversation/changeset-fetcher.js';
// The dry run's window and pace, one source for every surface that runs one.
export { DRY_RUN_WINDOW_DAYS, DRY_RUN_POLL_MS } from './conversation/changeset-region.js';
export type {
    ConversationScope,
    ConversationTurnView,
    LlmServiceOption,
    ConversationSessionRef,
    ConversationSendResult,
    ConversationStatus,
    PendingConfirmationView,
    ConnectionRequiredView,
    ConfirmationDecision,
    ChangesetView,
    ChangesetChange,
    ChangesetDelta,
    ApplyOutcome,
    DryRunStartOutcome,
    DryRunView,
    CheckLabelLocale,
    CheckLabelText,
    StagedCheckLabelView,
} from './conversation/types.js';
