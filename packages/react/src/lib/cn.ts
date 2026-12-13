// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// spec-036 / FR-006: @zarel-ai/react ships its own cn utility (Tailwind concession).
// The design system also keeps its own cn for internal use; the two copies are
// independent and converge on the canonical clsx+tailwind-merge pattern.
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
    return twMerge(clsx(inputs));
}
