// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <AuthFrame> — the one frame a tenant surface's sign-in, registration and redeem forms sit in
// (ADR-0147 D4): the surface's mark, then a card with a heading over the form. The Desk and the
// Dashboard both render their signed-out entry through it, so the two read as the same door.
//
// The mark is the tenant's logo when the surface has one, else its name as a heading. Unlike the
// form primitives, the frame is layout, so it carries its own utility classes; a host's Tailwind
// `content` has to scan this package.

import * as React from 'react';

export interface AuthFrameProps {
    /** The surface's mark: the tenant's display name, or the product's when it has none. */
    readonly name: string;
    /** The tenant's logo, already screened by the host; absent, the name is the mark. */
    readonly logoUrl?: string | null;
    readonly heading: string;
    /** Under the card: the moves between the page's views ("No account? Create one") and the way back. */
    readonly footer?: React.ReactNode;
    readonly children: React.ReactNode;
}

export function AuthFrame({ name, logoUrl, heading, footer, children }: AuthFrameProps): React.JSX.Element {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-12 text-foreground">
            <div className="flex w-full max-w-[400px] flex-col gap-6">
                {logoUrl
                    ? <img src={logoUrl} alt={name} className="mx-auto h-9 w-auto max-w-[16rem] object-contain" />
                    : <h1 className="text-center text-xl font-semibold tracking-tight">{name}</h1>}
                <div className="flex flex-col gap-6 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
                    <h2 className="text-2xl font-semibold tracking-tight">{heading}</h2>
                    {children}
                </div>
                {footer !== undefined && <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">{footer}</div>}
            </div>
        </div>
    );
}
