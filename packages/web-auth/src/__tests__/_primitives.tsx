// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The three primitives the sign-in forms use, as plain elements — the rest are unused here, so a
// partial stub cast through `unknown` keeps the suites focused (cast-lint excludes test files).

import * as React from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { PrimitivesProvider, type Primitives } from '@zarel-ai/react';

const primitives = {
    Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
    Button: ({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...rest}>{children}</button>,
    Label: ({ children, ...rest }: React.LabelHTMLAttributes<HTMLLabelElement>) => <label {...rest}>{children}</label>,
} as unknown as Primitives;

export function renderForm(ui: React.ReactElement): RenderResult {
    return render(<PrimitivesProvider value={primitives}>{ui}</PrimitivesProvider>);
}
