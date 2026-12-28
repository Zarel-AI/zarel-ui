// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The visual primitives @zarel-ai/react and @zarel-ai/web-auth render over, for
// <PrimitivesProvider value={primitives}>. <Login>/<Register>/<Conversation> draw with these.

import type { Primitives } from '@zarel-ai/react';
import { Button } from './components/button.js';
import { Input } from './components/input.js';
import { Badge } from './components/badge.js';
import { Checkbox } from './components/checkbox.js';
import { DatePicker } from './components/date-picker.js';
import { Label } from './components/label.js';
import { Textarea } from './components/textarea.js';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from './components/select.js';
import {
    Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription,
} from './components/dialog.js';

export const primitives: Primitives = {
    Button, Input, Badge, Checkbox, DatePicker, Label, Textarea,
    Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
    Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription,
};
