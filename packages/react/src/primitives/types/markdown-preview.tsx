// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
import Markdown, { type Components } from 'react-markdown';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { cn } from '../../lib/cn.js';

// Lazy chunk boundary: this module is the ONLY importer of react-markdown +
// rehype-sanitize, reached exclusively via React.lazy from MarkdownText. That
// keeps the renderer (and its remark/micromark tree) out of the main index chunk
// so the Spec-044 bundle-size cap holds per chunk. Do NOT import this module
// statically from any other source file.

// Tighten the hardened default schema to safe URL protocols only. Everything
// else (dropping <script>, event-handler attributes, etc.) inherits the default.
const schema = {
    ...defaultSchema,
    protocols: {
        ...defaultSchema.protocols,
        href: ['http', 'https', 'mailto'],
        src: ['http', 'https'],
    },
};

const components: Components = {
    a({ node: _node, href, children, ...rest }) {
        const isExternal = typeof href === 'string' && /^https?:/i.test(href);
        const externalProps = isExternal
            ? { target: '_blank', rel: 'noreferrer noopener' }
            : {};
        return (
            <a {...rest} href={href} {...externalProps}>
                {children}
            </a>
        );
    },
};

/** What an untrusted text may not render: see `MarkdownTextProps.untrusted`. */
const UNTRUSTED_ELEMENTS = ['img', 'a'];

export interface MarkdownPreviewProps {
    value: string;
    className?: string;
    untrusted?: boolean;
}

export default function MarkdownPreview({ value, className, untrusted }: MarkdownPreviewProps): JSX.Element {
    return (
        <div className={cn('zarel-md', className)}>
            <Markdown
                rehypePlugins={[[rehypeSanitize, schema]]}
                components={components}
                {...(untrusted ? { disallowedElements: UNTRUSTED_ELEMENTS, unwrapDisallowed: true } : {})}
            >
                {value}
            </Markdown>
        </div>
    );
}
