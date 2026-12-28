// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <FlowForm>.
 *
 * Edits the flow DECLARATION — the body `POST /contract/flows` and `PUT /contract/flows/{name}`
 * parse: its trigger, its ordered steps (each step's capability, dependencies, condition, input,
 * output key and error handling) and its `on_completion` entries. Its labels are shown
 * read-only, as the published contract resolved them: no flow route writes a label. A step's
 * `input` is a JSON object, edited as JSON text, because its values may be templates or structured
 * literals. Whether a declaration is valid is the route's to say, in the publish's words; a refusal
 * is shown above the actions.
 */
import * as React from 'react';
import { useI18n } from '../i18n/use-i18n.js';
import { usePrimitives } from '../provider/use-primitives.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { FLOW_STEP_ERROR_ACTIONS, TRIGGER_INPUT_TYPES } from '../fetchers/schemas/flow-schema.js';
import type { Flow } from '../fetchers/schemas/index.js';
import { FlowGraph } from '../graph/flow-graph.js';
import { LinesField } from './lines-field.js';
import { PublishedLabels } from './published-labels.js';
import { ResourceLoadError } from './resource-load-error.js';
import {
    FlowFormProvider,
    useFlowForm,
    type FlowSubmitFn,
} from './flow-form-provider.js';
import type { FlowStepEdit, FlowTriggerEdit, FlowTriggerInputEdit, OnCompletionHandler } from './types.js';

export interface FlowFormProps {
    flow?: string;
    submitFn?: FlowSubmitFn;
    onSuccess?: (saved: Flow) => void;
    onCancel?: () => void;
}

export function FlowForm(props: FlowFormProps): React.ReactElement {
    return (
        // Keyed by the flow, so create mode starts from an empty declaration: the page renders create
        // and update in one slot, and a provider kept across that switch held the flow last opened,
        // which a create then wrote over (the route upserts). The boxes' own text goes with it.
        <FlowFormProvider key={props.flow ?? ''} {...props}>
            <FlowFormBody />
        </FlowFormProvider>
    );
}

type ConversationalTrigger = Extract<FlowTriggerEdit, { type: 'conversational' }>;
type TriggerInput = FlowTriggerInputEdit;
const INPUT_TYPES = Object.keys(TRIGGER_INPUT_TYPES) as TriggerInput['type'][];
type StepErrorAction = (typeof FLOW_STEP_ERROR_ACTIONS)[number];

const SELECT_CLASS = 'h-9 rounded-md border border-input bg-background px-2 text-sm';

/** `rest` with `key` set to `value`, or without `key` when `value` is empty: an optional member is absent, never `''`. */
function withOptional<T extends object, K extends string>(rest: T, key: K, value: string): T & Partial<Record<K, string>> {
    const { [key]: _dropped, ...others } = rest as T & Record<K, unknown>;
    return (value === '' ? others : { ...others, [key]: value }) as T & Partial<Record<K, string>>;
}

