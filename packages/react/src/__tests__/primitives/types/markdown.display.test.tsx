// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { preloadMarkdownPreview } from '../../preload-lazy-chunk.js';

const bodyField: FieldToolDefinition = {
    name: 'body',
    type: 'markdown',
    required: false,
    label: 'Body',
};

describe('FieldDisplay — markdown', () => {
    // The lazy markdown chunk is loaded before any assertion starts its clock — see
    // `preload-lazy-chunk.ts`. Without it these `findBy*` calls time the machine, not the render.
    beforeAll(preloadMarkdownPreview);

    it('renders an em-dash placeholder for null/undefined/empty-string (FR-005)', () => {
        const { container, rerender } = render(<FieldDisplay field={bodyField} value={null} />);
        expect(container.textContent).toContain('—');
        rerender(<FieldDisplay field={bodyField} value={undefined} />);
        expect(container.textContent).toContain('—');
        rerender(<FieldDisplay field={bodyField} value="" />);
        expect(container.textContent).toContain('—');
    });

    it('renders formatted elements for headings, lists, emphasis and code (FR-004)', async () => {
        const md = '# Title\n\n- one\n- two\n\n**bold** and `inline`';
        render(<FieldDisplay field={bodyField} value={md} />);
        expect(await screen.findByRole('heading', { name: 'Title' })).toBeInTheDocument();
        expect(await screen.findByText('one')).toBeInTheDocument();
        expect(await screen.findByText('two')).toBeInTheDocument();
        expect(await screen.findByText('bold')).toBeInTheDocument();
        expect(await screen.findByText('inline')).toBeInTheDocument();
    });

    it('neutralizes embedded raw HTML (FR-006)', async () => {
        const md = 'before <script>window.pwned=1</script> after';
        const { container } = render(<FieldDisplay field={bodyField} value={md} />);
        expect(await screen.findByText(/after/)).toBeInTheDocument();
        expect(container.querySelector('script')).toBeNull();
    });

    it('neutralizes javascript: link schemes (FR-007)', async () => {
        const md = '[click](javascript:alert(1))';
        render(<FieldDisplay field={bodyField} value={md} />);
        const link = await screen.findByText('click');
        const href = link.getAttribute('href') ?? '';
        expect(href.toLowerCase()).not.toContain('javascript:');
    });

    it('opens external links in a new context with rel protections (FR-008)', async () => {
        const md = '[site](https://example.com)';
        render(<FieldDisplay field={bodyField} value={md} />);
        const link = await screen.findByRole('link', { name: 'site' });
        expect(link).toHaveAttribute('href', 'https://example.com');
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
        expect(link.getAttribute('rel')).toContain('noopener');
    });
});
