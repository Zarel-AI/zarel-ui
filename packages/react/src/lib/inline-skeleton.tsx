// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Internal skeleton placeholder used by <EntityForm> and <EntityRecordDetail>
// while the SDK auto-fetch is in flight. NOT exported from index.ts.
// Spec 013 FR-L11 — kept internal until a second consumer demands it.

export interface InlineSkeletonProps {
    count?: number;
    className?: string;
}

export function InlineSkeleton({ count = 1, className }: InlineSkeletonProps): React.JSX.Element {
    const rows = Math.max(1, count);
    return (
        <div aria-busy="true" className={className}>
            {Array.from({ length: rows }, (_, i) => (
                <div
                    key={i}
                    className="animate-pulse bg-muted rounded h-9 my-2"
                />
            ))}
        </div>
    );
}
