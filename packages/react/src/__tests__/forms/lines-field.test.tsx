// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <LinesField> keeps the text the operator typed while a list that arrives from outside — a load, a
 * cancel — replaces it.
 *
 * The race this holds: a load commits, and before its passive effects run the operator types. The
 * box used to re-derive its text in an effect, so the load's late effect overwrote what the box had
 * just emitted, and the typing render's effect then re-derived `find ` from its own parse: `find`.
 * The flow form's clause for trailing spaces failed that way on a slow runner. Here the load
 * is a default-priority update outside `act`, which React commits in one task and runs its passive
 * effects in a later one, and the keystroke lands between the two — every run, not only a slow one.
 */
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { LinesField } from '../../forms/lines-field.js';
import { PrimitivesProvider } from '../../provider/index.js';
import { testPrimitives } from '../test-primitives.js';

const LOADED = ['lookup an order'];

/** How the test sets the list from outside the box, as a load or a cancel does. */
const outside = React.createRef<{ set: (next: ReadonlyArray<string>) => void }>();
const setFromOutside = (next: ReadonlyArray<string>): void => outside.current!.set(next);

function Host(): React.ReactElement {
    const [lines, setLines] = React.useState<ReadonlyArray<string>>([]);
    React.useImperativeHandle(outside, () => ({ set: setLines }), []);
    return (
        <>
            <span data-testid="committed">{lines.join('|')}</span>
            <LinesField id="box" label="Lines" lines={lines} onLines={setLines} />
        </>
    );
}

/** Resolves on the first DOM mutation that makes `done` true: a microtask after the commit, before the scheduler's next task. */
function committed(container: HTMLElement, done: () => boolean): Promise<void> {
    return new Promise((resolve) => {
        const observer = new MutationObserver(() => {
            if (!done()) return;
            observer.disconnect();
            resolve();
        });
        observer.observe(container, { subtree: true, childList: true, characterData: true });
    });
}

describe('<LinesField>', () => {
    let container: HTMLElement;
    let root: Root;
    const actEnvironment = (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT;

    beforeEach(() => {
        // Outside `act`, so React schedules as it does in a browser: `act` would flush every effect at once.
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        flushSync(() => root.render(<PrimitivesProvider value={testPrimitives}><Host /></PrimitivesProvider>));
    });

    afterEach(() => {
        flushSync(() => root.unmount());
        container.remove();
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = actEnvironment;
    });

    const box = (): HTMLTextAreaElement => container.querySelector('#box') as HTMLTextAreaElement;
    const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

    it('keeps a trailing space typed between a load\'s commit and its effects', async () => {
        const loaded = committed(container, () => container.querySelector('[data-testid="committed"]')!.textContent === LOADED.join('|'));
        setFromOutside(LOADED);
        await loaded;

        fireEvent.change(box(), { target: { value: 'find ' } });
        await settle();
        expect(box().value).toBe('find ');
    });

    it('shows a list that arrives from outside, and keeps what is typed after it', async () => {
        setFromOutside(LOADED);
        await settle();
        expect(box().value).toBe('lookup an order');

        fireEvent.change(box(), { target: { value: 'find my order\n' } });
        await settle();
        expect(box().value).toBe('find my order\n');

        setFromOutside(['a', 'b']);
        await settle();
        expect(box().value).toBe('a\nb');
    });
});
