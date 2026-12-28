// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// spec-036 / ADR-0093: Primitives is the public extension point of @zarel-ai/react.
// Consumers supply visual primitives via <PrimitivesProvider>. All 18 fields below
// are required (FR-013, widened during implementation to cover the Dialog family);
// future additions land as optional fields under MINOR semver.
import type {
    ComponentType, ReactNode,
    ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes,
    LabelHTMLAttributes, HTMLAttributes,
} from 'react';

export type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
export type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';
export type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    // Optional fields include `null` to remain assignable to CVA-style
    // `VariantProps<...>` shapes that adopter design systems (shadcn, etc.)
    // produce. @zarel-ai/react never passes `null`; this is purely about
    // structural compatibility with adopter implementations.
    variant?: ButtonVariant | null;
    size?: ButtonSize | null;
    asChild?: boolean;
}

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export interface BadgeProps extends HTMLAttributes<HTMLDivElement> {
    variant?: BadgeVariant | null;
}

export interface CheckboxProps {
    id?: string;
    name?: string;
    checked?: boolean | 'indeterminate';
    defaultChecked?: boolean | 'indeterminate';
    disabled?: boolean;
    required?: boolean;
    onCheckedChange?: (checked: boolean | 'indeterminate') => void;
    className?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
}

export interface DatePickerProps {
    // `value` and `onChange` are required to match the most common adopter
    // shapes (shadcn ships a `Date | undefined` API). @zarel-ai/react's DateInput
    // wrapper always supplies both. On clear, the emitted value is `undefined`
    // (FR-E04 critical).
    value: Date | undefined;
    onChange: (value: Date | undefined) => void;
    disabled?: boolean;
    placeholder?: string;
    className?: string;
    id?: string;
    name?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
}

export type LabelProps = LabelHTMLAttributes<HTMLLabelElement>;

export interface SelectProps {
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    disabled?: boolean;
    name?: string;
    required?: boolean;
    children?: ReactNode;
}

export interface SelectTriggerProps extends HTMLAttributes<HTMLButtonElement> {
    id?: string;
    disabled?: boolean;
    children?: ReactNode;
}

export interface SelectValueProps {
    placeholder?: ReactNode;
    className?: string;
    // Adopter primitives (e.g., Radix SelectPrimitive.Value) accept additional
    // props; declare passthrough as unknown to remain structurally compatible
    // without obscuring the props @zarel-ai/react actually uses.
    [key: string]: unknown;
}

export interface SelectContentProps {
    className?: string;
    children?: ReactNode;
    position?: 'item-aligned' | 'popper';
}

export interface SelectItemProps {
    value: string;
    disabled?: boolean;
    className?: string;
    children?: ReactNode;
}

// Dialog family — required by <ActionConfirmDialog> and <TransitionConfirmDialog>.
// Modeled after Radix Dialog's compound-component API; any compatible implementation
// (shadcn, Radix, MUI Dialog wrapped, etc.) can supply these.

export interface DialogProps {
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    modal?: boolean;
    children?: ReactNode;
}

export interface DialogContentProps {
    children?: ReactNode;
    /** The close control's accessible name, in the reader's language (`common.close`): a primitive carries no words of its own. */
    closeLabel: string;
    className?: string;
    id?: string;
    // Adopter primitives (e.g., Radix DialogPrimitive.Content) accept additional
    // props with adopter-specific event types. Declare passthrough as unknown so
    // any compatible implementation is structurally assignable.
    [key: string]: unknown;
}

export type DialogHeaderProps = HTMLAttributes<HTMLDivElement>;
export type DialogFooterProps = HTMLAttributes<HTMLDivElement>;

export interface DialogTitleProps extends HTMLAttributes<HTMLHeadingElement> {
    children?: ReactNode;
}

export interface DialogDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
    children?: ReactNode;
}

export interface Primitives {
    Button: ComponentType<ButtonProps>;
    Input: ComponentType<InputProps>;
    Badge: ComponentType<BadgeProps>;
    Checkbox: ComponentType<CheckboxProps>;
    DatePicker: ComponentType<DatePickerProps>;
    Label: ComponentType<LabelProps>;
    Textarea: ComponentType<TextareaProps>;
    Select: ComponentType<SelectProps>;
    SelectTrigger: ComponentType<SelectTriggerProps>;
    SelectValue: ComponentType<SelectValueProps>;
    SelectContent: ComponentType<SelectContentProps>;
    SelectItem: ComponentType<SelectItemProps>;
    Dialog: ComponentType<DialogProps>;
    DialogContent: ComponentType<DialogContentProps>;
    DialogHeader: ComponentType<DialogHeaderProps>;
    DialogFooter: ComponentType<DialogFooterProps>;
    DialogTitle: ComponentType<DialogTitleProps>;
    DialogDescription: ComponentType<DialogDescriptionProps>;
}
