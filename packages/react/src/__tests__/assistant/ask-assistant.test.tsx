// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <AskAssistant>: a suggested instruction the person edits, sent as the first message of a NEW session; the
// words are never lost and a retry never leaves a second, empty session.

import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AskAssistant } from '../../assistant/ask-assistant.js';
import { setDefaultAskAssistantFetcher, type AskAssistantFetcher } from '../../assistant/ask-assistant-fetcher.js';

afterEach(() => setDefaultAskAssistantFetcher(undefined));

function install(over: Partial<AskAssistantFetcher> = {}): { createSession: ReturnType<typeof vi.fn>; send: ReturnType<typeof vi.fn> } {
    let n = 0;
    const createSession = vi.fn(async () => ({ sessionKey: `sess-${++n}` }));
    const send = vi.fn(async () => undefined);
    setDefaultAskAssistantFetcher({ createSession: over.createSession ?? createSession, send: over.send ?? send });
    return { createSession, send };
}

const open = (): void => { fireEvent.click(screen.getByRole('button', { name: 'Ask the assistant' })); };
const box = (): HTMLTextAreaElement => screen.getByRole('textbox') as HTMLTextAreaElement;
const press = (name: string): void => { fireEvent.click(screen.getByRole('button', { name })); };

describe('<AskAssistant>', () => {
    test('opens a box with the suggestion and sends nothing until Send', () => {
        const { createSession, send } = install();
        render(<AskAssistant prompt="Add a phone field" onStarted={() => undefined} />);
        expect(screen.queryByRole('textbox')).toBeNull();
        open();
        expect(box().value).toBe('Add a phone field');
        expect(createSession).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();
    });

    test('Send opens a new session, sends the edited text as its first message and hands the key over', async () => {
        const { createSession, send } = install();
        const onStarted = vi.fn();
        render(<AskAssistant prompt="Add a phone field" onStarted={onStarted} />);
        open();
        fireEvent.change(box(), { target: { value: 'Add a mobile field' } });
        press('Send');
        await waitFor(() => expect(onStarted).toHaveBeenCalledWith('sess-1'));
        expect(createSession).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledWith(expect.objectContaining({ sessionKey: 'sess-1', message: 'Add a mobile field' }));
        expect(screen.queryByRole('textbox')).toBeNull();
    });

    test('Cancel closes the box and sends nothing', () => {
        const { createSession, send } = install();
        render(<AskAssistant prompt="x" onStarted={() => undefined} />);
        open();
        press('Cancel');
        expect(screen.queryByRole('textbox')).toBeNull();
        expect(createSession).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();
    });

    test('a session that cannot be opened is shown in the component, the text kept, and nothing is sent', async () => {
        const fetcherSend = vi.fn();
        install({ createSession: async () => { throw new Error('no service'); }, send: fetcherSend });
        const onStarted = vi.fn();
        render(<AskAssistant prompt="Add a phone field" onStarted={onStarted} />);
        open();
        fireEvent.change(box(), { target: { value: 'my words' } });
        press('Send');
        expect(await screen.findByRole('alert')).toHaveTextContent('no service');
        expect(box().value).toBe('my words');
        expect(fetcherSend).not.toHaveBeenCalled();
        expect(onStarted).not.toHaveBeenCalled();
    });

    test('a send that fails keeps the text, and trying again sends to the SAME session, with the same key, opening no other', async () => {
        const send = vi.fn()
            .mockRejectedValueOnce(new Error('model unavailable'))
            .mockResolvedValueOnce(undefined);
        const { createSession } = install({ send });
        const onStarted = vi.fn();
        render(<AskAssistant prompt="Add a phone field" onStarted={onStarted} />);
        open();
        fireEvent.change(box(), { target: { value: 'my words' } });
        press('Send');
        expect(await screen.findByRole('alert')).toHaveTextContent('model unavailable');
        expect(box().value).toBe('my words');
        expect(onStarted).not.toHaveBeenCalled();

        press('Send');
        await waitFor(() => expect(onStarted).toHaveBeenCalledWith('sess-1'));
        expect(createSession).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledTimes(2);
        const [first, second] = send.mock.calls.map((c) => c[0] as { sessionKey: string; message: string; idempotencyKey: string });
        expect(second).toEqual(first);
        expect(first!.idempotencyKey).toMatch(/^[0-9a-f]{64}$/);
    });

    test('words edited after a failed send are another message: new key, same session', async () => {
        const send = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(undefined);
        const { createSession } = install({ send });
        render(<AskAssistant prompt="p" onStarted={() => undefined} />);
        open();
        fireEvent.change(box(), { target: { value: 'one' } });
        press('Send');
        await screen.findByRole('alert');
        fireEvent.change(box(), { target: { value: 'two' } });
        press('Send');
        await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
        const [a, b] = send.mock.calls.map((c) => c[0] as { sessionKey: string; idempotencyKey: string });
        expect(b!.sessionKey).toBe(a!.sessionKey);
        expect(b!.idempotencyKey).not.toBe(a!.idempotencyKey);
        expect(createSession).toHaveBeenCalledTimes(1);
    });

    test('a failed start survives Cancel and reopening: the words and the session are still there', async () => {
        const send = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(undefined);
        const { createSession } = install({ send });
        const onStarted = vi.fn();
        render(<AskAssistant prompt="p" onStarted={onStarted} />);
        open();
        fireEvent.change(box(), { target: { value: 'my words' } });
        press('Send');
        await screen.findByRole('alert');
        press('Cancel');
        open();
        expect(box().value).toBe('my words');
        press('Send');
        await waitFor(() => expect(onStarted).toHaveBeenCalledWith('sess-1'));
        expect(createSession).toHaveBeenCalledTimes(1);
    });

    test('Send is off for empty text, and a second press while sending does nothing', async () => {
        let release: () => void = () => undefined;
        const send = vi.fn(() => new Promise<void>((resolve) => { release = resolve; }));
        const { createSession } = install({ send });
        render(<AskAssistant prompt="  " onStarted={() => undefined} />);
        open();
        expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
        fireEvent.change(box(), { target: { value: 'go' } });
        press('Send');
        await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
        expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
        release();
        await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
        expect(createSession).toHaveBeenCalledTimes(1);
    });
});
