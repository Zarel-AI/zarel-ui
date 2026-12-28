// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Two sub-edits of ONE composite input inside ONE React batch.
 *
 * Every composite built its emission by merging one sub-edit onto the `value` PROP, so two edits
 * that land before the parent re-renders both read the same stale prop and only the last survives:
 * Street then City emitted `{ city }`, Years then Months emitted `P2M`. A person typing never hits
 * it — each keystroke is its own task, and `Controller` re-renders between them — and neither does
 * browser autofill through native `<input>`s, because React flushes after every `change` on a
 * controlled input dispatched from outside its own handlers. A React handler that fills several
 * boxes does hit it: "same as billing", a saved-address picker, two chips cleared at once.
 *
 * The parent here FEEDS THE VALUE BACK, as `Controller` does, and the batch is one React event
 * handler dispatching every edit (see `inOneBatch`, which also proves no parent rendered between
 * them). Every case asserts the LAST emission carries every part, and the controls below pin the other half
 * of the rule — once a render has happened or the task has ended, the prop is the truth again,
 * whoever moved it.
 */
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldInput } from '../../../primitives/field-input.js';
import { ReferenceInput } from '../../../primitives/types/reference-input.js';
import { PrimitivesProvider } from '../../../provider/index.js';
import type { CheckboxProps } from '../../../provider/index.js';
import { testPrimitives } from '../../test-primitives.js';

const address: FieldToolDefinition = { name: 'billing', type: 'address', required: false, label: 'Billing address' };
const point: FieldToolDefinition = { name: 'site', type: 'geolocation', required: false, label: 'Site' };
const span: FieldToolDefinition = { name: 'notice', type: 'period', required: false, label: 'Notice span' };
const environments: FieldToolDefinition = {
    name: 'allowed_environments',
    type: 'enum[]',
    required: false,
    label: 'Environments',
    options: ['dev', 'staging', 'prod'],
    values: { dev: 'Development', staging: 'Staging', prod: 'Production' },
};

const box = (label: string): HTMLInputElement => screen.getByLabelText(label) as HTMLInputElement;
function lastEmitted(onChange: ReturnType<typeof vi.fn>): unknown {
    expect(onChange).toHaveBeenCalled();
    return onChange.mock.lastCall![0];
}

/**
 * Commits of every controlled parent below — counted in a layout effect, which runs synchronously
 * on each commit — so `inOneBatch` can prove its edits were one batch. A
 * React that flushed between them would make the unfixed code emit every part, and the suite would
 * pass over the defect with nothing saying so.
 */
let parentCommits = 0;

/** The parent `Controller` is: it stores what the field emits and hands it back as the prop. */
function Controlled(
    { field, initial, onChange }: { field: FieldToolDefinition; initial: unknown; onChange: (next: unknown) => void },
): React.JSX.Element {
    const [value, setValue] = React.useState<unknown>(initial);
    React.useLayoutEffect(() => { parentCommits += 1; });
    return (
        <FieldInput
            field={field}
            value={value}
            onChange={(next) => {
                setValue(next);
                onChange(next);
            }}
        />
    );
}

/**
 * Dispatches every edit with no render between them.
 *
 * Nested inside ONE React event handler, which is the only place React holds a batch open across
 * dispatches: a `change` on a controlled `<input>` dispatched from outside one makes React flush
 * synchronously when that event ends, to restore the DOM value — so an `act()` around two
 * `fireEvent`s, or `unstable_batchedUpdates`, re-renders between them and the test passes over the
 * defect (measured: green on the unfixed code, both ways). A handler that fills several boxes —
 * "same as billing", a saved-address picker — runs exactly like this.
 */
function inOneBatch(...edits: Array<() => void>): void {
    const seen: number[] = [];
    const { getByRole, unmount } = render(
        <button
            type="button"
            onClick={() => {
                for (const edit of edits) {
                    seen.push(parentCommits);
                    edit();
                }
                seen.push(parentCommits);
            }}
        >
            fill
        </button>,
    );
    fireEvent.click(getByRole('button', { name: 'fill' }));
    unmount();
    // Every edit, and the end of the handler, saw the same count: nothing committed between them.
    expect(new Set(seen).size).toBe(1);
}

