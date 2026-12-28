// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX, ReactNode } from 'react';
// The `role="group"` a COMPOSITE input — several controls editing parts of one field value — renders
// around its controls. Internal: not part of the published surface.
//
// The group NAMES ITSELF. `FieldInput` renders `<Label htmlFor={id}>`, which is inert against a
// `<div>`, so without a name of its own a screen-reader user tabbing in hears the part labels and
// never the field's. The name is `label` — the text `FieldInput` resolved and SHOWS, override
// included — never re-derived here from `field.label`: a re-derivation is how a `labelOverride`
// came to be shown on one side and announced as something else on the other.
//
// The block lived four times, once per composite, comment included; this is the one place it is.

import { cn } from '../../lib/cn.js';
import type { PerTypeInputProps } from './shared.js';

export interface FieldGroupProps {
    /** The renderer's own props: the id, the resolved label and the forwarded ARIA wiring. */
    input: PerTypeInputProps;
    /** The composite's layout, merged before the caller's `className`. */
    className: string;
    children: ReactNode;
}

export function FieldGroup({ input, className, children }: FieldGroupProps): JSX.Element {
    return (
        <div
            id={input.id}
            role="group"
            aria-label={input.label}
            aria-describedby={input['aria-describedby']}
            aria-invalid={input['aria-invalid']}
            aria-labelledby={input['aria-labelledby']}
            className={cn(className, input.className)}
        >
            {children}
        </div>
    );
}
