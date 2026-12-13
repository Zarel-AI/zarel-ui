// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Shared prop shapes for per-type display/input renderers.
// Internal — not part of the published surface.

import type { FieldToolDefinition, RefLabel } from '@zarel-ai/sdk';

export interface PerTypeDisplayProps {
    field: FieldToolDefinition;
    value: unknown;
    /** Resolved reference label(s) from the record's `ref_labels` sidecar. */
    displayLabel?: RefLabel;
    className?: string;
}

export interface PerTypeInputProps {
    id?: string;
    field: FieldToolDefinition;
    /** The field's name as `FieldInput` shows it: its `labelOverride`, else `field.label`, else
     *  `field.name`. A renderer that has to name itself reads THIS, so what it announces is what
     *  the visible label says. */
    label: string;
    value: unknown;
    onChange: (next: unknown) => void;
    /** Current reference value's label(s) from the record's `ref_labels`
     *  sidecar — lets the reference picker show the current selection on edit
     *  without an extra fetch. */
    displayLabel?: RefLabel;
    disabled?: boolean;
    className?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
    'aria-labelledby'?: string;
}