describe('a composite input keeps every sub-edit of one batch', () => {
    it('address: Street then City emits both', () => {
        const onChange = vi.fn();
        render(<Controlled field={address} initial={undefined} onChange={onChange} />);
        inOneBatch(
            () => fireEvent.change(box('Street'), { target: { value: '1 Main St' } }),
            () => fireEvent.change(box('City'), { target: { value: 'Springfield' } }),
        );
        expect(lastEmitted(onChange)).toEqual({ street: '1 Main St', city: 'Springfield' });
        expect(box('Street').value).toBe('1 Main St');
        expect(box('City').value).toBe('Springfield');
    });

    it('geolocation: Latitude then Longitude emits both', () => {
        const onChange = vi.fn();
        render(<Controlled field={point} initial={undefined} onChange={onChange} />);
        inOneBatch(
            () => fireEvent.change(box('Latitude'), { target: { value: '40.7' } }),
            () => fireEvent.change(box('Longitude'), { target: { value: '-74' } }),
        );
        expect(lastEmitted(onChange)).toEqual({ latitude: 40.7, longitude: -74 });
        expect(box('Latitude').value).toBe('40.7');
        expect(box('Longitude').value).toBe('-74');
    });

    it('period: Years then Months emits both', () => {
        const onChange = vi.fn();
        render(<Controlled field={span} initial={undefined} onChange={onChange} />);
        inOneBatch(
            () => fireEvent.change(box('Years'), { target: { value: '1' } }),
            () => fireEvent.change(box('Months'), { target: { value: '2' } }),
        );
        expect(lastEmitted(onChange)).toBe('P1Y2M');
        expect(box('Years').value).toBe('1');
        expect(box('Months').value).toBe('2');
    });

    it('period: a stored sign carries into both edits of the batch', () => {
        const onChange = vi.fn();
        render(<Controlled field={span} initial="-P3D" onChange={onChange} />);
        inOneBatch(
            () => fireEvent.change(box('Years'), { target: { value: '1' } }),
            () => fireEvent.change(box('Months'), { target: { value: '2' } }),
        );
        expect(lastEmitted(onChange)).toBe('-P1Y2M3D');
    });

    it('period: a sign ticked on an empty span carries into a count in the same batch', () => {
        // The tick alone writes no value — an all-zero span has no spelling — only the remembered
        // sign, and a count that read the sign from this render's state came out positive.
        const onChange = vi.fn();
        render(<Controlled field={span} initial={undefined} onChange={onChange} />);
        inOneBatch(
            () => fireEvent.click(screen.getByLabelText('Negative')),
            () => fireEvent.change(box('Years'), { target: { value: '1' } }),
        );
        expect(lastEmitted(onChange)).toBe('-P1Y');
        expect(screen.getByLabelText('Negative')).toBeChecked();
    });

    it('enum[]: two toggles keep both, in the order they were made', () => {
        const onChange = vi.fn();
        render(<Controlled field={environments} initial={[]} onChange={onChange} />);
        inOneBatch(
            () => fireEvent.click(screen.getByRole('checkbox', { name: 'Production' })),
            () => fireEvent.click(screen.getByRole('checkbox', { name: 'Development' })),
        );
        expect(lastEmitted(onChange)).toEqual(['prod', 'dev']);
        expect(screen.getByRole('checkbox', { name: 'Production' })).toBeChecked();
        expect(screen.getByRole('checkbox', { name: 'Development' })).toBeChecked();
    });

    it('enum[]: a check and an uncheck in one batch both land', () => {
        const onChange = vi.fn();
        render(<Controlled field={environments} initial={['staging']} onChange={onChange} />);
        inOneBatch(
            () => fireEvent.click(screen.getByRole('checkbox', { name: 'Production' })),
            () => fireEvent.click(screen.getByRole('checkbox', { name: 'Staging' })),
        );
        expect(lastEmitted(onChange)).toEqual(['prod']);
    });

    it('enum[]: the same box ticked twice in one batch is stored once', () => {
        // A native checkbox toggles its own DOM state, so two clicks there are a tick and an untick.
        // A Radix-shaped one answers `!checked` from its PROP, which nothing has re-rendered since
        // the first tick — so the second reports `true` again, and appending again stored the member
        // twice. This stands in for it.
        const PropCheckbox: React.FC<CheckboxProps> = ({ id, checked, disabled, onCheckedChange }) => (
            <button
                type="button"
                role="checkbox"
                id={id}
                aria-checked={checked === true}
                disabled={disabled}
                onClick={() => onCheckedChange?.(checked !== true)}
            />
        );
        const onChange = vi.fn();
        render(<Controlled field={environments} initial={[]} onChange={onChange} />, {
            wrapper: ({ children }) => (
                <PrimitivesProvider value={{ ...testPrimitives, Checkbox: PropCheckbox }}>{children}</PrimitivesProvider>
            ),
        });
        const prod = screen.getByRole('checkbox', { name: 'Production' });
        inOneBatch(() => fireEvent.click(prod), () => fireEvent.click(prod));
        expect(lastEmitted(onChange)).toEqual(['prod']);
    });

    it('reference[]: two chips removed in one batch are both gone', () => {
        const onChange = vi.fn();
        const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
        const members: FieldToolDefinition = {
            name: 'members', type: 'reference[]', required: false, references: 'users', display_field: 'name',
        };
        function ControlledReferences(): React.JSX.Element {
            const [value, setValue] = React.useState<unknown>([1, 2, 3]);
            React.useLayoutEffect(() => { parentCommits += 1; });
            return (
                <ReferenceInput
                    id="f"
                    field={members}
                    label="Members"
                    value={value}
                    displayLabel={['alice', 'bob', 'carol']}
                    onChange={(next) => {
                        setValue(next);
                        onChange(next);
                    }}
                />
            );
        }
        render(<QueryClientProvider client={client}><ControlledReferences /></QueryClientProvider>);
        const removeOf = (label: string): HTMLElement =>
            within(screen.getByText(label).closest('div')!).getByRole('button', { name: 'Remove' });
        const alice = removeOf('alice');
        const carol = removeOf('carol');
        inOneBatch(() => fireEvent.click(alice), () => fireEvent.click(carol));
        expect(lastEmitted(onChange)).toEqual([2]);
    });
});

