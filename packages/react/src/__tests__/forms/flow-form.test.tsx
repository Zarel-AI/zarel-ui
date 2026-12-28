// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <FlowForm> edits the flow DECLARATION, the body `POST /contract/flows` and
 * `PUT /contract/flows/{name}` parse with `FlowDefinitionSchema`: a `trigger`, steps that each state
 * their `input`, and `on_completion`.
 *
 * What these clauses prove is what the FORM emits (docs/measured/code/684-…): the payload holds the
 * declaration's members and nothing the route's `.strict()` body has no word for — not the labels,
 * not the row's bookkeeping the read answered. Whether the route stores it is the route's parser's,
 * measured against the same payloads on the pull request.
 */
import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlowForm } from '../../forms/flow-form.js';
import { setDefaultFlowsFetcher } from '../../fetchers/flows-fetcher.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { parseWith, flowDetailSchema, type Flow } from '../../fetchers/schemas/index.js';
import type { FlowEdit } from '../../forms/types.js';

function wrap(ui: React.ReactElement, qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })): React.ReactElement {
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale: 'en', t: (k) => k }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

/** The declaration the tenant stored. */
const DECLARATION: FlowEdit = {
    name: 'process_refund',
    trigger: {
        type: 'conversational',
        intent: 'The user wants a refund for an order',
        confidence_threshold: 0.7,
        inputs: [{ name: 'order_id', type: 'string', description: 'The order to refund', required: true }],
    },
    steps: [
        { name: 'validate', capability: 'validate_refund', input: { order: '{{trigger.payload.order_id}}' }, output_key: 'check' },
        {
            name: 'refund',
            capability: 'issue_refund',
            depends_on: ['validate'],
            condition: 'check.ok',
            input: { order: '{{trigger.payload.order_id}}', filters: { status: ['paid'] } },
            on_error: { action: 'respond_to_user' },
        },
    ],
    on_completion: [{ name: 'done', condition: 'refund.ok' }],
};

/** What `GET /contract/flows/process_refund` answers: the declaration, its labels and the row's bookkeeping. */
const LOADED_BODY = {
    ...DECLARATION,
    tenant_name: 'acme',
    is_active: true,
    i18n: { en: { label: 'Process Refund' } },
};

function loadedFlow(body: unknown = LOADED_BODY): Flow {
    const parsed = parseWith(flowDetailSchema, body, 'flows', 'detail');
    if (!parsed.ok) throw new Error(`fixture does not parse: ${JSON.stringify(parsed.error.issues)}`);
    return parsed.value;
}

function serve(flow: Flow = loadedFlow()): void {
    setDefaultFlowsFetcher({
        list: vi.fn(),
        get: vi.fn().mockResolvedValue({ ok: true, value: flow }),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        listRuns: vi.fn(),
    });
}

const field = (id: string): HTMLInputElement => document.getElementById(id) as HTMLInputElement;

async function loaded(): Promise<void> {
    await waitFor(() => expect(field('flow-name').value).toBe('process_refund'));
}

async function submitted(submitFn: ReturnType<typeof vi.fn>): Promise<FlowEdit> {
    fireEvent.click(screen.getByTestId('flow-form-submit'));
    await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
    return submitFn.mock.calls[0]![0] as FlowEdit;
}