function FlowFormBody(): React.ReactElement {
    const { t } = useI18n();
    const { Button, Input, Label } = usePrimitives();
    const ctx = useFlowForm();
    // The JSON boxes (`<step>:input`, `<step>:fallback`) holding text that does not parse. A save is
    // held while it is non-empty: the declaration keeps a box's last valid value, which is not what
    // the box shows.
    const [invalidBoxes, setInvalidBoxes] = React.useState<ReadonlySet<string>>(() => new Set());
    // Bumped by a cancel or a step's removal, which remount the steps from the declaration. A box
    // holding text that never parsed has emitted nothing, so neither the restored declaration nor
    // a shifted position would tell it to let that text go; a remount does, and every box then
    // shows the object the declaration holds.
    const [revision, setRevision] = React.useState(0);
    const remountSteps = (): void => {
        setInvalidBoxes(new Set());
        setRevision((r) => r + 1);
    };

    if (ctx.isLoadingInitial) {
        return <output aria-live="polite">{t('common.loading') || 'Loading…'}</output>;
    }

    if (ctx.loadFailure) {
        return <ResourceLoadError family="flows" responseKind="detail" onRetry={ctx.retryLoad} issues={ctx.loadFailure.issues} />;
    }

    const updateName = (val: string): void => {
        ctx.setValue((cur) => ({ ...cur, name: val }));
    };

    const setTrigger = (next: (cur: FlowTriggerEdit) => FlowTriggerEdit): void => {
        ctx.setValue((cur) => ({ ...cur, trigger: next(cur.trigger) }));
    };

    const addStep = (): void => {
        const next: FlowStepEdit = { name: '', capability: '', input: {} };
        ctx.setValue((cur) => ({ ...cur, steps: [...cur.steps, next] }));
    };

    const removeStep = (index: number): void => {
        ctx.setValue((cur) => ({ ...cur, steps: cur.steps.filter((_, i) => i !== index) }));
        remountSteps();
    };

    const setStep = (index: number, next: (cur: FlowStepEdit) => FlowStepEdit): void => {
        ctx.setValue((cur) => ({ ...cur, steps: cur.steps.map((s, i) => (i === index ? next(s) : s)) }));
    };

    const setBoxValidity = (box: string, valid: boolean): void => {
        setInvalidBoxes((cur) => {
            if (valid !== cur.has(box)) return cur;
            const next = new Set(cur);
            if (valid) next.delete(box);
            else next.add(box);
            return next;
        });
    };

    const onSubmit = (e: React.FormEvent): void => {
        e.preventDefault();
        if (invalidBoxes.size > 0) return;
        // A refusal is shown below (`serverError`); the rethrow is for a host awaiting `submit()`.
        ctx.submit().catch(() => undefined);
    };

    const trigger = ctx.value.trigger;
    const completions: ReadonlyArray<OnCompletionHandler> = ctx.value.on_completion ?? [];
    const setCompletions = (next: (cur: ReadonlyArray<OnCompletionHandler>) => OnCompletionHandler[]): void => {
        ctx.setValue((cur) => {
            const { on_completion: existing, ...rest } = cur;
            const list = next(existing ?? []);
            // None is absent: the declaration states `on_completion` only when it has an entry.
            return list.length === 0 ? rest : { ...rest, on_completion: list };
        });
    };

    return (
        <form
            onSubmit={onSubmit}
            aria-label={t('flows.form.label' as never) || 'Flow form'}
            data-testid="flow-form"
            className="flex flex-col gap-4"
        >
            {ctx.draftRecovery.revoked && (
                <aside role="alert" data-testid="flow-form-draft-recovery" className="rounded-md border border-destructive/50 bg-destructive/5 p-4 flex flex-col gap-2">
                    <p className="text-sm">{t('flows.draftRecovery.body' as never) || 'Authorisation revoked. Your edits are preserved.'}</p>
                    <Button type="button" onClick={() => void ctx.draftRecovery.copyToClipboard()}>
                        {t('flows.draftRecovery.copy' as never) || 'Copy to clipboard'}
                    </Button>
                </aside>
            )}

            <div data-field="name" className="flex flex-col gap-1.5">
                <Label htmlFor="flow-name">{t('flows.field.name' as never) || 'Name'}</Label>
                <Input
                    id="flow-name"
                    value={ctx.value.name}
                    onChange={(e) => updateName((e.target as HTMLInputElement).value)}
                    readOnly={ctx.mode === 'update'}
                />
            </div>

            {/*
              * READ-ONLY, for the reason <RoleForm> gives: `FlowConfigRepository` stores no
              * label, the flow route refuses `i18n` as an unrecognized key, and a contract publish
              * is what writes `contract."semantics/labels"`. Create mode shows the note alone.
              */}
            <PublishedLabels
                i18n={ctx.publishedI18n}
                testIdPrefix="flow-form"
                labelText={t('flows.field.label' as never) || 'Label'}
                descriptionText={t('flows.field.description' as never) || 'Description'}
            />

            <fieldset data-field="trigger" data-testid="flow-form-trigger" className="flex flex-col gap-2 rounded-md border p-3">
                <legend className="text-sm font-medium">{t('flows.section.trigger' as never) || 'Trigger'}</legend>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="flow-trigger-type">{t('flows.field.triggerType' as never) || 'Started by'}</Label>
                    <select
                        id="flow-trigger-type"
                        value={trigger.type}
                        onChange={(e) => {
                            const type = e.target.value as FlowTriggerEdit['type'];
                            // A headless trigger declares none of the conversational members, so
                            // switching to it drops them; switching back starts a blank intent.
                            setTrigger((cur) => (cur.type === type ? cur : type === 'headless' ? { type: 'headless' } : { type: 'conversational', intent: '' }));
                        }}
                        className={SELECT_CLASS}
                    >
                        <option value="conversational">{t('flows.trigger.conversational' as never) || 'Conversational (the assistant matches an intent)'}</option>
                        <option value="headless">{t('flows.trigger.headless' as never) || 'Headless (an event rule starts it)'}</option>
                    </select>
                </div>
                {trigger.type === 'conversational' && (
                    <ConversationalTriggerFields
                        trigger={trigger}
                        onChange={(next) => setTrigger(() => next)}
                    />
                )}
            </fieldset>

            <section
                aria-label={t('flows.section.steps' as never) || 'Steps'}
                data-testid="flow-form-steps"
                className="flex flex-col gap-3 rounded-md border p-3"
            >
                <h3 className="text-sm font-medium">{t('flows.section.steps' as never) || 'Steps'}</h3>
                {ctx.value.steps.some((s) => s.name !== '') && (
                    <FlowGraph flow="steps" steps={ctx.value.steps} />
                )}
                <ol data-testid="flow-form-step-list" className="flex flex-col gap-3">
                    {ctx.value.steps.map((step, index) => (
                        <StepFields
                            key={`${revision}-${index}`}
                            index={index}
                            step={step}
                            onChange={(next) => setStep(index, next)}
                            onRemove={() => removeStep(index)}
                            onBoxValidity={(box, valid) => setBoxValidity(`${index}:${box}`, valid)}
                        />
                    ))}
                </ol>
                <div>
                    <Button type="button" variant="outline" onClick={addStep} data-testid="flow-form-add-step">
                        {t('flows.action.addStep' as never) || '+ Add step'}
                    </Button>
                </div>
            </section>

            <fieldset data-field="on_completion" data-testid="flow-form-on-completion" className="flex flex-col gap-2 rounded-md border p-3">
                <legend className="text-sm font-medium">{t('flows.section.onCompletion' as never) || 'On completion'}</legend>
                {completions.map((entry, index) => {
                    const id = `flow-completion-${index}`;
                    return (
                        <div key={index} data-testid={id} className="flex flex-wrap items-end gap-2">
                            <div className="flex flex-col gap-1">
                                <Label htmlFor={`${id}-name`}>{t('flows.field.completionName' as never) || 'Name'}</Label>
                                <Input
                                    id={`${id}-name`}
                                    value={entry.name}
                                    onChange={(e) => {
                                        const name = (e.target as HTMLInputElement).value;
                                        setCompletions((cur) => cur.map((c, i) => (i === index ? { ...c, name } : c)));
                                    }}
                                />
                            </div>
                            <div className="flex flex-1 flex-col gap-1">
                                <Label htmlFor={`${id}-condition`}>{t('flows.field.condition' as never) || 'Condition (optional)'}</Label>
                                <Input
                                    id={`${id}-condition`}
                                    value={entry.condition ?? ''}
                                    onChange={(e) => {
                                        const condition = (e.target as HTMLInputElement).value;
                                        setCompletions((cur) => cur.map((c, i) => (i === index ? withOptional(c, 'condition', condition) : c)));
                                    }}
                                />
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCompletions((cur) => cur.filter((_, i) => i !== index))}
                                data-testid={`flow-form-remove-completion-${index}`}
                            >
                                {t('flows.action.remove' as never) || 'Remove'}
                            </Button>
                        </div>
                    );
                })}
                <div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCompletions((cur) => [...cur, { name: '' }])}
                        data-testid="flow-form-add-completion"
                    >
                        {t('flows.action.addCompletion' as never) || '+ Add completion'}
                    </Button>
                </div>
            </fieldset>

            {ctx.serverError && <InlineAlert>{ctx.serverError.message}</InlineAlert>}

            <div data-actions className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => { ctx.cancel(); remountSteps(); }} disabled={ctx.isSubmitting} data-testid="flow-form-cancel">
                    {t('flows.cancel' as never) || 'Cancel'}
                </Button>
                <Button type="submit" disabled={ctx.isSubmitting || invalidBoxes.size > 0} data-testid="flow-form-submit">
                    {ctx.isSubmitting
                        ? (t('flows.submitting' as never) || 'Saving…')
                        : (ctx.mode === 'create' ? (t('flows.create' as never) || 'Create flow') : (t('flows.save' as never) || 'Save changes'))}
                </Button>
            </div>
        </form>
    );
}

