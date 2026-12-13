// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Internal alert wrapper used by <EntityForm>, <EntityRecordDetail>, and
// <EntityFormProvider> for error / misconfiguration messages. role='alert'
// makes screen readers announce on state change. NOT exported from index.ts.
// Spec 013 FR-L11.

export interface InlineAlertProps {
    children: React.ReactNode;
    className?: string;
}

export function InlineAlert({ children, className }: InlineAlertProps): React.JSX.Element {
    const base = 'bg-destructive/10 text-destructive border border-destructive/30 rounded p-3 text-sm';
    return (
        <div role="alert" className={className ? `${base} ${className}` : base}>
            {children}
        </div>
    );
}
