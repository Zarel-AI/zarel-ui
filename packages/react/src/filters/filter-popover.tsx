// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Internal popover-style picker for the chip toolbar. NOT exported.
//
// Implementation note: M3 ships without a new peer dep (FR-K05 / SC-017),
// so this popover is a plain anchored <div> (not Radix Popover). Outside-
// click closes via a click handler on `document` mounted in useEffect.
// Focus management is best-effort (autofocus on the field picker on open).

import { useEffect, useMemo, useRef, useState } from 'react';
import type { FieldToolDefinition, FilterOp } from '@zarel-ai/sdk';
import { usePrimitives } from '../provider/index.js';
import { useI18n } from '../i18n/use-i18n.js';
import { stringFromInput } from '../validation/coercers.js';
import {
    defaultOperatorForFieldType,
    isDegradedType,
    operatorLabel,
    operatorTakesValue,
    operatorsForFieldType,
    operatorsForSealedFieldType,
} from './operator-menu.js';

export interface PendingFilter {
    field: string;
    op: FilterOp;
    value: unknown;
}

export interface FilterPopoverProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    fields: ReadonlyArray<FieldToolDefinition>;
    initial?: PendingFilter | null;
    onSubmit: (filter: PendingFilter) => void;
    onCancel?: () => void;
    anchorRef?: React.RefObject<HTMLElement>;
}

function pickInitialField(fields: ReadonlyArray<FieldToolDefinition>): FieldToolDefinition | null {
    return fields[0] ?? null;
}

function emptyValueForOp(op: FilterOp, fieldType: string): unknown {
    if (!operatorTakesValue(op)) return undefined;
    if (op === 'between') return ['', ''];
    if (op === 'in' || op === 'not_in') return [];
    if (fieldType === 'number') return '';
    if (fieldType === 'boolean') return true;
    return '';
}

