// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The pieces every form of the sign-in pages is made of, written once: the form's column, a labelled
// field with its hint, the form's error, the primary button, and the divider between the upstreams and
// the password. The forms (`<Login>`, `<Register>`, `<RedeemCode>`, `<Recover>`) compose these and keep
// only their state and their refusals, so the five read as one design and a change to it is one edit.
//
// Layout, like `<AuthFrame>`: utility classes here, the controls from the injected primitives.

import * as React from 'react';
import { usePrimitives } from '@zarel-ai/react';
import type { ButtonProps, InputProps } from '@zarel-ai/react';

export interface AuthFormProps {
    readonly onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
    readonly children: React.ReactNode;
}

/** The form's column. Validation is the form's own (`noValidate`), so its words are the page's language. */
export function AuthForm({ onSubmit, children }: AuthFormProps): React.JSX.Element {
    return <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>{children}</form>;
}

export interface AuthFieldProps extends Omit<InputProps, 'id'> {
    readonly id: string;
    readonly label: string;
    /** A line under the field (a password's rule), tied to it by `aria-describedby`. */
    readonly hint?: string;
    /** Beside the label, at its end: a link the field invites, such as "Forgot your password?". */
    readonly aside?: React.ReactNode;
}

/** A label over its input, with an optional hint under it. */
export function AuthField({ id, label, hint, aside, ...input }: AuthFieldProps): React.JSX.Element {
    const { Input, Label } = usePrimitives();
    const hintId = hint === undefined ? undefined : `${id}-hint`;
    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={id}>{label}</Label>
                {aside}
            </div>
            <Input id={id} aria-describedby={hintId} {...input} />
            {hint !== undefined && <p id={hintId} className="text-xs text-muted-foreground">{hint}</p>}
        </div>
    );
}

/** The form's one error: announced, and in the destructive colour. */
export function AuthError({ children }: { readonly children: React.ReactNode }): React.JSX.Element {
    return <p role="alert" className="text-sm text-destructive">{children}</p>;
}

/** A button as wide as the form: the primary action, or an upstream's. */
export function AuthButton({ className, ...props }: ButtonProps): React.JSX.Element {
    const { Button } = usePrimitives();
    return <Button className={['w-full', className].filter(Boolean).join(' ')} {...props} />;
}

/** The rule between two ways in, with its word ("or") in the middle. */
export function AuthDivider({ label }: { readonly label: string }): React.JSX.Element {
    return (
        <div className="flex items-center gap-3 text-xs uppercase text-muted-foreground" role="separator" aria-label={label}>
            <span className="h-px flex-1 bg-border" />
            <span aria-hidden="true">{label}</span>
            <span className="h-px flex-1 bg-border" />
        </div>
    );
}

/** A link-looking button: the page's moves between its views, which are not navigations. */
export function AuthLink({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>): React.JSX.Element {
    return (
        <button
            type="button"
            className={['font-medium text-foreground underline-offset-4 hover:underline disabled:opacity-50', className].filter(Boolean).join(' ')}
            {...props}
        />
    );
}