describe('once a render has happened, the prop is the truth again', () => {
    it('a value from OUTSIDE between two edits is what the next edit builds on', () => {
        const onChange = vi.fn();
        const { rerender } = render(<FieldInput field={address} value={undefined} onChange={onChange} />);
        fireEvent.change(box('Street'), { target: { value: '1 Main St' } });
        expect(lastEmitted(onChange)).toEqual({ street: '1 Main St' });
        // A form reset, or the next record in the same mounted form: the street we emitted is gone.
        rerender(<FieldInput field={address} value={{ country: 'AR' }} onChange={onChange} />);
        fireEvent.change(box('City'), { target: { value: 'Rosario' } });
        expect(lastEmitted(onChange)).toEqual({ country: 'AR', city: 'Rosario' });
    });

    it('a parent that REFUSES an edit is not overruled by the next one', () => {
        // A parent that re-renders with the value it already had has said no to the emission. The
        // next edit builds on what the parent holds, not on the edit it refused.
        const onChange = vi.fn();
        function Refusing(): React.JSX.Element {
            const [, force] = React.useReducer((n: number) => n + 1, 0);
            return (
                <FieldInput
                    field={address}
                    value={{ country: 'AR' }}
                    onChange={(next) => {
                        onChange(next);
                        force();
                    }}
                />
            );
        }
        render(<Refusing />);
        fireEvent.change(box('Street'), { target: { value: '1 Main St' } });
        fireEvent.change(box('City'), { target: { value: 'Rosario' } });
        expect(lastEmitted(onChange)).toEqual({ country: 'AR', city: 'Rosario' });
    });

    it('a parent that refuses by NOT re-rendering is not overruled once the task ends', async () => {
        // The idiomatic refusal: `onChange` declines to set state, so nothing renders at all. Only
        // the end of the task releases the refused emission, and a later edit — its own task, as a
        // person's next keystroke is — must not carry it into the field.
        const onChange = vi.fn();
        render(<FieldInput field={address} value={{ country: 'AR' }} onChange={onChange} />);
        fireEvent.change(box('Street'), { target: { value: '<script>' } });
        await Promise.resolve();
        fireEvent.change(box('City'), { target: { value: 'Rosario' } });
        expect(lastEmitted(onChange)).toEqual({ country: 'AR', city: 'Rosario' });
    });
});