export function FilterPopover(props: FilterPopoverProps): React.JSX.Element | null {
    const { Button, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } = usePrimitives();
    const { t } = useI18n();
    const ref = useRef<HTMLDivElement | null>(null);
    const [field, setField] = useState<string>(props.initial?.field ?? pickInitialField(props.fields)?.name ?? '');
    const [op, setOp] = useState<FilterOp>(
        props.initial?.op ?? defaultOperatorForFieldType(props.fields.find((f) => f.name === (props.initial?.field ?? pickInitialField(props.fields)?.name))?.type ?? 'string'),
    );
    const [value, setValue] = useState<unknown>(props.initial?.value ?? '');

    const fieldDef = useMemo(
        () => props.fields.find((f) => f.name === field),
        [props.fields, field],
    );
    const operators = useMemo(
        () => (fieldDef?.personal === true ? operatorsForSealedFieldType(fieldDef.type) : operatorsForFieldType(fieldDef?.type ?? 'string')),
        [fieldDef],
    );

    // Destructured OUT of `props` before the effect, which is what the effect's dependency list has
    // always meant: it reads two props, not the props object. Reading them off `props` inside made
    // `props` the dependency, and `props` changes when ANY prop changes — so the honest reading of
    // the old code is an outside-click listener re-registered on every re-render of the parent.
    const { open: isOpen, onOpenChange } = props;
    useEffect(() => {
        if (!isOpen) return;
        function onDocClick(e: MouseEvent): void {
            const target = e.target as Node | null;
            if (!target) return;
            // The field/operator pickers are <Select>s whose options render in a
            // PORTAL outside this popover's DOM subtree. A click on an option is
            // therefore not `contains`ed by the popover and would be mistaken for
            // an outside-click, closing the popover before a value can be chosen.
            // Ignore clicks inside an open listbox / popper (ARIA-standard roles,
            // plus the Radix popper wrapper) — primitive-agnostic.
            const el = target instanceof Element ? target : target.parentElement;
            if (el?.closest('[role="listbox"],[role="option"],[data-radix-popper-content-wrapper]')) {
                return;
            }
            if (ref.current && !ref.current.contains(target)) {
                onOpenChange(false);
            }
        }
        document.addEventListener('mousedown', onDocClick);
        return (): void => document.removeEventListener('mousedown', onDocClick);
    }, [isOpen, onOpenChange]);

    if (!isOpen) return null;

    const submit = (): void => {
        if (!field || !fieldDef) return;
        if (operatorTakesValue(op) && (value === '' || value === undefined)) return;
        props.onSubmit({ field, op, value: operatorTakesValue(op) ? value : undefined });
    };

    const handleFieldChange = (next: string): void => {
        setField(next);
        const def = props.fields.find((f) => f.name === next);
        const nextOp = defaultOperatorForFieldType(def?.type ?? 'string');
        setOp(nextOp);
        setValue(emptyValueForOp(nextOp, def?.type ?? 'string'));
    };

    const handleOpChange = (next: FilterOp): void => {
        setOp(next);
        setValue(emptyValueForOp(next, fieldDef?.type ?? 'string'));
    };

    return (
        <div
            ref={ref}
            role="dialog"
            aria-label={t('common.addFilter')}
            className="absolute z-50 mt-1 p-3 bg-background border border-border rounded-md shadow-lg w-80 flex flex-col gap-2"
        >
            <div className="flex flex-col gap-1">
                <Label htmlFor="filter-field-select">{t('common.filterField')}</Label>
                <Select value={field} onValueChange={handleFieldChange}>
                    <SelectTrigger id="filter-field-select" data-testid="filter-field-select">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {props.fields.map((f) => (
                            <SelectItem key={f.name} value={f.name}>{f.label ?? f.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {fieldDef && isDegradedType(fieldDef.type) && process.env?.NODE_ENV !== 'production' && (
                    <span className="text-xs text-muted-foreground" data-testid="filter-degraded-badge">
                        {t('common.degradedFilterHint')}
                    </span>
                )}
            </div>

            <div className="flex flex-col gap-1">
                <Label htmlFor="filter-op-select">{t('common.filterOperator')}</Label>
                <Select value={op} onValueChange={(v) => handleOpChange(v as FilterOp)}>
                    <SelectTrigger id="filter-op-select" data-testid="filter-op-select">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {operators.map((o) => (
                            <SelectItem key={o} value={o}>{operatorLabel(o)}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {operatorTakesValue(op) && (
                <div className="flex flex-col gap-1">
                    <Label htmlFor="filter-value-input">{t('common.filterValue')}</Label>
                    <ValueInput
                        op={op}
                        fieldType={fieldDef?.type ?? 'string'}
                        options={fieldDef?.options}
                        value={value}
                        onChange={setValue}
                    />
                </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { props.onCancel?.(); onOpenChange(false); }}
                >
                    {t('common.cancel')}
                </Button>
                <Button
                    size="sm"
                    onClick={submit}
                    disabled={operatorTakesValue(op) && (value === '' || value === undefined)}
                    data-testid="filter-submit"
                >
                    {t('common.apply')}
                </Button>
            </div>
        </div>
    );
}

interface ValueInputProps {
    op: FilterOp;
    fieldType: string;
    options?: string[];
    value: unknown;
    onChange: (next: unknown) => void;
}

function ValueInput({ op, fieldType, options, value, onChange }: ValueInputProps): React.JSX.Element {
    const { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } = usePrimitives();
    const { t } = useI18n();
    if (op === 'between') {
        const [from, to] = Array.isArray(value) ? (value as [unknown, unknown]) : ['', ''];
        const inputType = fieldType === 'number' ? 'number' : fieldType === 'date' ? 'date' : 'text';
        return (
            <div className="flex gap-2">
                <Input
                    type={inputType}
                    value={stringFromInput(from)}
                    onChange={(e) => onChange([e.target.value, to])}
                    placeholder={t('common.fromPlaceholder')}
                    data-testid="filter-value-from"
                />
                <Input
                    type={inputType}
                    value={stringFromInput(to)}
                    onChange={(e) => onChange([from, e.target.value])}
                    placeholder="To"
                    data-testid="filter-value-to"
                />
            </div>
        );
    }
    if ((op === 'in' || op === 'not_in') && fieldType === 'enum' && options) {
        const arr = Array.isArray(value) ? (value as string[]) : [];
        return (
            <div className="flex flex-col gap-1" data-testid="filter-value-multi">
                {options.map((opt) => (
                    <label key={opt} className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={arr.includes(opt)}
                            onChange={(e) => {
                                if (e.target.checked) onChange([...arr, opt]);
                                else onChange(arr.filter((x) => x !== opt));
                            }}
                        />
                        {opt}
                    </label>
                ))}
            </div>
        );
    }
    if (fieldType === 'enum' && options) {
        return (
            <Select value={stringFromInput(value)} onValueChange={onChange}>
                <SelectTrigger data-testid="filter-value-input">
                    <SelectValue placeholder={t('common.selectPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                    {options.map((opt) => (
                        <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
        );
    }
    if (fieldType === 'boolean') {
        return (
            <Select value={value === null || value === undefined ? 'true' : stringFromInput(value)} onValueChange={(v) => onChange(v === 'true')}>
                <SelectTrigger data-testid="filter-value-input">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="true">true</SelectItem>
                    <SelectItem value="false">false</SelectItem>
                </SelectContent>
            </Select>
        );
    }
    const inputType = fieldType === 'number' ? 'number' : fieldType === 'date' ? 'date' : 'text';
    return (
        <Input
            type={inputType}
            value={stringFromInput(value)}
            onChange={(e) => onChange(e.target.value)}
            data-testid="filter-value-input"
        />
    );
}