/** A conversational trigger's intent, confidence threshold and the inputs the assistant extracts. */
function ConversationalTriggerFields(props: {
    readonly trigger: ConversationalTrigger;
    readonly onChange: (next: ConversationalTrigger) => void;
}): React.ReactElement {
    const { t } = useI18n();
    const { Button, Input, Label, Textarea, Checkbox } = usePrimitives();
    const { trigger } = props;
    const inputs: ReadonlyArray<TriggerInput> = trigger.inputs ?? [];
    const setInputs = (next: TriggerInput[]): void => {
        const { inputs: _dropped, ...rest } = trigger;
        props.onChange(next.length === 0 ? rest : { ...rest, inputs: next });
    };

    return (
        <>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="flow-trigger-intent">{t('flows.field.intent' as never) || 'Intent (what a user asks for)'}</Label>
                <Textarea
                    id="flow-trigger-intent"
                    value={trigger.intent}
                    onChange={(e) => props.onChange({ ...trigger, intent: (e.target as HTMLTextAreaElement).value })}
                />
            </div>
            <ThresholdField
                label={t('flows.field.confidenceThreshold' as never) || 'Confidence threshold, 0 to 1 (optional)'}
                threshold={trigger.confidence_threshold}
                onThreshold={(threshold) => {
                    const { confidence_threshold: _dropped, ...rest } = trigger;
                    props.onChange(threshold === undefined ? rest : { ...rest, confidence_threshold: threshold });
                }}
            />
            <div data-field="trigger.inputs" className="flex flex-col gap-2">
                <span className="text-sm">{t('flows.field.triggerInputs' as never) || 'Inputs the assistant extracts'}</span>
                {inputs.map((input, index) => {
                    const id = `flow-trigger-input-${index}`;
                    const patch = (next: TriggerInput): void => setInputs(inputs.map((x, i) => (i === index ? next : x)));
                    return (
                        <div key={index} data-testid={id} className="flex flex-wrap items-end gap-2">
                            <div className="flex flex-col gap-1">
                                <Label htmlFor={`${id}-name`}>{t('flows.field.inputName' as never) || 'Name'}</Label>
                                <Input
                                    id={`${id}-name`}
                                    value={input.name}
                                    onChange={(e) => patch({ ...input, name: (e.target as HTMLInputElement).value })}
                                />
                            </div>
                            <div className="flex flex-col gap-1">
                                <Label htmlFor={`${id}-type`}>{t('flows.field.inputType' as never) || 'Type'}</Label>
                                <select
                                    id={`${id}-type`}
                                    value={input.type}
                                    onChange={(e) => patch({ ...input, type: e.target.value as TriggerInput['type'] })}
                                    className={SELECT_CLASS}
                                >
                                    {INPUT_TYPES.map((name) => <option key={name} value={name}>{name}</option>)}
                                </select>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Checkbox
                                    id={`${id}-required`}
                                    checked={input.required === true}
                                    onCheckedChange={(checked) => patch({ ...input, required: checked === true })}
                                />
                                <Label htmlFor={`${id}-required`}>{t('flows.field.inputRequired' as never) || 'Required'}</Label>
                            </div>
                            <div className="flex flex-1 flex-col gap-1">
                                <Label htmlFor={`${id}-description`}>{t('flows.field.inputDescription' as never) || 'Description'}</Label>
                                <Input
                                    id={`${id}-description`}
                                    value={input.description ?? ''}
                                    onChange={(e) => patch(withOptional(input, 'description', (e.target as HTMLInputElement).value))}
                                />
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setInputs(inputs.filter((_, i) => i !== index))}
                                data-testid={`flow-form-remove-trigger-input-${index}`}
                            >
                                {t('flows.action.remove' as never) || 'Remove'}
                            </Button>
                        </div>
                    );
                })}
                <div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setInputs([...inputs, { name: '', type: 'string' }])}
                        data-testid="flow-form-add-trigger-input"
                    >
                        {t('flows.action.addTriggerInput' as never) || '+ Add input'}
                    </Button>
                </div>
            </div>
        </>
    );
}

