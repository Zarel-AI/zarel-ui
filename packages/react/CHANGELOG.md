# Changelog — `@zarel-ai/react`

This file starts at 0.7.0 because that is where the package first broke a type it had
published. Nothing before it is reconstructed: a changelog written backwards from a diff is
a guess about intent, and this one is meant to be quotable.

**This package has not shipped to a registry.** Re-measured 2026-09-05: `@zarel-ai/react` is
still `Not Found` — but `@zarel-ai/sdk` is **published at 0.6.0**, which the sentence here
previously denied. So a consumer cannot yet be broken by anything in THIS package, while the
SDK's own changelog now has to carry its surface changes for real.

## 0.7.0 — unreleased

### Removed — `<SkillForm>`, `<SkillList>`, the skills fetcher and schemas (breaking)

The contract language declares no `skills:` section any more, so `SkillForm`, `SkillFormProvider`,
`useSkillForm`, `SkillList`, `SkillEdit`, `SkillsFetcher` with its `setDefault…`/`get…`/`require…` registry, and
`skillSchema`/`skillListSchema`/`skillDetailSchema` are gone from the public surface, with the `skills.*` message keys.

### Changed — a component that waits reads its time from `<SchedulerProvider>`, which an application mounts

`useDebouncedValue` (behind the reference picker) and the conversation's dry-run polling read time from the `Scheduler`
of the nearest `<SchedulerProvider>` instead of the global timers, and `useScheduler()` throws
`common.schedulerProviderMissing` without one. So does every `<Conversation>` (its changeset region reads the scheduler
whether or not a dry run is ever asked for), every reference picker, and `@zarel-ai/web-auth`'s `<AuthProvider>`. **An application mounts `<SchedulerProvider>` at its root**; given no
`scheduler`, it uses `browserScheduler`, the browser's own timers. A test hands it `createManualScheduler()` and moves
time with `advance(ms)`. `DRY_RUN_WINDOW_DAYS` and `DRY_RUN_POLL_MS` are exported, so a surface running a dry run reads
the one window and pace.

### Added — `APPROVAL_REQUESTS_KEY`, the prefix every approval-request read is cached under

A held write's request now carries each guard's declared prompt in the reader's language (`guards[].prompt`), and the
queue, the detail page and the decision dialog read a guard by it, by its name only when the contract declares none.
An application that switches language invalidates `APPROVAL_REQUESTS_KEY` so the requests are read again in the new
one; the decision and create hooks invalidate the same key.

### Changed — an approval request reads by its labels, with its record's values and a local time

`<ApprovalRequestQueue>`, `<ApprovalRequestDetail>` and the decision dialog named a request by its declared names
(`stop_orders #7`, `status: requested → approved`, `back_office`) and showed an ISO timestamp. They now read the entity,
field, states and roles by the labels the user's catalog carries in the reader's language ("Órdenes Stop-Loss #7",
"Estado: Solicitada → Aprobada", "Back Office"), show the record's summary fields under the request (the fields a create
must give, read through the records fetcher as the reader), and format the time in the reader's locale. A name the
catalog does not label, or a host with no catalog fetcher, reads as the name, as before. New export:
`USER_TOOL_CATALOG_KEY`, the catalog's one query key, for a host to invalidate when its language changes.

### Changed — a degraded field's two dev-only hints say what happens, not a plan's label

`common.degradedFilterHint` read "M1 fallback — equality only" ("Reserva M1 — solo igualdad"), and a field of a type
this copy of the library does not know carried an untranslated "M1 fallback" badge. The hint now reads "Only equality
filters for this field type" ("Solo filtros de igualdad para este tipo de campo"), and the badge is the new catalogue
key `common.unknownFieldTypeBadge`, "Shown as text" ("Se muestra como texto"). Both still render only outside
production.

### Changed — `<EntityActions>` opens a `create` or `update` action's form, and picks between actions on one verb

A click used to dispatch with no input, which a `create` could only fail and an `update` could only leave as it was. It
now opens the verb's `<EntityForm>` and dispatches under the action's name. Several actions on one verb are one button
opening a picker. New props: `verbs`, `inputFieldsFor`, `inline`, and `submitWhenPristine` on `<EntityForm>`.

An update form no longer validates a field it does not offer, which made Save do nothing when a read grant withheld a
required one.

### Removed — `notes` on an action's dispatch

The confirm dialog's textarea, `dispatchAction`'s `notes` and the `actions.notesLabel` and `actions.notesPlaceholder` keys. The
server read it nowhere.

### Changed — `useActions(entity, recordId)` honours `recordId`