describe('<FlowForm> edits the flow declaration', () => {
    beforeEach(() => setDefaultFlowsFetcher(undefined));

    it('saves back the declaration it loaded, and nothing the write body has no word for', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        expect(await submitted(submitFn)).toEqual(DECLARATION);
    });

    it('a step with no data keeps its empty input, and a flow with no completions states none', async () => {
        serve(loadedFlow({ ...LOADED_BODY, steps: [{ name: 'pick', capability: 'pick_item', input: {} }], on_completion: undefined }));
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        const payload = await submitted(submitFn);
        expect(payload.steps).toEqual([{ name: 'pick', capability: 'pick_item', input: {} }]);
        expect('on_completion' in payload).toBe(false);
    });

    it('shows the published labels read-only, and the name read-only once the flow exists', async () => {
        serve();
        render(wrap(<FlowForm flow="process_refund" submitFn={vi.fn()} />));
        await loaded();

        expect(screen.getByTestId('flow-form-labels-note')).toBeInTheDocument();
        expect((screen.getByDisplayValue('Process Refund') as HTMLInputElement).readOnly).toBe(true);
        expect(field('flow-name').readOnly).toBe(true);
        expect(field('flow-trigger-intent').readOnly).toBe(false);
    });

    it('a step runs an action when its target is switched, and carries that one key and not the capability', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        fireEvent.change(field('flow-step-1-target'), { target: { value: 'action' } });
        fireEvent.change(field('flow-step-1-action'), { target: { value: 'refund_order' } });

        const sent = await submitted(submitFn);
        const step = sent.steps[1] as Record<string, unknown>;
        expect(step.action).toBe('refund_order');
        expect(Object.keys(step)).not.toContain('capability');
    });

    it('edits the trigger, a step and the completions; an emptied optional member is left out', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        fireEvent.change(field('flow-trigger-intent'), { target: { value: 'Refund an order' } });
        fireEvent.change(field('flow-trigger-confidence'), { target: { value: '' } });
        fireEvent.change(field('flow-trigger-input-0-description'), { target: { value: '' } });

        fireEvent.change(field('flow-step-1-capability'), { target: { value: 'refund_order' } });
        fireEvent.change(field('flow-step-1-depends-on'), { target: { value: ' validate \n\n' } });
        fireEvent.change(field('flow-step-1-condition'), { target: { value: '' } });
        fireEvent.change(field('flow-step-1-input'), { target: { value: '{"order": "{{check.order}}", "amount": 12}' } });
        fireEvent.change(field('flow-step-1-on-error'), { target: { value: 'abort_flow' } });
        fireEvent.change(field('flow-step-0-output-key'), { target: { value: '' } });

        fireEvent.click(screen.getByTestId('flow-form-add-completion'));
        fireEvent.change(field('flow-completion-1-name'), { target: { value: 'notify' } });
        fireEvent.click(screen.getByTestId('flow-form-remove-completion-0'));

        expect(await submitted(submitFn)).toEqual({
            name: 'process_refund',
            trigger: { type: 'conversational', intent: 'Refund an order', inputs: [{ name: 'order_id', type: 'string', required: true }] },
            steps: [
                { name: 'validate', capability: 'validate_refund', input: { order: '{{trigger.payload.order_id}}' } },
                {
                    name: 'refund',
                    capability: 'refund_order',
                    depends_on: ['validate'],
                    input: { order: '{{check.order}}', amount: 12 },
                    on_error: { action: 'abort_flow' },
                },
            ],
            on_completion: [{ name: 'notify' }],
        });
    });

    it('a headless trigger states only its type, and removing every completion leaves `on_completion` out', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        fireEvent.change(field('flow-trigger-type'), { target: { value: 'headless' } });
        expect(document.getElementById('flow-trigger-intent')).toBeNull();
        fireEvent.click(screen.getByTestId('flow-form-remove-completion-0'));
        fireEvent.change(field('flow-step-1-on-error'), { target: { value: '' } });

        const payload = await submitted(submitFn);
        expect(payload.trigger).toEqual({ type: 'headless' });
        expect('on_completion' in payload).toBe(false);
        expect('on_error' in payload.steps[1]!).toBe(false);
    });

    it('create mode sends a conversational trigger and steps that each carry an input', async () => {
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm submitFn={submitFn} />));

        fireEvent.change(field('flow-name'), { target: { value: 'greet' } });
        fireEvent.change(field('flow-trigger-intent'), { target: { value: 'The user says hello' } });
        fireEvent.click(screen.getByTestId('flow-form-add-step'));
        fireEvent.change(field('flow-step-0-name'), { target: { value: 'reply' } });
        fireEvent.change(field('flow-step-0-capability'), { target: { value: 'say_hello' } });

        expect(await submitted(submitFn)).toEqual({
            name: 'greet',
            trigger: { type: 'conversational', intent: 'The user says hello' },
            steps: [{ name: 'reply', capability: 'say_hello', input: {} }],
        });
    });

    it('an input that is not a JSON object holds the save, and fixing it releases it', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        for (const bad of ['{"order": ', '["a"]', '7']) {
            fireEvent.change(field('flow-step-0-input'), { target: { value: bad } });
            expect(field('flow-step-0-input').getAttribute('aria-invalid')).toBe('true');
            expect((screen.getByTestId('flow-form-submit') as HTMLButtonElement).disabled).toBe(true);
            fireEvent.submit(screen.getByTestId('flow-form'));
        }
        expect(submitFn).not.toHaveBeenCalled();

        fireEvent.change(field('flow-step-0-input'), { target: { value: '{"order": 1}' } });
        expect((screen.getByTestId('flow-form-submit') as HTMLButtonElement).disabled).toBe(false);
        expect((await submitted(submitFn)).steps[0]!.input).toEqual({ order: 1 });
    });

    it('removing a step remounts the rest from the declaration: a held save is released with the box that held it', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        fireEvent.change(field('flow-step-0-input'), { target: { value: 'not json' } });
        fireEvent.click(screen.getByTestId('flow-form-remove-step-0'));

        expect(screen.getByTestId('flow-form-step-list').querySelectorAll('li')).toHaveLength(1);
        expect(JSON.parse(field('flow-step-0-input').value)).toEqual(DECLARATION.steps[1]!.input);
        expect((await submitted(submitFn)).steps.map((s) => s.name)).toEqual(['refund']);
    });

    it('a cancel restores the loaded declaration, invalid input text included', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        fireEvent.change(field('flow-step-0-input'), { target: { value: 'not json' } });
        fireEvent.change(field('flow-trigger-intent'), { target: { value: 'something else' } });
        fireEvent.click(screen.getByTestId('flow-form-cancel'));

        await waitFor(() => expect(field('flow-trigger-intent').value).toBe('The user wants a refund for an order'));
        expect(JSON.parse(field('flow-step-0-input').value)).toEqual(DECLARATION.steps[0]!.input);
        expect(await submitted(submitFn)).toEqual(DECLARATION);
    });

    it('create mode after a flow was open starts from an empty declaration, never the flow it showed', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
        const view = render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />, qc));
        await loaded();

        // The dashboard renders create and update in the same slot.
        view.rerender(wrap(<FlowForm submitFn={submitFn} />, qc));
        await waitFor(() => expect(field('flow-name').value).toBe(''));
        expect(field('flow-name').readOnly).toBe(false);
        expect(field('flow-trigger-intent').value).toBe('');
        expect(screen.getByTestId('flow-form-step-list').querySelectorAll('li')).toHaveLength(0);
    });

    it('a stored confidence threshold off any fixed step is a valid box, so the browser submits it', async () => {
        serve(loadedFlow({ ...LOADED_BODY, trigger: { ...DECLARATION.trigger, confidence_threshold: 0.72 } }));
        render(wrap(<FlowForm flow="process_refund" submitFn={vi.fn()} />));
        await loaded();

        // The box re-derives its text in an effect after the declaration lands, one render after the name.
        await waitFor(() => expect(field('flow-trigger-confidence').value).toBe('0.72'));
        expect(field('flow-trigger-confidence').validity.valid).toBe(true);
        expect((screen.getByTestId('flow-form') as HTMLFormElement).checkValidity()).toBe(true);
    });

    it('a reload that replaces an input shows it, and releases the save its invalid text held', async () => {
        const get = vi.fn().mockResolvedValue({ ok: true, value: loadedFlow() });
        setDefaultFlowsFetcher({ list: vi.fn(), get, create: vi.fn(), update: vi.fn(), delete: vi.fn(), listRuns: vi.fn() });
        const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
        render(wrap(<FlowForm flow="process_refund" submitFn={vi.fn()} />, qc));
        await loaded();

        fireEvent.change(field('flow-step-0-input'), { target: { value: 'not json' } });
        expect((screen.getByTestId('flow-form-submit') as HTMLButtonElement).disabled).toBe(true);

        const steps = [{ ...DECLARATION.steps[0]!, input: { order: 'reloaded' } }, DECLARATION.steps[1]!];
        get.mockResolvedValue({ ok: true, value: loadedFlow({ ...LOADED_BODY, steps }) });
        await act(async () => { await qc.invalidateQueries(); });

        await waitFor(() => expect(JSON.parse(field('flow-step-0-input').value)).toEqual({ order: 'reloaded' }));
        expect(field('flow-step-0-input').getAttribute('aria-invalid')).toBe('false');
        await waitFor(() => expect((screen.getByTestId('flow-form-submit') as HTMLButtonElement).disabled).toBe(false));
    });

    it('the threshold box keeps what is typed, so `0.05` can be typed through `0.0`', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();
        await waitFor(() => expect(field('flow-trigger-confidence').value).toBe('0.7'));

        for (const typed of ['0', '0.0']) {
            fireEvent.change(field('flow-trigger-confidence'), { target: { value: typed } });
            expect(field('flow-trigger-confidence').value).toBe(typed);
        }
        fireEvent.change(field('flow-trigger-confidence'), { target: { value: '0.05' } });

        expect((await submitted(submitFn)).trigger).toMatchObject({ confidence_threshold: 0.05 });
    });

    it('a reload that takes away a step whose input held the save releases the save', async () => {
        const get = vi.fn().mockResolvedValue({ ok: true, value: loadedFlow() });
        setDefaultFlowsFetcher({ list: vi.fn(), get, create: vi.fn(), update: vi.fn(), delete: vi.fn(), listRuns: vi.fn() });
        const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
        render(wrap(<FlowForm flow="process_refund" submitFn={vi.fn()} />, qc));
        await loaded();

        fireEvent.change(field('flow-step-1-input'), { target: { value: 'not json' } });
        expect((screen.getByTestId('flow-form-submit') as HTMLButtonElement).disabled).toBe(true);

        get.mockResolvedValue({ ok: true, value: loadedFlow({ ...LOADED_BODY, steps: [DECLARATION.steps[0]!] }) });
        await act(async () => { await qc.invalidateQueries(); });

        await waitFor(() => expect(document.getElementById('flow-step-1-input')).toBeNull());
        // The box releases its key as it unmounts, which renders once more after it has left.
        await waitFor(() => expect((screen.getByTestId('flow-form-submit') as HTMLButtonElement).disabled).toBe(false));
    });

    it('a `fallback` action edits its fallback value, and another action drops it', async () => {
        serve();
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        expect(document.getElementById('flow-step-1-on-error-fallback')).toBeNull();
        fireEvent.change(field('flow-step-1-on-error'), { target: { value: 'fallback' } });
        fireEvent.change(field('flow-step-1-on-error-fallback'), { target: { value: '{"refunded": false}' } });
        // An invalid fallback holds the save, and leaving the action releases it with the box.
        fireEvent.change(field('flow-step-0-on-error'), { target: { value: 'fallback' } });
        fireEvent.change(field('flow-step-0-on-error-fallback'), { target: { value: '{"x": ' } });
        expect((screen.getByTestId('flow-form-submit') as HTMLButtonElement).disabled).toBe(true);
        fireEvent.change(field('flow-step-0-on-error'), { target: { value: '' } });
        expect((screen.getByTestId('flow-form-submit') as HTMLButtonElement).disabled).toBe(false);

        const payload = await submitted(submitFn);
        expect(payload.steps[1]!.on_error).toEqual({ action: 'fallback', fallback: { refunded: false } });
        expect('on_error' in payload.steps[0]!).toBe(false);
    });

    it('switching away from `fallback` drops the stored fallback value', async () => {
        const steps = [DECLARATION.steps[0]!, { ...DECLARATION.steps[1]!, on_error: { action: 'fallback', fallback: { refunded: false } } }];
        serve(loadedFlow({ ...LOADED_BODY, steps }));
        const submitFn = vi.fn(async (_v: FlowEdit) => loadedFlow());
        render(wrap(<FlowForm flow="process_refund" submitFn={submitFn} />));
        await loaded();

        expect(JSON.parse(field('flow-step-1-on-error-fallback').value)).toEqual({ refunded: false });
        fireEvent.change(field('flow-step-1-on-error'), { target: { value: 'abort_flow' } });

        expect((await submitted(submitFn)).steps[1]!.on_error).toEqual({ action: 'abort_flow' });
    });

    it('a flow that does not parse is shown as a load failure, never as an empty declaration to save over it', async () => {
        const get = vi.fn().mockResolvedValue({ ok: false, error: { family: 'flows', kind: 'detail', issues: [{ path: ['trigger'], message: 'Required' }] } });
        setDefaultFlowsFetcher({ list: vi.fn(), get, create: vi.fn(), update: vi.fn(), delete: vi.fn(), listRuns: vi.fn() });
        render(wrap(<FlowForm flow="process_refund" submitFn={vi.fn()} />));

        await waitFor(() => expect(get).toHaveBeenCalled());
        expect(await screen.findByTestId('resource-load-error-flows')).toBeInTheDocument();
        expect(screen.queryByTestId('flow-form')).toBeNull();
        expect(screen.queryByTestId('flow-form-submit')).toBeNull();
    });

    it('the read refuses a trigger outside the two start modes', () => {
        expect(parseWith(flowDetailSchema, { ...LOADED_BODY, trigger: { type: 'manual' } }, 'flows', 'detail').ok).toBe(false);
        expect(parseWith(flowDetailSchema, { ...LOADED_BODY, trigger: undefined }, 'flows', 'detail').ok).toBe(false);
    });

    it('a refused save shows the server\'s reason instead of doing nothing, and a cancel clears it', async () => {
        const refusal = Object.assign(new Error('Flow \'process_refund\' already exists'), { name: 'ZarelAPIError', code: 'CONFLICT' });
        const submitFn = vi.fn<(v: FlowEdit) => Promise<Flow>>().mockRejectedValue(refusal);
        render(wrap(<FlowForm submitFn={submitFn} />));

        fireEvent.click(screen.getByTestId('flow-form-submit'));

        expect((await screen.findByRole('alert')).textContent).toBe('Flow \'process_refund\' already exists');

        fireEvent.click(screen.getByTestId('flow-form-cancel'));
        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    });
});