/**
 * A conversational trigger's confidence threshold. The box keeps the TEXT typed and emits the number
 * it parses to, as `LinesField` does for a list: rendered from the number, typing `0.05` stopped at
 * `0.0`, which parsed to `0` and re-rendered as `0`, so the next key gave `05`. An empty box is no
 * threshold; the route judges a number outside 0..1.
 */
const thresholdText = (value: number | undefined): string => (value === undefined ? '' : String(value));

function ThresholdField(props: {
    readonly label: string;
    readonly threshold: number | undefined;
    readonly onThreshold: (next: number | undefined) => void;
}): React.ReactElement {
    const { Input, Label } = usePrimitives();
    const [text, setText] = React.useState(() => thresholdText(props.threshold));
    const emitted = React.useRef(props.threshold);
    React.useEffect(() => {
        if (props.threshold === emitted.current) return;
        emitted.current = props.threshold;
        setText(thresholdText(props.threshold));
    }, [props.threshold]);

    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor="flow-trigger-confidence">{props.label}</Label>
            <Input
                id="flow-trigger-confidence"
                type="number"
                min={0}
                max={1}
                // `any`: a fixed step makes the browser refuse to submit a stored threshold off it (0.72).
                step="any"
                value={text}
                onChange={(e) => {
                    const raw = (e.target as HTMLInputElement).value;
                    setText(raw);
                    const next = raw.trim() === '' || Number.isNaN(Number(raw)) ? undefined : Number(raw);
                    emitted.current = next;
                    props.onThreshold(next);
                }}
            />
        </div>
    );
}