The parameter was ignored, so a record's panel carried every action of its entity, a `create`
among them, and an entity-level panel offered `update` and `delete` buttons the dispatch route
could only refuse with `400 record_id_required`. With a `recordId` the hook now returns the
actions whose verb names a record (`read`, `update`, `delete`); without one, the entity-level
ones (`create`, `list`). `<EntityActions>`, `<EntityRecordActions>` and `<EntityActionsProvider>`
read it, so each shows only the actions it can dispatch.

### Fixed — `<ApprovalRequestQueue>`'s empty state names only the filters it applied

`entityFilter={[]}` is a filter to no entities: it keeps no row, and the empty state now says the
filters matched nothing, where it used to say nothing was pending. And with no roles in context
(no `<EntityProvider>`), the default view sends no role filter, so its empty state no longer
claims one.

### Fixed — a composite input announces the `labelOverride` it shows

`<FieldInput labelOverride>` showed the override in its visible label while the group an `address`,
`geolocation`, `period` or `enum[]` input renders around its controls was still named from the
field's own label, so a screen reader announced a name the page did not show. The group is now
named by the label text `FieldInput` displays.

### Changed — no generic Save on a verb the bare record surface refuses

The bare `/runtime/records` surface answers `action_required` for a create, update or delete that
carries a named action, and the catalogue now says which those are (`requires_named_action`).
`<EntityForm>` with no `submitFn` renders an alert in place of a form whose Save could only be
refused; `<EntityFormProvider>`'s default submit sends no write for one and shows the same message.
A `submitFn` owns its mutation and is unaffected. `useEntityPermittedActions()` gains
`requiresNamedAction(verb)` — a new required member of `EntityPermittedActions`, so a test double
implementing that interface must add it; `can(verb)` still answers permission alone.

### Changed — `<Conversation>` renders an assistant turn's Markdown

