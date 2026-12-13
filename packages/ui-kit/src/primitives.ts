// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The visual primitives @zarel-ai/react and @zarel-ai/web-auth render over, for
// <PrimitivesProvider value={primitives}>. <Login>/<Register>/<Conversation> draw with these.

import type { Primitives } from '@zarel-ai/react';
import { Button } from './components/button';
import { Input } from './components/input';
import { Badge } from './components/badge';
import { Checkbox } from './components/checkbox';
import { DatePicker } from './components/date-picker';
import { Label } from './components/label';
import { Textarea } from './components/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from './components/select';
import {
    Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription,
} from './components/dialog';

export const primitives: Primitives = {
    Button, Input, Badge, Checkbox, DatePicker, Label, Textarea,
    Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
    Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription,
};
