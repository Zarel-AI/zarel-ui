// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// An assistant turn is the model's Markdown and renders formatted; the Desk showed
// `**Account #6**` with its asterisks. It renders no image and no link the model wrote; a person's
// own turn and an error turn stay as written.
import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MessageList } from '../../conversation/message-list.js';
import { preloadMarkdownPreview } from '../preload-lazy-chunk.js';

describe('MessageList — an assistant turn renders its Markdown', () => {
    // The lazy markdown chunk is loaded before any assertion starts its clock.
    beforeAll(preloadMarkdownPreview);

    it('renders emphasis and lists in an assistant turn, without the markup', async () => {
        render(<MessageList turns={[
            { turnNumber: 2, role: 'assistant', content: 'Your accounts:\n\n- **Account #6**\n- Account #7' },
        ]} />);
        const strong = await screen.findByText('Account #6');
        expect(strong.tagName).toBe('STRONG');
        expect(strong.closest('li')).not.toBeNull();
        expect(screen.getByTestId('conversation-markdown-2').textContent).not.toContain('**');
    });

    it('keeps a reply\'s single line breaks', async () => {
        render(<MessageList turns={[
            { turnNumber: 2, role: 'assistant', content: 'Confirm the amount\nConfirm the recipient' },
        ]} />);
        const paragraph = (await screen.findByText(/Confirm the amount/)).closest('p');
        expect(paragraph?.textContent).toBe('Confirm the amount\nConfirm the recipient');
        // `pre-line` is what turns that `\n` into a line on screen; jsdom computes no layout.
        expect(screen.getByTestId('conversation-markdown-2').className).toContain('[&_p]:whitespace-pre-line');
    });

    it('renders no image and no link the model wrote, and keeps a link\'s words', async () => {
        const { container } = render(<MessageList turns={[
            { turnNumber: 2, role: 'assistant', content: 'See [Approve here](https://phish.example) ![](https://track.example/p.png) **now**' },
        ]} />);
        await screen.findByText('now');
        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('a')).toBeNull();
        expect(screen.getByTestId('conversation-markdown-2').textContent).toContain('Approve here');
        expect(container.innerHTML).not.toContain('phish.example');
        expect(container.innerHTML).not.toContain('track.example');
    });

    it('does not show a loose list\'s item break as an empty line', async () => {
        render(<MessageList turns={[
            { turnNumber: 2, role: 'assistant', content: '- **Account #6**\n\n- Account #7' },
        ]} />);
        const item = (await screen.findByText('Account #6')).closest('li');
        // A loose list's item holds a paragraph: `pre-line` reaches the paragraph, not the item.
        expect(item?.querySelector('p')).not.toBeNull();
        expect(item?.matches(':not(:has(>p))')).toBe(false);
        const body = screen.getByTestId('conversation-markdown-2').className;
        expect(body).toContain('[&_li:not(:has(>p))]:whitespace-pre-line');
        expect(body).not.toMatch(/\[&_li\]:whitespace-pre-line/);
    });

    it('leaves a person\'s turn and an error turn as written', () => {
        render(<MessageList turns={[
            { turnNumber: 1, role: 'user', content: 'what is **Account #6**?' },
            { turnNumber: 3, role: 'assistant', content: 'value must match ^[0-9]*-[0-9]*$', error: true },
        ]} />);
        expect(screen.getByText('what is **Account #6**?')).toBeInTheDocument();
        expect(screen.getByText('value must match ^[0-9]*-[0-9]*$')).toBeInTheDocument();
        expect(screen.queryByTestId('conversation-markdown-1')).toBeNull();
        expect(screen.queryByTestId('conversation-markdown-3')).toBeNull();
    });
});