/** What a step runs: a declared capability or an action of the tenant's — one of the two, never both. */
type StepTargetKind = 'capability' | 'action';

function withTarget(step: FlowStepEdit, kind: StepTargetKind, name: string): FlowStepEdit {
    const { capability: _capability, action: _action, ...rest } = step;
    return { ...rest, [kind]: name };
}

/** One step: its name, capability, dependencies, condition, input, output key and error handling. */
function StepFields(props: {
    readonly index: number;
    readonly step: FlowStepEdit;
    readonly onChange: (next: (cur: FlowStepEdit) => FlowStepEdit) => void;
    readonly onRemove: () => void;
    readonly onBoxValidity: (box: 'input' | 'fallback', valid: boolean) => void;
}): React.ReactElement {
    const { t } = useI18n();
    const { Button, Input, Label } = usePrimitives();
    const { index, step } = props;
    const id = `flow-step-${index}`;
    const text = (key: 'condition' | 'output_key') => (e: React.ChangeEvent<HTMLInputElement>): void => {
        const value = e.target.value;
        props.onChange((cur) => withOptional(cur, key, value));
    };

    const targetKind: StepTargetKind = step.action !== undefined ? 'action' : 'capability';
    const targetName = (targetKind === 'action' ? step.action : step.capability) ?? '';

    return (
        <li data-testid={`flow-form-step-${index}`} className="flex flex-col gap-2 rounded border bg-muted/30 p-3">
            <div className="flex items-center justify-between">
                <span aria-hidden="true" className="text-xs opacity-60">Step {index + 1}</span>
                <Button
                    type="button"
                    variant="outline"
                    onClick={props.onRemove}
                    data-testid={`flow-form-remove-step-${index}`}
                >
                    {t('flows.action.removeStep' as never) || 'Remove step'}
                </Button>
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-name`}>{t('flows.field.stepName' as never) || 'Step name'}</Label>
                <Input
                    id={`${id}-name`}
                    value={step.name}
                    onChange={(e) => {
                        const name = (e.target as HTMLInputElement).value;
                        props.onChange((cur) => ({ ...cur, name }));
                    }}
                />
            </div>
            <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                    <Label htmlFor={`${id}-target`}>{t('flows.field.target' as never) || 'Runs'}</Label>
                    <select
                        id={`${id}-target`}
                        value={targetKind}
                        onChange={(e) => {
                            // A step runs ONE thing: switching kind moves the name to the other key.
                            const kind = e.target.value as StepTargetKind;
                            props.onChange((cur) => withTarget(cur, kind, targetName));
                        }}
                        className={SELECT_CLASS}
                    >
                        <option value="capability">{t('flows.field.capability' as never) || 'Capability'}</option>
                        <option value="action">{t('flows.field.action' as never) || 'Action'}</option>
                    </select>
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                    <Label htmlFor={`${id}-${targetKind}`}>
                        {targetKind === 'action'
                            ? (t('flows.field.action' as never) || 'Action')
                            : (t('flows.field.capability' as never) || 'Capability')}
                    </Label>
                    <Input
                        id={`${id}-${targetKind}`}
                        value={targetName}
                        onChange={(e) => {
                            const name = (e.target as HTMLInputElement).value;
                            props.onChange((cur) => withTarget(cur, targetKind, name));
                        }}
                    />
                </div>
            </div>
            <LinesField
                id={`${id}-depends-on`}
                label={t('flows.field.dependsOn' as never) || 'Depends on (one step name per line)'}
                lines={step.depends_on}
                onLines={(next) => props.onChange((cur) => {
                    const { depends_on: _dropped, ...rest } = cur;
                    return next.length === 0 ? rest : { ...rest, depends_on: next };
                })}
            />
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-condition`}>{t('flows.field.condition' as never) || 'Condition (optional)'}</Label>
                <Input id={`${id}-condition`} value={step.condition ?? ''} onChange={text('condition')} />
            </div>
            <JsonBox
                id={`${id}-input`}
                label={t('flows.field.input' as never) || 'Input (a JSON object)'}
                invalidText={t('flows.field.inputInvalid' as never) || 'Not a JSON object: the flow cannot be saved until it is one.'}
                value={step.input}
                toText={jsonText}
                parse={parseInputObject}
                onValue={(input) => props.onChange((cur) => ({ ...cur, input }))}
                onValidity={(valid) => props.onBoxValidity('input', valid)}
            />
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-output-key`}>{t('flows.field.outputKey' as never) || 'Output key (optional)'}</Label>
                <Input id={`${id}-output-key`} value={step.output_key ?? ''} onChange={text('output_key')} />
            </div>
            <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                    <Label htmlFor={`${id}-on-error`}>{t('flows.field.onError' as never) || 'On error'}</Label>
                    <select
                        id={`${id}-on-error`}
                        value={step.on_error?.action ?? ''}
                        onChange={(e) => {
                            const action = e.target.value as StepErrorAction | '';
                            // The fallback box leaves with its action, and its held save with it.
                            if (action !== 'fallback') props.onBoxValidity('fallback', true);
                            props.onChange((cur) => {
                                const { on_error: existing, ...rest } = cur;
                                // No action is no error handling: the member is absent. A `fallback`
                                // value belongs to the `fallback` action and goes with it. A
                                // `respond_to_user` step's reply is not edited here: it is the step's
                                // `flows.<flow>.on_error.<step>.control_message` in the contract's
                                // i18n sidecars, which only a publish writes.
                                if (action === '') return rest;
                                const { fallback, ...kept } = existing ?? {};
                                return { ...rest, on_error: { ...kept, action, ...(action === 'fallback' && fallback !== undefined ? { fallback } : {}) } };
                            });
                        }}
                        className={SELECT_CLASS}
                    >
                        <option value="">{t('flows.onError.none' as never) || '— none —'}</option>
                        {FLOW_STEP_ERROR_ACTIONS.map((action) => <option key={action} value={action}>{action}</option>)}
                    </select>
                </div>
            </div>
            {step.on_error?.action === 'fallback' && (
                <JsonBox
                    id={`${id}-on-error-fallback`}
                    label={t('flows.field.onErrorFallback' as never) || 'Fallback output (JSON; empty for none)'}
                    invalidText={t('flows.field.fallbackInvalid' as never) || 'Not JSON: the flow cannot be saved until it is.'}
                    value={step.on_error.fallback}
                    toText={jsonText}
                    parse={parseFallback}
                    onValue={(fallback) => props.onChange((cur) => {
                        if (!cur.on_error) return cur;
                        const { fallback: _dropped, ...rest } = cur.on_error;
                        return { ...cur, on_error: fallback === undefined ? rest : { ...rest, fallback } };
                    })}
                    onValidity={(valid) => props.onBoxValidity('fallback', valid)}
                />
            )}
        </li>
    );
}

/** What a JSON box parsed: the value it states, or `undefined` when its text does not parse. */
type Parsed<T> = { readonly value: T } | undefined;

/**
 * A JSON value edited as text: a step's `input`, or its `on_error.fallback`. Text that does not
 * parse emits nothing and marks the box invalid, which holds the save: the declaration keeps the last
 * value the box held, and saving that while the box shows something else would write what the
 * operator is not looking at. A value replaced from outside (a save reloading the flow) is shown,
 * and the box is valid again.
 */
function JsonBox<T>(props: {
    readonly id: string;
    readonly label: string;
    readonly invalidText: string;
    readonly value: T;
    readonly toText: (value: T) => string;
    readonly parse: (raw: string) => Parsed<T>;
    readonly onValue: (next: T) => void;
    readonly onValidity: (valid: boolean) => void;
}): React.ReactElement {
    const { Label, Textarea } = usePrimitives();
    const { toText, onValidity } = props;
    const [text, setText] = React.useState(() => toText(props.value));
    const [invalid, setInvalid] = React.useState(false);
    const emitted = React.useRef(props.value);
    // Read through a ref, so the effect below runs for a new value and not for a new callback. It is
    // synced first: effects run in the order they are declared.
    const validity = React.useRef(onValidity);
    React.useEffect(() => {
        validity.current = onValidity;
    });
    // A box that leaves — its step gone in a reload, its `fallback` action changed — takes its held
    // save with it: nothing on screen would say why Save stayed disabled.
    React.useEffect(() => (): void => validity.current(true), []);
    React.useEffect(() => {
        if (props.value === emitted.current) return;
        emitted.current = props.value;
        setText(toText(props.value));
        setInvalid(false);
        validity.current(true);
    }, [props.value, toText]);

    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor={props.id}>{props.label}</Label>
            <Textarea
                id={props.id}
                value={text}
                aria-invalid={invalid}
                aria-describedby={invalid ? `${props.id}-error` : undefined}
                onChange={(e) => {
                    const raw = (e.target as HTMLTextAreaElement).value;
                    setText(raw);
                    const parsed = props.parse(raw);
                    setInvalid(parsed === undefined);
                    onValidity(parsed !== undefined);
                    if (parsed !== undefined) {
                        emitted.current = parsed.value;
                        props.onValue(parsed.value);
                    }
                }}
                className="font-mono text-xs"
            />
            {invalid && <p id={`${props.id}-error`} className="text-xs text-destructive">{props.invalidText}</p>}
        </div>
    );
}

const jsonText = (value: unknown): string => (value === undefined ? '' : JSON.stringify(value, null, 2));

/** A step's `input`: a JSON object. An empty box is `{}`. */
function parseInputObject(raw: string): Parsed<FlowStepEdit['input']> {
    if (raw.trim() === '') return { value: {} };
    const parsed = parseJson(raw);
    return parsed !== undefined && typeof parsed.value === 'object' && parsed.value !== null && !Array.isArray(parsed.value)
        ? { value: parsed.value as FlowStepEdit['input'] }
        : undefined;
}

/** A step's `on_error.fallback`: any JSON value. An empty box is no fallback. */
function parseFallback(raw: string): Parsed<unknown> {
    return raw.trim() === '' ? { value: undefined } : parseJson(raw);
}

function parseJson(raw: string): Parsed<unknown> {
    try {
        return { value: JSON.parse(raw) as unknown };
    } catch {
        return undefined;
    }
}
