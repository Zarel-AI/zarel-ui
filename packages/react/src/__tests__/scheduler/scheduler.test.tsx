// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Time is injected into the UI: the port, its two adapters, the provider, and the debounce
// that reads it.

import { describe, test, expect, vi, afterEach } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import { SchedulerProvider, browserScheduler, createManualScheduler, useScheduler, type Scheduler } from '../../scheduler/index.js';
import { MAX_TIMER_DELAY_MS } from '../../scheduler/browser-scheduler.js';
import { useDebouncedValue } from '../../lib/use-debounced-value.js';

describe('createManualScheduler', () => {
    test('runs nothing until time is advanced, then each task as it falls due, in that order', () => {
        const scheduler = createManualScheduler(1000);
        const ran: string[] = [];
        scheduler.after(20, () => ran.push(`b@${scheduler.now()}`));
        scheduler.after(10, () => ran.push(`a@${scheduler.now()}`));
        scheduler.after(10, () => ran.push(`a2@${scheduler.now()}`));
        expect(scheduler.pending()).toBe(3);

        scheduler.advance(9);
        expect(ran).toEqual([]);
        expect(scheduler.now()).toBe(1009);

        scheduler.advance(11);
        expect(ran).toEqual(['a@1010', 'a2@1010', 'b@1020']);
        expect(scheduler.pending()).toBe(0);
    });

    test('a task armed by another runs in the same advance when it falls due inside the window', () => {
        const scheduler = createManualScheduler();
        const ran: number[] = [];
        scheduler.after(5, () => {
            ran.push(scheduler.now());
            scheduler.after(5, () => ran.push(scheduler.now()));
            scheduler.after(50, () => ran.push(scheduler.now()));
        });
        scheduler.advance(20);
        expect(ran).toEqual([5, 10]);
        expect(scheduler.pending()).toBe(1);
        expect(scheduler.now()).toBe(20);
    });

    test('an interval runs once per period, and a cancelled task never runs', () => {
        const scheduler = createManualScheduler();
        const ticks: number[] = [];
        const stop = scheduler.every(10, () => ticks.push(scheduler.now()));
        const cancel = scheduler.after(15, () => ticks.push(-1));
        cancel();
        cancel();
        scheduler.advance(35);
        expect(ticks).toEqual([10, 20, 30]);
        stop();
        scheduler.advance(100);
        expect(ticks).toEqual([10, 20, 30]);
        expect(scheduler.pending()).toBe(0);
    });
});

describe('createManualScheduler refuses a delay it cannot count', () => {
    test.each([Number.NaN, Number.POSITIVE_INFINITY, -1])('%s', (ms) => {
        const scheduler = createManualScheduler();
        scheduler.every(10, () => undefined);
        expect(() => { scheduler.advance(ms); }).toThrow('common.schedulerDelayInvalid');
        expect(() => scheduler.after(ms, () => undefined)).toThrow('common.schedulerDelayInvalid');
        expect(() => scheduler.every(ms, () => undefined)).toThrow('common.schedulerDelayInvalid');
        expect(scheduler.now()).toBe(0);
    });
});

describe('browserScheduler', () => {
    afterEach(() => { vi.useRealTimers(); });

    // The adapter IS the global clock, so this one test reads it through vitest's fake timers.
    test('wraps the browser timers and clock', () => {
        vi.useFakeTimers({ now: 5000 });
        const ran: string[] = [];
        browserScheduler.after(10, () => ran.push('once'));
        const cancelled = browserScheduler.after(10, () => ran.push('cancelled'));
        cancelled();
        const stop = browserScheduler.every(10, () => ran.push('tick'));
        vi.advanceTimersByTime(25);
        stop();
        vi.advanceTimersByTime(25);
        expect(ran).toEqual(['once', 'tick', 'tick']);
        expect(browserScheduler.now()).toBe(5050);
    });

    // Past 2^31-1 ms a browser timer's delay overflows and it fires at once: a 30-day token renewal
    // would refresh on the spot, and every renewal after it. The adapter cuts the wait short instead.
    test('cuts a delay longer than a timer can count to the longest it can, never to zero', () => {
        vi.useFakeTimers({ now: 0 });
        const ran: string[] = [];
        browserScheduler.after(30 * 24 * 3600 * 1000, () => ran.push('after'));
        const stop = browserScheduler.every(30 * 24 * 3600 * 1000, () => ran.push('every'));
        // An overflowed delay fires at the next tick: one millisecond tells, before an overflowed
        // interval could spin.
        vi.advanceTimersByTime(1);
        expect(ran).toEqual([]);
        stop();
        vi.advanceTimersByTime(MAX_TIMER_DELAY_MS - 2);
        expect(ran).toEqual([]);
        vi.advanceTimersByTime(1);
        expect(ran).toEqual(['after']);
    });
});

describe('<SchedulerProvider>', () => {
    test('hands its subtree the scheduler it was given, and the browser\'s when given none', () => {
        const manual = createManualScheduler();
        const read = (wrapper: React.FC<{ children: React.ReactNode }>): Scheduler => renderHook(() => useScheduler(), { wrapper }).result.current;
        expect(read(({ children }) => <SchedulerProvider scheduler={manual}>{children}</SchedulerProvider>)).toBe(manual);
        expect(read(({ children }) => <SchedulerProvider>{children}</SchedulerProvider>)).toBe(browserScheduler);
    });

    test('useScheduler() without a provider throws, rather than falling back to the browser\'s timers', () => {
        const Reader = (): null => { useScheduler(); return null; };
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        expect(() => render(<Reader />, { wrapper: ({ children }) => <>{children}</> })).toThrow('common.schedulerProviderMissing');
        vi.restoreAllMocks();
    });
});

describe('useDebouncedValue', () => {
    test('answers the new value once it has held for the delay on the injected scheduler', () => {
        const scheduler = createManualScheduler();
        const Show = ({ value }: { value: string }): React.JSX.Element => <span data-testid="shown">{useDebouncedValue(value, 300)}</span>;
        const wrapper = ({ children }: { children?: React.ReactNode }): React.JSX.Element => <SchedulerProvider scheduler={scheduler}>{children}</SchedulerProvider>;
        const { rerender } = render(<Show value="a" />, { wrapper });

        rerender(<Show value="ab" />);
        act(() => { scheduler.advance(299); });
        expect(screen.getByTestId('shown')).toHaveTextContent(/^a$/);
        // A keystroke inside the window restarts it.
        rerender(<Show value="abc" />);
        act(() => { scheduler.advance(299); });
        expect(screen.getByTestId('shown')).toHaveTextContent(/^a$/);
        act(() => { scheduler.advance(1); });
        expect(screen.getByTestId('shown')).toHaveTextContent(/^abc$/);
        expect(scheduler.pending()).toBe(0);
    });

    test('lets go of its timer on unmount', () => {
        const scheduler = createManualScheduler();
        const wrapper = ({ children }: { children?: React.ReactNode }): React.JSX.Element => <SchedulerProvider scheduler={scheduler}>{children}</SchedulerProvider>;
        const { unmount } = renderHook(() => useDebouncedValue('x', 300), { wrapper });
        expect(scheduler.pending()).toBe(1);
        unmount();
        expect(scheduler.pending()).toBe(0);
    });
});
