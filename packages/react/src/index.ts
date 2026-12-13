// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// ───────────────────────────── preferences (spec-041) ─────────────────────────────
export type { UserPreferences } from './preferences';
export {
    defaultPreferences,
    PreferencesProvider,
    usePreferences,
    PersistedPreferencesProvider,
    PREFERENCES_STORAGE_KEY,
    detectInitialLanguage,
    readStoredPreferences,
    usePreferenceSetters,
} from './preferences';
export type { PreferencesProviderProps, PreferenceSetters } from './preferences';

// ───────────────────────────── i18n chrome (spec-040) ─────────────────────────────
// Single host-provided provider + flat key/value catalogs. Library reads
// chrome strings exclusively via useI18n().t(...). Hosts merge their own
// catalog over defaultMessages (host-wins per FR-013a).
export { I18nProvider } from './i18n/i18n-provider';
export type { I18nProviderProps } from './i18n/i18n-provider';
export { useI18n } from './i18n/use-i18n';
export type { I18nContextValue, I18nMessages, LibraryMessageKey } from './i18n/i18n-context';
export type { LibraryI18n } from './i18n/use-i18n';
export type { ValidationIssue } from './validation/issue-types';
export { defaultMessages } from './i18n/default-messages';
export { formatMessage } from './i18n/format-message';

// ───────────────────────────── Provider (spec-036 / ADR-0093) ─────────────────────────────
// Public extension point: external adopters supply their own visual primitives.
export type { Primitives } from './provider';
export type {
    ButtonProps, ButtonVariant, ButtonSize,
    InputProps, TextareaProps,
    BadgeProps, BadgeVariant,
    CheckboxProps, DatePickerProps, LabelProps,
    SelectProps, SelectTriggerProps, SelectValueProps,
    SelectContentProps, SelectItemProps,
    DialogProps, DialogContentProps, DialogHeaderProps, DialogFooterProps,
    DialogTitleProps, DialogDescriptionProps,
} from './provider';
export { PrimitivesProvider, type PrimitivesProviderProps, usePrimitives } from './provider';

// ───────────────────────────── Scheduler ─────────────────────────────
// Time, injected: a component that waits reads it from <SchedulerProvider>, never the global timers.
export {
    SchedulerProvider, useScheduler, browserScheduler, createManualScheduler,
    type Scheduler, type CancelScheduled, type ManualScheduler, type SchedulerProviderProps,
} from './scheduler';

// ───────────────────────────── M1 (carry-forward) ─────────────────────────────
// Pure primitives (composable anywhere — no React context needed)
export { FieldDisplay } from './primitives/field-display';
export type { FieldDisplayProps } from './primitives/field-display';
export { FieldInput } from './primitives/field-input';
export type { FieldInputProps } from './primitives/field-input';

// Context-aware (drop-in DX layer)
export { EntityProvider } from './context/entity-provider';
export type {
    EntityProviderProps,
    EntityContextValue,
} from './context/entity-context';
export { useEntityContext, useOptionalEntityContext } from './context/entity-context';
export { useEntityPermittedActions } from './context/use-entity-permitted-actions';
export type { EntityPermittedActions, EntityVerb } from './context/use-entity-permitted-actions';
export { EntityField } from './context-aware/entity-field';
export { EntityFieldDisplay } from './context-aware/entity-field-display';
export {
    setDefaultEntityCatalogFetcher,
} from './context/use-entity-catalog';
// The catalog's one query key: a host that changes language invalidates it.
export { USER_TOOL_CATALOG_KEY } from './context/use-user-tool-catalog';

// Validation compiler (reusable outside any rendering surface).
// Spec-040: emits ValidationIssue ({key, params}) shapes; translate at
// display via translateIssue from the i18n module.
export { compileFieldValidator } from './validation/compile-field-validator';
export { translateIssue, parseIssue } from './i18n/translate-issue';

