// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';

/**
 * A role's name for a reader: its label, with the internal name (what a grant and an assignment cite)
 * set apart beside it, smaller and muted. A role with no label shows the name once, as its label.
 */
export function RoleTitle({ label, name }: { readonly label: string; readonly name: string }): React.ReactElement {
    return (
        <span className="inline-flex flex-wrap items-baseline gap-x-2">
            <strong className="font-medium">{label}</strong>
            {label !== name && <code className="text-xs text-muted-foreground">{name}</code>}
        </span>
    );
}
