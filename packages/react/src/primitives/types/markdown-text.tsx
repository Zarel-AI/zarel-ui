// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';

// The ONE place the react-markdown renderer is reached: `React.lazy` keeps it, and its
// remark/micromark tree, in a chunk of its own (the Spec-044 bundle-size cap holds per chunk).
// This module imports nothing but React, so the conversation module may render through it
// without reaching the field primitives' SDK types (`conversation/types.ts`, QI-001).
const MarkdownPreview = React.lazy(() => import('./markdown-preview.js'));

export interface MarkdownTextProps {
    text: string;
    className?: string;
    /**
     * The text was written by a model, not by a person the reader trusts. It renders no
     * image and no link: an image is a request the browser sends unasked, to wherever the text
     * says, and a link is an address the reader is invited to follow. A prompt injection writes
     * both. A link's words stay, as text.
     */
    untrusted?: boolean;
}

/**
 * Markdown text rendered as the safe formatted preview, with the raw text shown while the
 * renderer's chunk loads. A `markdown` field's display (`MarkdownDisplay`) and a conversation's
 * assistant turn (`conversation/message-list.tsx`) both render through it.
 */
export function MarkdownText({ text, className, untrusted }: MarkdownTextProps): React.JSX.Element {
    return (
        <React.Suspense fallback={<span className={className}>{text}</span>}>
            <MarkdownPreview value={text} className={className} untrusted={untrusted} />
        </React.Suspense>
    );
}