// The constraint-predicate PORT (spec 20260818-injected-constraint-checker). This package may not
// import the package that owns the rules (spec-036 FR-001 / ADR-0093), so a host injects them —
// `@zarel-ai/contract-model/field-types`'s `checkFieldConstraints` satisfies this shape verbatim, and
// that assignment is what proves the two agree.
export { FieldConstraintProvider, type FieldConstraintProviderProps } from './validation/field-constraint-provider';
export { useFieldConstraintChecker } from './validation/use-field-constraint-checker';
export { deferAllConstraints } from './validation/field-constraint-checker';
export type {
    FieldConstraintChecker,
    FieldConstraintResult,
    FieldConstraintViolation,
    ConstrainedField,
} from './validation/field-constraint-checker';

// Re-export of the SDK type so callers can import it from one place
export type { FieldToolDefinition } from '@zarel-ai/sdk';

// ───────────────────────────── M2 (record surfaces) ─────────────────────────────
// Forms — drop-in
export { EntityForm } from './forms/entity-form';
export type { EntityFormProps } from './forms/entity-form';

// Forms — compound API
export { EntityFormProvider } from './forms/entity-form-provider';
export type { EntityFormProviderProps } from './forms/entity-form-provider';
export type { SubmitFn, SubmitFnContext } from './forms/submit-fn';
export { EntityFormField } from './forms/entity-form-field';
export type { EntityFormFieldProps } from './forms/entity-form-field';
export { useEntityForm } from './forms/use-entity-form';
export type { UseEntityFormReturn } from './forms/use-entity-form';

// Forms — schema compiler
export { compileFormSchema } from './forms/compile-form-schema';

// Records — read-only detail + auto-fetch hook
export { EntityRecordDetail } from './records/entity-record-detail';
export type { EntityRecordDetailProps } from './records/entity-record-detail';
export { useEntityRecord } from './records/use-entity-record';
export {
    setDefaultRecordsFetcher,
} from './records/records-fetcher';
export type { RecordsFetcher } from './records/records-fetcher';

// Mutations — react-query useMutation wrappers
export { useCreateRecord } from './mutations/use-create-record';
export { useUpdateRecord } from './mutations/use-update-record';
export { recordsInvalidationKey } from './mutations/invalidation-keys';

// Server errors — default mapper + types
export { defaultServerErrorMapper } from './server-errors/default-mapper';
export { serverViolation } from './server-errors/violation';
export type { ServerError, ServerErrorMapper } from './server-errors/types';

// ───────────────────────────── M3 (record lists) ─────────────────────────────
// Drop-in
export { EntityTable } from './list/entity-table';
export type { EntityTableProps } from './list/entity-table';

// Compound API
export { EntityTableProvider } from './list/entity-table-provider';
export type { EntityTableProviderProps } from './list/entity-table-provider';
export { useEntityTable } from './list/use-entity-table';
export type { UseEntityTableReturn } from './list/use-entity-table';

// Hybrid override marker (children of EntityTable or compound provider)
export { EntityColumn } from './list/entity-column';
export type { EntityColumnProps } from './list/entity-column';

// Lower-level data hook + invalidation key helper
export { useEntityRecords, recordsListInvalidationKey } from './list/use-entity-records';
export type { UseEntityRecordsOptions, UseEntityRecordsReturn } from './list/use-entity-records';

// Filter primitives
export { canonicaliseFilterValue } from './filters/filter-expr';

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
export { FieldTransitions } from './transitions/field-transitions';
export type { FieldTransitionsProps } from './transitions/field-transitions';

export { EntityRecordTransitions } from './transitions/entity-record-transitions';
export type { EntityRecordTransitionsProps } from './transitions/entity-record-transitions';

export { ApprovalRequestQueue } from './transitions/approval-request-queue';
export type { ApprovalRequestQueueProps } from './transitions/approval-request-queue';

export { ApprovalRequestDetail } from './transitions/approval-request-detail';
export type { ApprovalRequestDetailProps } from './transitions/approval-request-detail';

export { TransitionTimeline } from './transitions/transition-timeline';
export type { TransitionTimelineProps } from './transitions/transition-timeline';

// Hooks
export { useApprovalRequests } from './transitions/hooks/use-approval-requests';
export { useApprovalRequest } from './transitions/hooks/use-approval-request';
export {
    useStateMachineEvents,
} from './transitions/hooks/use-state-machine-events';
export type { UseStateMachineEventsParams } from './transitions/hooks/use-state-machine-events';
export { useCreateApprovalRequest } from './transitions/hooks/use-create-approval-request';
export {
    useResolveApprovalRequest,
} from './transitions/hooks/use-resolve-approval-request';
export type { ResolveTransitionVariables } from './transitions/hooks/use-resolve-approval-request';

