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
    readonly children: React.ReactNode;
}

export function AuthFrame({ name, logoUrl, heading, children }: AuthFrameProps): React.JSX.Element {
    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
            <div className="w-full max-w-sm space-y-6">
                {logoUrl
                    ? <img src={logoUrl} alt={name} className="mx-auto h-10 w-auto max-w-[16rem] object-contain" />
                    : <h1 className="text-center text-2xl font-semibold">{name}</h1>}
                <div className="space-y-4 rounded-lg border border-input bg-background p-6 shadow-xs">
                    <h2 className="text-lg font-medium">{heading}</h2>
                    {children}
                </div>
            </div>
        </div>
    );
}
