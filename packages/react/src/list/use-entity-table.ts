// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Public escape hatch — consumers reaching the table state from inside a
// custom layout / toolbar / pagination call `useEntityTable()` to get the
// full state shape. The implementation just unwraps the React context.

import { useEntityTableContext } from './entity-table-context';
import type { UseEntityTableReturn } from './entity-table-context';

export type { UseEntityTableReturn };

export function useEntityTable(): UseEntityTableReturn {
    return useEntityTableContext();
}