// Cache key helpers
export {
    APPROVAL_REQUESTS_KEY,
    approvalRequestsKey,
    approvalRequestKey,
    stateMachineEventsKey,
    stateMachineInstancesKey,
} from './transitions/invalidation-keys';

// Fetcher registry (mirrors M2's setDefaultRecordsFetcher)
export {
    setDefaultStateMachineFetcher,
    getDefaultStateMachineFetcher,
} from './transitions/state-machine-fetcher';
export type { StateMachineFetcher } from './transitions/state-machine-fetcher';

// Re-export of M4 SDK types
export type {
    UserVisibleTransitionTool,
    Transition,
} from '@zarel-ai/sdk';

// ───────────────────────────── M5 (actions) ─────────────────────────────

// Components — public surface (2 components + 1 provider)
export { EntityActions } from './actions/entity-actions';
export type { EntityActionsProps } from './actions/entity-actions';

export { EntityRecordActions } from './actions/entity-record-actions';
export type { EntityRecordActionsProps } from './actions/entity-record-actions';

// Compound API
export {
    EntityActionsProvider,
    useEntityActions,
} from './actions/entity-actions-provider';
export type {
    EntityActionsProviderProps,
    UseEntityActionsReturn,
} from './actions/entity-actions-provider';

// Hooks
export { useActions } from './actions/use-actions';
export type { UseActionsResult } from './actions/use-actions';
export { useDispatchAction } from './actions/use-dispatch-action';
export type {
    UseDispatchActionResult,
    DispatchActionVariables,
} from './actions/use-dispatch-action';

// Cache key helpers
export { actionDispatchesKey } from './actions/invalidation-keys';

// Fetcher registry
export {
    setDefaultActionsFetcher,
    getDefaultActionsFetcher,
} from './actions/actions-fetcher';
export type { ActionsFetcher } from './actions/actions-fetcher';

// Re-export of M5 SDK types
export type {
    UserVisibleActionTool,
    ActionDispatchParams,
    ActionDispatchSuccessResponse,
} from '@zarel-ai/sdk';

// ───────────────────────────── M6 (workflow graph) ─────────────────────────────

// Components — public surface (drop-in + convenience + provider/hook)
export { WorkflowGraph } from './workflow/workflow-graph';
export type { WorkflowGraphProps } from './workflow/workflow-graph';

export { EntityRecordWorkflow } from './workflow/entity-record-workflow';
export type { EntityRecordWorkflowProps } from './workflow/entity-record-workflow';

// Compound API
export {
    WorkflowGraphProvider,
    useWorkflowGraph,
} from './workflow/workflow-graph-provider';
export type { WorkflowGraphProviderProps } from './workflow/workflow-graph-provider';

// Hooks
export { useStateMachineDefinition } from './workflow/use-state-machine-definition';
export type { StateMachineDefinitionResult } from './workflow/use-state-machine-definition';

// Internal data shapes used by the compound API
export type {
    EmphasisClass,
    WorkflowStateNode,
    WorkflowTransitionEdge,
    WorkflowGraphData,
} from './workflow/types';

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
} from './forms/types';

// T023-T026 — fetcher registries for the four new resource families.
// Mirrors the existing setDefaultRecordsFetcher / setDefaultStateMachineFetcher
// pattern; consumers register once at app startup with their concrete client.
export {
    setDefaultRolesFetcher,
    getDefaultRolesFetcher,
    requireDefaultRolesFetcher,
} from './fetchers/roles-fetcher';
export type { RolesFetcher } from './fetchers/roles-fetcher';

export {
    setDefaultFlowsFetcher,
    getDefaultFlowsFetcher,
    requireDefaultFlowsFetcher,
} from './fetchers/flows-fetcher';
export type { FlowsFetcher } from './fetchers/flows-fetcher';