An assistant turn in `<Conversation>` was shown as raw text, so the model's `**Account #6**` kept
its asterisks. It now renders through the same sanitized, lazily loaded renderer a
`markdown` field's display uses, as untrusted text: no image and no link the model wrote is
rendered (a link's words are), and a single line break is kept. A person's own turn and an error
turn are still shown as written.

### Changed — `ChangesetView` carries a `delta`, not `changes` and `changeCount` (breaking)

`ChangesetView.changes` and `.changeCount` are replaced by `delta: ChangesetDelta`, which is
`{ kind: 'changes', changes }` or `{ kind: 'unavailable', message }`. A host whose read answered no
diff had only an empty list to hand over, and the region rendered it as "0 changes". The
region now says why the delta is unavailable and offers no Apply then, nor while a re-stage's read
has not settled or has failed; a failed read is said with a Retry, and is never retried on its own.
`useI18n()` answers one object per context value, so `t` no longer changes identity on every render.

### Changed — `<FlowForm>` edits the flow declaration, and `FlowEdit` is the SDK's `ContractFlowInput` (breaking)

`FlowEdit` was `{ name, i18n, steps: { id, name, capability, prompt?, config? }[], on_completion? }`,
which `POST /contract/flows` and `PUT /contract/flows/{name}` refuse on every save — no `trigger`, no
step `input`, and an `i18n` the body has no word for. It is now `ContractFlowInput` from
`@zarel-ai/sdk`, the published body, and the form edits every member of it: the trigger (its start
mode, and a conversational trigger's intent, confidence threshold and inputs), each step's
capability, dependencies, condition, input (as JSON text; a save is held while a box holds text
that is not a JSON object), output key and error handling (a `fallback` action edits its fallback
value), and the `on_completion` entries.
`FlowStepEdit` and `OnCompletionHandler` are derived from it, and `FlowTriggerEdit` is new. A
flow's labels are shown read-only, as before. `Flow` (the read) now carries the `trigger`, a step's
members and `on_completion`; `FlowStep` loses `id` and `prompt`, which the route never sent (a step
is identified by its `name`), and refuses a flow with no trigger or one outside the two start modes:
the form shows that as a load failure instead of an empty declaration it could save over the flow.
`FlowsFetcher.create`/`update` and `FlowSubmitFn` return the `Flow` the route answers, and
`onSuccess` receives it. The catalog key `flows.field.prompt` is gone.

### Fixed — `<FlowForm>` and `<SkillForm>` in create mode start empty after another flow or skill was open

A host that renders create and update in one slot kept the provider across the switch, so "create"
showed the flow or skill last opened, and since both routes upsert, creating without renaming
overwrote it. Each form now keys its provider by the flow or skill it edits.

### Changed — `<SkillForm>` edits the skill declaration, and `SkillEdit` is the SDK's `SkillWriteInput` (breaking)

`SkillEdit` was `{ name, i18n, allowed_roles?, tools? }`, which `POST /contract/skills` and
`PUT /contract/skills/{name}` refuse whole, so no save from the form ever succeeded. It is
now `SkillWriteInput` from `@zarel-ai/sdk` — the published body — and the form edits every member
of it: `version`, `intent_triggers`, `required_entities`, `inputs`, `outputs`, the prose lists and
`mcp_tool`. A skill's labels are shown read-only, as the published contract resolved them.
`allowed_roles` and `tools` are gone from `SkillEdit`, from `Skill` and from `<SkillList>`, which
shows each skill's `version` instead. `SkillsFetcher.create`/`update` and `SkillSubmitFn` return
the `Skill` the route answers, and a refused save is shown in the form instead of rejecting a
promise nobody awaits. The catalog keys `skills.field.allowedRoles`, `skills.field.tools` and
`skills.action.addLocale` are gone.

### Removed — `ChangesetView.hasBreakingChanges` and its badge

The changeset region showed a "breaking changes" / "no breaking changes" badge from
`ChangesetView.hasBreakingChanges`, which a host filled from the diff's impact summary. The contract
plane's diff no longer classifies changes (ADR-0150 D1: a changeset's diff is the `PublicationDiff`
of what its apply would change), so the field, the badge and the catalog keys
`conversation.changeset.breaking` and `conversation.changeset.noBreaking` are gone. A host that sets
the field no longer type-checks; drop it.

### Fixed — a composite input keeps every sub-edit of one batch

`address`, `geolocation`, `period`, `enum[]` and `reference[]` inputs merged each sub-edit onto the
`value` prop, so two sub-edits dispatched in one React batch — from a handler that fills several
boxes at once — kept only the last one. Each now merges onto its own emission until the parent
re-renders or the task ends. A period's sign ticked on an empty span carries into a count typed in
the same batch, and an `enum[]` member ticked twice in one batch is stored once.

### Changed — `compileFieldValidator` checks the shape of `address` and `geolocation`

Both used to accept any non-empty value, while their inputs emit a partial object on purpose. A
value missing `street`, `city` or `country`, carrying `state`/`zip` as a non-string, or missing
either coordinate as a finite number is now refused with a message naming the part, under the new
keys `validation.addressStreet`, `validation.addressCity`, `validation.addressState`,
`validation.addressZip`, `validation.addressCountry`, `validation.geolocationLatitude` and
`validation.geolocationLongitude`, in both bundled catalogs. The rules are the write boundary's and
no stricter: an empty-string part and an out-of-range coordinate are still accepted. `<EntityForm>`
no longer touches a field when focus moves between the boxes of one composite input.

### Added — `PersistedPreferencesProvider`: an app's preferences, kept on the device

`PersistedPreferencesProvider` keeps theme, language and the collapsed sidebar in `localStorage`
(`PREFERENCES_STORAGE_KEY`), applies the `light`/`dark` class on `<html>`, follows the OS while the
theme is `system`, and feeds `PreferencesProvider`. `usePreferenceSetters()` changes them.
`readStoredPreferences()` is the same read the provider starts from, for code outside React that
needs the language first; `detectInitialLanguage()` is the browser's suggestion when nothing is
stored. Blocked or corrupt storage reads as nothing stored and a refused write is dropped.

### Changed — Tailwind CSS 4 is required

`cn()` merges classes with tailwind-merge 3, which knows Tailwind 4's class names
(`outline-hidden`, `h-(--x)`, …) and no longer knows v3-only ones (`bg-opacity-*`, …). On a
Tailwind 3 surface a `className` override passed through `cn()` would stop replacing the class it
conflicts with, so `tailwindcss ^4.1.0` is now a peer dependency.

### Added — `conversationSendResultOf` and `ConversationReplyWire`

The mapping from a runtime conversation reply (`send`, and a decision on a pending confirmation)
to `ConversationSendResult`, `pending_confirmation` becoming `pendingConfirmation`. A host's
`ConversationFetcher` answers both calls through it instead of carrying its own copy.

### Changed — a decision refused as `CONFIRMATION_NOT_PENDING` clears the control

When `decideConfirmation` rejects with that code, `<Conversation>` drops the pending
confirmation and says so with the new key `conversation.confirmation.notPending`, in both bundled
catalogs, rather than keeping a control whose id every click re-sends to the same `404`. It does
not show the server's refusal: that text is English-only and names the challenge's internal id.
Any other rejection keeps the control so the decision can be retried. That `404` is no
longer reported as `conversation.errorSessionGone`: the session is still there.

### Changed — `<FlowRunHistory>` labels a run's status

It printed `run.status` verbatim, so a Spanish host read `completed`. It now renders a label from
five new keys, `flows.runStatus.running` / `.paused` / `.resuming` / `.completed` / `.failed`, in
both bundled catalogs. So the text under `flow-run-status-<id>` is `Completed`, not `completed`. A
status outside those five still renders raw.

### Changed — `<RoleForm>` and `<FlowForm>` show labels read-only

Both forms offered a per-locale label and description editor, and a control to add a locale. No
route on the contract plane writes either: a label lives in
`contract."semantics/labels"` and is written by a contract publish. The roles route refuses `i18n`
by name, and the flows route refuses it as an unrecognized key. So a typed label never reached the
database. For roles, the dashboard's bridge dropped it and the save reported success. The section
now shows what the publish resolved, in read-only controls, beside a note saying where a label is
changed (`common.labelsSetByPublish`). Each control names the note in `aria-describedby`. Only the
locales the publish carries render: the active UI locale no longer gets an empty box of its own. A
form in create mode shows the note alone, because nothing has been published for it yet.

`<LocaleFieldset>` takes `readOnly` and `describedBy`. **`LocaleFieldsetProps` is now a union
(breaking for a type that extends it).** An editor still requires both change handlers, and a
read-only fieldset accepts neither, so `interface X extends LocaleFieldsetProps` no longer compiles
(TS2312) and `readOnly` cannot be a plain `boolean`.

The keys `roles.action.addLocale` and `flows.action.addLocale` are **gone**, so a host catalog
that overrides them overrides nothing. `<SkillForm>` keeps its editor and its key, because what
that form edits is still undecided.

### Changed — the action buttons read `catalog.dispatchable_actions`

`<EntityActions>` / `useActions` build their list from `dispatchable_actions` — every action the
actor may dispatch by name — instead of `actions`, which is now the narrower MCP **tool surface**
and omits every action declared without `expose_as_mcp_tool: true`. Reading it would drop those
buttons, and the bare `/runtime/records` surface answers `action_required` for a verb carrying a
named action, so the verb would have no path at all.

The read falls back to `actions` when the server predates the field, so this package works
against an older `runtime-api` that does not send it — the two are versioned independently.
(The helper that does it is internal; there is no new export.)

The `@zarel-ai/sdk` peer range moves to `^0.7.0`, the first version whose `UserToolCatalog`
declares `dispatchable_actions`. `^0.6.0` admitted an SDK without the field, and this package now
reads it: resolving one would have failed to compile against a range that permitted it.

### Removed — `FlowRunStep` (breaking)

The exported `FlowRunStep` type is **gone**. A consumer importing it gets
`TS2305: Module '@zarel-ai/react' has no exported member 'FlowRunStep'`, and there is no
replacement to migrate to, because there was never a value to migrate.

It described a per-step entry of `FlowRun.steps` — a field `GET /runtime/flows/instances`
has never sent. Per-step history lives in the SIBLING `runtime."flows/events"` table and is
a separate read; it is not a property of the run row. So nothing in the platform ever
produced a `FlowRunStep`, and `<FlowRunHistory>` threw
`Cannot read properties of undefined (reading 'map')` for every flow with at least one run.

### Changed — `FlowRun` (breaking)

The same defect, one level up, and the larger half of it: `FlowRun` described a response
shape that did not exist. It now describes the one the route sends.

| was | is |
| --- | --- |
| `started_at: string` (required) | removed — the table has no such column |
| `completed_at?: string` | removed — same |
| `steps: ReadonlyArray<FlowRunStep>` (required) | removed — see above |
| — | `created_at: string` (required) |
| — | `updated_at: string` (required) |
| `status: 'running' \| 'completed' \| 'failed'` | `status: 'running' \| 'paused' \| 'resuming' \| 'completed' \| 'failed'` |

`created_at` / `updated_at` are the columns `runtime."flows/instances"` HAS.
`new Date(undefined)` on the absent `started_at` is why every rendered timestamp read
`Invalid Date`, and the absent `completed_at` is why every duration read `-`.

The status widening is a break in its own right: `paused` and `resuming` are both persisted
by the engine and both were missing, so an exhaustive `switch` over the old union compiled
while failing to handle two states that arrive in practice. Widening it makes that `switch`
stop compiling, which is the point.

### Added — `ConversationTurnView.requestId`

An error turn whose text is the generic message now carries the `X-Request-Id` of the call
it reports, and `<MessageList>` prints it beneath the turn. Additive and optional: a host
that constructs `ConversationTurnView` itself is unaffected.

`serverMessageOf` is bounded to the 4xx class on purpose — a 5xx message can name an
internal service, a table or a constraint, and that text has no business in an assistant
turn on a guest-facing surface. The consequence was that a 500 rendered "Something went
wrong" and the reader had neither the reason nor any way to reach it. The request id is that
way: the runtime publishes it on every response and inside every error envelope, and logs it
for every response ≥ 400.

It is deliberately absent beside the server's own words (a 4xx tells the caller what they
did wrong; a correlation id is clutter) and absent on a transport failure (the call never
reached a server, so the id would correlate with nothing).

New message keys, `en` and `es`: `conversation.errorRequestId`.
