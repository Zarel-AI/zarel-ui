# Changelog — `@zarel-ai/react`

This file starts at the release that first broke a type the package had published. That release was numbered 0.7.0
while the package took the SDK's number, and it is the package's first published version, **0.1.0** (2026-12-13), the
number the package has had since it took a version of its own.

## 0.2.0 — unreleased

MINOR, AND BREAKING FOR A HOST THAT REGISTERS ITS OWN FETCHER: before 1.0 a minor is what carries a break, and `^0.1.1` does not
take it (`RolesFetcher` gains `holders()` and `grants()`).

### Changed (breaking for a host that registers its own primitives)

`DialogContentProps` requires `closeLabel`, the accessible name of the dialog's close control, and every dialog of the package passes it in the reader's language (`common.close`). A host's own `DialogContent` takes it and names its close control by it. Before, `@zarel-ai/ui-kit`'s close control read "Close" in every language.

### Changed (breaking) — the peer is `@zarel-ai/sdk` `^0.10.0`

The package reads what SDK 0.10.0 publishes (`actor_requests` on a transition tool, `not_carried_out_words`, the paged list, the grants of ADR-0157). A host on SDK 0.9.x has an unmet peer and moves to `^0.10.0` with this release.

### Fixed — the published types resolve under `nodenext`, and the message catalogs ship

`dist/**/*.d.ts` is written by its own program (`tsconfig.declarations.json`, NodeNext) with `.js` on every relative import (`vite-plugin-dts` is no longer used), so the types resolve under `module: nodenext`. `messages.en.json` and `messages.es.json` are copied to `dist/i18n`. A host changes nothing.

### Changed — a role's grants are worded as the engine's runtime verbs on resource paths (ADR-0157)

`useContractWording` words a runtime grant by its verb (`erase`, `answer`, `retry`, `verify`, and the standard ones) and the path it is on (`audit/traces`, `credentials/llm_service`, `records`, ...), where it worded the 25 actions of `on: system`; those no longer parse. The section `channels/credentials` is `channels/keys`, and the section `api_keys` is `identity/keys`. The words are `roles.action.*` and `roles.on.resource.*` in `messages.en.json` and `messages.es.json` (the section of the API keys is `roles.on.section.identityKeys`, where it was `roles.on.section.apiKeys`); a host that overrides `roles.action.viewTraces` and the other former keys overrides nothing now.

### Changed — a personal field is filtered and sorted by, and a person is found by a part of their name

The filter toolbar offers a `personal` field the operators it answers (equality, a part of its text, emptiness) and its column header sorts it; the picker of a reference to `users` searches `name` by a part, not whole. A list refused with `search_too_wide` says in English and Spanish that the search is too wide and to add a filter (`list.searchTooWide`).

The reference picker past the engine's limit (more than 10,000 people, where a search by a part is refused `search_too_wide`) asks again by the whole name, which has no limit, shows what it finds, and says in the reader's language that there are too many to search by part and to type the whole name (`records.reference.tooManyToSearch`); it never shows that as "No matches", and a failed search is still an alert. Where a field other than a person's `name` is sealed, the whole value is refused the same way: the picker then says the search reaches too many records and to narrow it (`records.reference.searchTooWide`), not that the search failed. `useRecordSearch()` returns `tooWide` and `wholeAnswered` beside `isError`, so a host that types its own double of `UseRecordSearchReturn` adds them. The filter menu offers a `markdown` field the text operators it offers `string`, plain or personal: one list of text types.

### Added

