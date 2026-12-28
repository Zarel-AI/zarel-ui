// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Minimal `Primitives` stub for tests inside @zarel-ai/react. Renders raw DOM
// elements so tests can assert behavior without depending on any design system.
// This file MUST NOT import from @zarel-ai/* (spec-036 FR-001).
import * as React from 'react';
import type {
    Primitives,
    ButtonProps, InputProps, BadgeProps, CheckboxProps, DatePickerProps,
    LabelProps, TextareaProps, SelectProps, SelectTriggerProps, SelectValueProps,
    SelectContentProps, SelectItemProps,
    DialogProps, DialogContentProps, DialogHeaderProps, DialogFooterProps,
    DialogTitleProps, DialogDescriptionProps,
} from '../provider/index.js';

const Button: React.FC<ButtonProps> = ({ children, ...rest }) => <button {...rest}>{children}</button>;
const Input: React.FC<InputProps> = (props) => <input {...props} />;
const Badge: React.FC<BadgeProps> = ({ children, ...rest }) => <div {...rest}>{children}</div>;
const Checkbox: React.FC<CheckboxProps> = ({ checked, defaultChecked, onCheckedChange, ...rest }) => (
    <input
        type="checkbox"
        role="checkbox"
        aria-checked={checked === 'indeterminate' ? 'mixed' : (checked === true ? 'true' : 'false')}
        checked={checked === true}
        // A native checkbox has no third state: `indeterminate` is the unchecked default.
        defaultChecked={defaultChecked === undefined ? undefined : defaultChecked === true}
        onChange={(e) => onCheckedChange?.(e.target.checked)}
        {...rest}
    />
);
const DatePicker: React.FC<DatePickerProps> = ({ value, onChange, ...rest }) => {
    const v = value instanceof Date ? value.toISOString().slice(0, 10) : '';
    return (
        <input
            type="date"
            value={v}
            onChange={(e) => onChange(e.target.value ? new Date(e.target.value) : undefined)}
            disabled={rest.disabled}
            id={rest.id}
            name={rest.name}
            className={rest.className}
            placeholder={rest.placeholder}
        />
    );
};
const Label: React.FC<LabelProps> = ({ children, ...rest }) => <label {...rest}>{children}</label>;
const Textarea: React.FC<TextareaProps> = (props) => <textarea {...props} />;

// Select family: emulate Radix's compound API closely enough for the
// existing tests that assert role=combobox + role=option semantics.
const SelectContext = React.createContext<{
    value: string | undefined;
    onValueChange?: (next: string) => void;
    open: boolean;
    setOpen: (next: boolean) => void;
    disabled?: boolean;
        } | null>(null);

const Select: React.FC<SelectProps> = ({ value, defaultValue, onValueChange, children, disabled }) => {
    const [internal, setInternal] = React.useState(defaultValue);
    const current = value !== undefined ? value : internal;
    const handleChange = (next: string): void => {
        if (value === undefined) setInternal(next);
        onValueChange?.(next);
    };
    const [open, setOpen] = React.useState(false);
    return (
        <SelectContext.Provider value={{ value: current, onValueChange: handleChange, open, setOpen, disabled }}>
            <div data-disabled={disabled ? 'true' : undefined}>{children}</div>
        </SelectContext.Provider>
    );
};
const SelectTrigger: React.FC<SelectTriggerProps> = ({ children, disabled, ...rest }) => {
    const ctx = React.useContext(SelectContext);
    const isDisabled = disabled || ctx?.disabled || false;
    return (
        <button
            type="button"
            role="combobox"
            aria-expanded={ctx?.open ?? false}
            disabled={isDisabled}
            onClick={() => { if (!isDisabled) ctx?.setOpen(!ctx.open); }}
            {...rest}
        >
            {children}
        </button>
    );
};
const SelectValue: React.FC<SelectValueProps> = ({ placeholder }) => {
    const ctx = React.useContext(SelectContext);
    return <span>{ctx?.value ?? placeholder ?? ''}</span>;
};
const SelectContent: React.FC<SelectContentProps> = ({ children }) => {
    const ctx = React.useContext(SelectContext);
    if (!ctx?.open) return null;
    return <div role="listbox">{children}</div>;
};
const SelectItem: React.FC<SelectItemProps> = ({ value, children, disabled }) => {
    const ctx = React.useContext(SelectContext);
    return (
        <div
            role="option"
            aria-selected={ctx?.value === value}
            aria-disabled={disabled || undefined}
            onClick={() => {
                if (disabled) return;
                ctx?.onValueChange?.(value);
                ctx?.setOpen(false);
            }}
        >
            {children}
        </div>
    );
};

const Dialog: React.FC<DialogProps> = ({ open, defaultOpen, children }) => {
    const isOpen = open ?? defaultOpen ?? false;
    return isOpen ? <div role="dialog">{children}</div> : null;
};
const DialogContent: React.FC<DialogContentProps> = ({ children, closeLabel, ...rest }) => <div {...rest}>{children}<span className="sr-only">{closeLabel}</span></div>;
const DialogHeader: React.FC<DialogHeaderProps> = ({ children, ...rest }) => <div {...rest}>{children}</div>;
const DialogFooter: React.FC<DialogFooterProps> = ({ children, ...rest }) => <div {...rest}>{children}</div>;
const DialogTitle: React.FC<DialogTitleProps> = ({ children, ...rest }) => <h2 {...rest}>{children}</h2>;
const DialogDescription: React.FC<DialogDescriptionProps> = ({ children, ...rest }) => <p {...rest}>{children}</p>;

export const testPrimitives: Primitives = {
    Button, Input, Badge, Checkbox, DatePicker, Label, Textarea,
    Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
    Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription,
};