// T037a — shared "auth revoked mid-edit" draft recovery hook (FR-020).
export {
    useAuthRevokedDraftRecovery,
    isAuthRevokedError,
} from './forms/use-auth-revoked-draft-recovery';
export type { AuthRevokedDraftRecoveryReturn } from './forms/use-auth-revoked-draft-recovery';

// US1 — Roles (T043-T047)
export { RoleForm } from './forms/role-form';
export type { RoleFormProps } from './forms/role-form';
export { RoleFormProvider, useRoleForm } from './forms/role-form-provider';
export type { RoleFormProviderProps, RoleFormContextValue, RoleSubmitFn } from './forms/role-form-provider';
export { RoleList } from './list/role-list';
export type { RoleListProps } from './list/role-list';
export { RoleDetail } from './list/role-detail';
export type { RoleDetailProps } from './list/role-detail';

// US2 — Policies: the PolicyMatrix family was removed (Sub-spec C; unused).

// US3 — State Machines (T078-T082)
export { StateMachineViewer } from './graph/state-machine-viewer';
export type { StateMachineViewerProps } from './graph/state-machine-viewer';
export {
    StateMachineGraphProvider,
    useStateMachineGraph,
    computeDagreLayout,
} from './graph/state-machine-graph-context';
export type {
    StateMachineGraphContextValue,
    StateMachineGraphProviderProps,
} from './graph/state-machine-graph-context';
export { StateMachineForm } from './forms/state-machine-form';
export type { StateMachineFormProps } from './forms/state-machine-form';
export { StateMachineFormProvider, useStateMachineForm } from './forms/state-machine-form-provider';
export type {
    StateMachineFormProviderProps,
    StateMachineFormContextValue,
    StateMachineSubmitFn,
} from './forms/state-machine-form-provider';

// US4 — Flows (T092-T096)
export { FlowList } from './list/flow-list';
export type { FlowListProps } from './list/flow-list';
export { FlowForm } from './forms/flow-form';
export type { FlowFormProps } from './forms/flow-form';
export { FlowRunHistory } from './list/flow-run-history';
export type { FlowRunHistoryProps } from './list/flow-run-history';
export { FlowFormProvider, useFlowForm } from './forms/flow-form-provider';
export type {
    FlowFormProviderProps,
    FlowFormContextValue,
    FlowSubmitFn,
} from './forms/flow-form-provider';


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
} from './fetchers/schemas';

export { ResourceLoadError, type ResourceLoadErrorProps } from './forms/resource-load-error';

// Spec-045 — locale-resolution helpers (T035) + LocaleFieldset + AddLocaleDropdown (T041, T043)
export {
    resolveLabel,
    localizedField,
    setLocalizedField,
    localesToRender,
} from './i18n/locale-resolution';
export { LocaleFieldset, type LocaleFieldsetProps } from './forms/locale-fieldset';
export { AddLocaleDropdown, CURATED_LOCALES, type AddLocaleDropdownProps } from './forms/add-locale-dropdown';

// Sub-spec E — reusable Conversation component (runtime/contract conversation over the injected
// ConversationFetcher registry; injected primitives + i18n; ADR-0093/0094/0087/0104).
export { Conversation, type ConversationProps } from './conversation/conversation';
export { ConversationProvider, type ConversationProviderProps } from './conversation/conversation-provider';
export { useConversation, type UseConversationReturn } from './conversation/use-conversation';
export {
    setDefaultConversationFetcher,
    getDefaultConversationFetcher,
    type ConversationFetcher,
} from './conversation/conversation-fetcher';
export {
    conversationSendResultOf,
    conversationSendResultOfAnswer,
    type ConversationAcceptedWire,
    type ConversationReplayWire,
    type ConversationReplyWire,
    type ConversationSettledWire,
} from './conversation/send-result';
// Spec 3 — opt-in staged-changeset capability (contract-assistant UX).
export {
    setDefaultChangesetFetcher,
    getDefaultChangesetFetcher,
    type ChangesetFetcher,
} from './conversation/changeset-fetcher';
// The dry run's window and pace, one source for every surface that runs one.
export { DRY_RUN_WINDOW_DAYS, DRY_RUN_POLL_MS } from './conversation/changeset-region';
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
} from './conversation/types';