- **`<FieldTransitions>` knows a request waits from the server, and says so by the engine's code.** The requests the reader may read (`GET /runtime/approval-requests?status=pending`) tell it a transition request already waits on the field: the offers are disabled and it says the field waits for its approver, after a reload too, until the request is decided, rejected or expired. A write the engine refuses because one waits (`409 approval_request_pending`), seen by a reader who may not read that request, says the same in the reader's language, where it said "Try again". An ask the engine lists with `when_owner` (the reader's update comes only from the `owner` pseudo-role) is offered on the reader's own records alone.

- **`<FieldTransitions>` takes a transition the way the contract says.** A transition the reader may take is taken through the write it names (its `as:` action, so a payment it opens is opened by that write); one that waits for an approver is raised as an approval request, and the component says it waits; one the engine does not list for the reader is not offered. It reads the engine's per-user answer (`actor_transitions`, `actor_requests` of `UserVisibleTransitionTool`) and computes no authority. A record only its owner may move is hidden once the record's `owner_name` says it is someone else's; where the reader's grants do not admit `owner_name`, it is offered and the engine judges it. `<EntityRecordTransitions>` and `<FieldTransitions>` gain `onTransitioned`, and the `EntityContext` gains `userName`.
- **A refusal of a transition reads in the reader's language, by its code** (`transitions.refusal.*`, `transitions.waitingForApprover`), where it showed the engine's sentence; a rule of the contract that refused it shows its author's words.
- `<ApprovalRequestDetail>` of a held write whose approved write was refused when it was carried out shows the refusal's own words, in the reader's language, to the person who asked it (`not_carried_out_words`); everyone else reads the reason's code, as before.
- **`@zarel-ai/react/styles.css`**: the package's stylesheet (`dist/react.css`, which carries xyflow's rules) is now an export, and `WorkflowGraph`, `StateMachineViewer` and `FlowGraph` need it imported once (README, "The stylesheet"). It names Tailwind's layer order itself and files xyflow's rules in `components`, so the graphs render the same whether it is imported before or after Tailwind (xyflow's own `@layer xyflow`, first named, ranked below Tailwind's reset and stripped the nodes of their padding and border).
- **The graphs read well.** `StateMachineViewer` (and so `FlowGraph`) leaves a node on its right and enters the next on its left, as its layout runs, instead of xyflow's top and bottom; and a link carries a label only when its transition declares one, where it used to repeat the two node names it joins (raw, beside nodes worded in the reader's language) under the nodes themselves.
- **The transition components speak the contract's words, in the reader's language.** `<TransitionTimeline>` shows each event as "Solicitada → Aprobada" and a field heading by the field's label; `<FieldTransitions>`' buttons read `→ Aprobada`, its confirmation previews "Estado: Solicitada → Aprobada", and its `aria-label`s are catalogue messages (`transitions.field.groupLabel`, `transitions.field.moveLabel`). The labels are the catalogue's (the field's `values`, the field's and the entity's `label`), read through the one resolution `<ApprovalRequestQueue>` already used, now `ContractWording` (`useContractWording()`, held by `EntityContext.wording` too), so a component under an `<EntityProvider>` given its own `catalog` reads the same labels. A name the catalogue does not label reads as the name.
- **`<RoleList>` and `<RoleDetail>` are laid out and in the reader's language.** The label and the internal name are set apart (`<RoleDetail>` gains a title), and what a role may do reads with the contract's labels and the actions in words, "Activos: crear, ver, modificar", where it read `records/assets: create, read`. The closed vocabularies (record, flow, section, model, channel, tool and platform verbs) are `roles.action.*` and `roles.on.*` messages; a verb the package has no words for yet reads as its name.
- **`<CronText cron>` and `describeCron(t, locale, cron)`**: a schedule's cron said in words, in the reader's language ("A las 09:00, de lunes a viernes"), with the expression as its tooltip; weekday and month names come from `Intl`, and an expression with no plain sentence is shown as written. Read the schedules themselves with `client.contract.schedules.list()` and `client.runtime.schedules.list()` from `@zarel-ai/sdk`.
- A role shows its holders and a summary of what it may do (`RoleList`, `RoleDetail`). **`RolesFetcher` gains `holders()` and `grants()`**: a host that registers its own fetcher implements both.
- `<FlowGraph>`: a flow's steps drawn as the state machine's graph, shown by `<FlowForm>`; `FlowList` words its step count in the reader's language.
- `usePendingDecisions()` and `setDefaultPendingDecisionsFetcher`: the sum of the approval requests the person may resolve and the publications awaiting their approval.
- `<AskAssistant>` and `setDefaultAskAssistantFetcher`: a button that opens a box with a suggested instruction (`prompt`, editable) and Send / Cancel; Send opens a new assistant session, sends the text as its first message and hands the session's key to `onStarted`. The host registers the fetcher (`createSession`, `send`) over `client.contract.assistant`. A failure of either step shows in the component; a send that fails keeps the text and the session, so trying again opens no second one.
- The messages are held to the reader's words by a test: no ADR or issue number, no route, no "tenant", Spanish in voseo.

### Fixed — the Spanish words

`FilterToolbar`'s "+ Add filter" is a catalogue message (`common.addFilter`) and reads "+ Agregar filtro" in Spanish; `common.addFilter` said "Añadir filtro", `workflow.activeBadge` "(actualmente aquí)" and `workflow.errorPrefix` "flujo de trabajo", which now read "Agregar filtro", "(acá ahora)" and "No se pudo cargar el flujo: ".

### Fixed — a held transition shows its notice after a reload, and a record's history follows every write

`<FieldTransitions>` told a request waits only for a request of kind `transition`; a transition a guard holds is a request of kind `write`, so after a reload it showed no notice and offered the transition again. A pending `write` is the notice of the field when it is an `update` of this record whose `params` (the fields the write will write, as the engine publishes them) hold this field; a write of another field, another record or another entity, a `create` and a `delete` are not. `requestChangesField` is that judgement.

What a changed record makes stale is one rule, `invalidateChangedRecord(queryClient, entity)`: the entity's records, its `state_machine_events` and `state_machine_instances`, and the approval requests. `useUpdateRecord`, `useConsentedUpdateRecord`, `useCreateRecord`, `useDispatchAction`, `useCreateApprovalRequest` and `useResolveApprovalRequest` apply it; before, only the two approval-request hooks refreshed a record's history, so a transition taken as a direct write left its timeline as it was until a reload. A host that asserts `invalidateQueries` was called a given number of times by one of these hooks counts differently now.

## 0.1.1 — 2026-12-18

### Changed — the peer `@zarel-ai/sdk` is `^0.9.0`

The package reads the SDK 0.9.0 (see its changelog). Nothing of its own surface changed.

## 0.1.0 — 2026-12-13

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
