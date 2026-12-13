// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// @zarel-ai/ui-kit — the generic UI kit: components styled only through the CSS-variable
// contract (`--background`, `--primary`, … and `--font-sans`/`--font-mono`/`--font-serif`), the
// `primitives` object `@zarel-ai/react`'s <PrimitivesProvider> takes, colour math, and a Tailwind
// preset (`@zarel-ai/ui-kit/tailwind-preset`). It carries no brand: a theme supplies the values.

// Utility
export { cn } from './lib/utils';

// Components
export { Button, buttonVariants, type ButtonProps } from './components/button';
export { Input, type InputProps } from './components/input';
export { Badge, badgeVariants, type BadgeProps } from './components/badge';
export { Label } from './components/label';
export {
    Dialog, DialogPortal, DialogOverlay, DialogClose, DialogTrigger,
    DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription,
} from './components/dialog';
export {
    DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
    DropdownMenuCheckboxItem, DropdownMenuRadioItem, DropdownMenuLabel,
    DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuGroup,
    DropdownMenuPortal, DropdownMenuSub, DropdownMenuSubContent,
    DropdownMenuSubTrigger, DropdownMenuRadioGroup,
} from './components/dropdown-menu';
export { ThemeProvider, ThemeSwitcher, useTheme } from './components/theme-switcher';
export {
    SidePanel, SidePanelSection, SidePanelItem,
    type SidePanelProps, type SidePanelLabels, type SidePanelSectionProps,
    type SidePanelItemProps, type SidePanelRow,
} from './components/side-panel';
export {
    ThemeMenu, LanguageMenu,
    type ThemeChoice, type ThemeMenuLabels, type ThemeMenuProps, type LanguageOption, type LanguageMenuProps,
} from './components/preference-menus';
export {
    Select, SelectGroup, SelectValue, SelectTrigger, SelectContent,
    SelectLabel, SelectItem, SelectSeparator, SelectScrollUpButton, SelectScrollDownButton,
} from './components/select';
export { Textarea, type TextareaProps } from './components/textarea';
export { Checkbox, type CheckboxProps } from './components/checkbox';
export { DatePicker, type DatePickerProps } from './components/date-picker';

// The @zarel-ai/react Primitives contract, implemented by the components above.
export { primitives } from './primitives';

// Colour math over hex and HSL triplets: for deriving a theme, or layering an accent over one.
export { hexToHsl, hexToHslTriplet, tint, relativeLuminance, contrastRatio, type Hsl } from './tokens/hsl';
export { applyAccent, buildBrandingCss, isValidHex, BRANDING_STYLE_ID } from './tokens/tenant-accent';
