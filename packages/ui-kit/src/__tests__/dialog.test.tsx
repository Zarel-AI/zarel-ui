// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The dialog's close control is named in the caller's words: the kit carries none of its own, so none is English only.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/dialog.js';

describe('DialogContent', () => {
    it('names its close control by the label it is given, and in no language of its own', () => {
        render(
            <Dialog open>
                <DialogContent closeLabel="Cerrar">
                    <DialogTitle>Título</DialogTitle>
                    <DialogDescription>Descripción</DialogDescription>
                </DialogContent>
            </Dialog>,
        );
        expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
        expect(screen.queryByText('Close')).toBeNull();
    });
});
