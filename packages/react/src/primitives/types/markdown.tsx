// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { usePrimitives } from '../../provider/index.js';
import { cn } from '../../lib/cn.js';
import { stringFromInput } from '../../validation/coercers.js';
import { EM_DASH } from '../../lib/format-value.js';
import type { PerTypeDisplayProps, PerTypeInputProps } from './shared.js';
import { MarkdownText } from './markdown-text.js';

// First-class `markdown` field renderers. Markdown is a semantic string type
// (spec-058): authored as multi-line Markdown text, displayed as a safe formatted
// preview. `MarkdownInput` is synchronous (host Textarea); `MarkdownDisplay` renders
// through `MarkdownText` (./markdown-text), which lazy-loads the react-markdown renderer
// (./markdown-preview) into its own chunk.

export function MarkdownInput(props: PerTypeInputProps): React.JSX.Element {
    const { Textarea } = usePrimitives();
    const { id, value, onChange, disabled, className } = props;
    const text = stringFromInput(value);

    return (
        <Textarea
            id={id}
            value={text}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-labelledby={props['aria-labelledby']}
            className={className}
            rows={8}
        />
    );
}

export function MarkdownDisplay({ value, className }: PerTypeDisplayProps): React.JSX.Element {
    if (value === null || value === undefined || value === '') {
        return <span className={cn('text-muted-foreground', className)}>{EM_DASH}</span>;
    }
    return <MarkdownText text={stringFromInput(value)} className={className} />;
}
