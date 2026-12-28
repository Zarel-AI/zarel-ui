// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { useEffect, useState } from 'react';
import { useScheduler } from '../scheduler/index.js';

/**
 * Returns `value` after it has been stable for `delayMs`. Used by the reference
 * picker so typing does not issue a backend search on every keystroke.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
    const scheduler = useScheduler();
    const [debounced, setDebounced] = useState<T>(value);
    useEffect(() => scheduler.after(delayMs, () => { setDebounced(value); }), [scheduler, value, delayMs]);
    return debounced;
}
