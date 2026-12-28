// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A list of text edited one entry per line — the flow form's step
 * dependencies.
 *
 * The box keeps the TEXT the operator typed and emits the list it parses to. Rendering the box from
 * the list instead dropped a trailing space or newline as it was typed — `find ` parsed to `find`,
 * so `find my order` could only be typed as `findmyorder` — because the parse trims. The text is
 * re-derived from the list only when the list changes for a reason other than this box's own emit:
 * a load, or a cancel.
 */
import * as React from 'react';
import { usePrimitives } from '../provider/use-primitives.js';

export const parseLines = (raw: string): string[] =>
    raw.split('\n').map((s) => s.trim()).filter((s) => s.length > 0);

const EMPTY_LINES: ReadonlyArray<string> = [];

export function LinesField(props: {
    /** The `data-field` the wrapper carries, when the host addresses it. */
    readonly field?: string;
    readonly id: string;
    readonly label: string;
    readonly lines: ReadonlyArray<string> | undefined;
    readonly onLines: (next: string[]) => void;
}): React.ReactElement {
    const { Label, Textarea } = usePrimitives();
    const lines = props.lines ?? EMPTY_LINES;
    // The text, and the list it stands for. A list that is not that one came from outside, and is
    // adopted in this render. Not in an effect: a load's effect still pending when the operator typed
    // ran after the keystroke and re-derived `find ` from its parse, `find`.
    const [shown, setShown] = React.useState(() => ({ text: lines.join('\n'), of: lines }));
    let text = shown.text;
    if (lines !== shown.of) {
        text = lines.join('\n');
        setShown({ text, of: lines });
    }

    return (
        <div data-field={props.field} className="flex flex-col gap-1.5">
            <Label htmlFor={props.id}>{props.label}</Label>
            <Textarea
                id={props.id}
                value={text}
                onChange={(e) => {
                    const raw = (e.target as HTMLTextAreaElement).value;
                    const next = parseLines(raw);
                    setShown({ text: raw, of: next });
                    props.onLines(next);
                }}
            />
        </div>
    );
}
