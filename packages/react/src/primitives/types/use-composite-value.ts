// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
// The one place a composite input — several controls editing parts of ONE field value — reads the
// value a sub-edit is merged onto.
//
// Every composite used to merge onto the `value` PROP. Two sub-edits that land in one React batch
// then both read the same stale prop and only the last survives: Street then City emitted `{ city }`.
// The prop is stale only while the batch that emitted is still running, so that is the rule, and it
// needs no comparison of values at all:
//
//   - an emission made in this batch is pending, and the next sub-edit merges onto IT;
//   - the pending emission is RELEASED by whichever comes first — a render, or the end of the task
//     that made it — and from then on the prop is the truth again, whoever moved it: our own
//     emission fed back, a form reset, the next record, or a parent that refused the edit.
//
// BOTH releases are needed. A render alone kept a refusal that never re-renders — a parent whose
// `onChange` simply declines to set state — pending forever, so the user's next, separate edit
// carried the refused one along. The end of the task alone kept a refusal pending through a parent
// that re-rendered with what it already held, within one task. "A render happened" is a per-render
// token the handlers capture: React attaches the handlers of the render it committed, so a handler
// whose token is not the pending emission's belongs to a later render. No effect and no write during
// render — a render React throws away leaves nothing behind.
//
// Two things the rule cannot see, both because nothing tells a composite what its parent did:
//   - a parent that refuses an edit WITHIN the batch, by not setting state, is indistinguishable from
//     one that accepted it and has not rendered yet, so the next sub-edit of that batch carries the
//     refused part along. Merging onto the prop instead loses every accepted part, which is the
//     defect; a parent that refuses a part has to judge the whole value it is handed.
//   - a parent that commits the value LATER than the task — in a transition, or after a round trip —
//     hands back a stale prop after the release, so an edit in a later task merges onto that. This is
//     what every composite did before, for every edit; such a parent owns the value it defers.

/** What a composite input reads and writes through. */
export interface CompositeValue<T> {
    /** The value the next sub-edit merges onto: an emission still pending in this batch, else the prop. */
    readonly latest: () => T;
    /** Hands `next` to `onChange`, and holds it as the base of the next sub-edit until released. */
    readonly emit: (next: T) => void;
}

export function useCompositeValue<T>(value: T, onChange: (next: T) => void): CompositeValue<T> {
    // The release rule needs a token that is NEW on every render, and an auto-memoizing compiler
    // would cache a dependency-free `{}` for good, so a pending emission would outlive every render.
    // This hook opts out rather than depending on no compiler ever reaching it.
    'use no memo';
    const pending = React.useRef<{ readonly render: object; readonly value: T } | null>(null);
    const render = {};
    return {
        latest: (): T => (pending.current !== null && pending.current.render === render ? pending.current.value : value),
        emit: (next: T): void => {
            const entry = { render, value: next };
            pending.current = entry;
            // The end of the task. A later emission in the same batch replaces `entry` and owns its
            // own release.
            queueMicrotask(() => {
                if (pending.current === entry) pending.current = null;
            });
            onChange(next);
        },
    };
}
