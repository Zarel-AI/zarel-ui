# @zarel-ai/ui-kit

The generic UI kit for applications built on Zarel. It carries no brand: every component styles
itself through a CSS-variable contract, and a theme supplies the values.

## What it provides

- **Components** built on Radix UI and class-variance-authority: `Button`, `Input`, `Label`,
  `Badge`, `Textarea`, `Checkbox`, `DatePicker`, `Select`, `Dialog` (its `DialogContent` takes `closeLabel`, the close control's accessible name in the reader's language, since the kit carries no words), `DropdownMenu`, `SidePanel`,
  `ThemeMenu`, `LanguageMenu`, `TopBar` (the bar across the top of an application: mark, health, the
  decisions that wait (a bell whose badge writes `99+` above 99 and whose accessible name keeps the exact count), theme and language, and a slot for the session), `ThemeProvider` and `ThemeSwitcher`.
- **`primitives`**: the object `@zarel-ai/react`'s `<PrimitivesProvider>` takes, so its
  components (and `@zarel-ai/web-auth`'s) render with this kit:

  ```tsx
  import { PrimitivesProvider } from '@zarel-ai/react';
  import { primitives } from '@zarel-ai/ui-kit';

  <PrimitivesProvider value={primitives}>{children}</PrimitivesProvider>
  ```

- **A Tailwind preset**, `@zarel-ai/ui-kit/tailwind-preset`, that maps the utility classes to the
  contract. It is a Tailwind 4 JavaScript config, which your entry loads with `@config` (below).
  It also adds two base rules to the whole surface, not only the kit's components: a pointer
  cursor on every enabled button (and `role="button"` not marked `aria-disabled`), and
  `--muted-foreground` for every input and textarea placeholder.
  Tailwind has to see the kit's classes, so add its files to `content`:

  ```ts
  import { zarelPreset } from '@zarel-ai/ui-kit/tailwind-preset';

  export default {
      presets: [zarelPreset],
      content: ['./src/**/*.{ts,tsx}', './node_modules/@zarel-ai/ui-kit/dist/**/*.js'],
  };
  ```

- **Colour math**, `@zarel-ai/ui-kit/color` (also on the main entry): `hexToHsl`,
  `hexToHslTriplet`, `tint`, `relativeLuminance`, `contrastRatio`. It has no React dependency, for
  deriving a theme or layering an accent over one.

## A neutral theme

`@zarel-ai/ui-kit/themes/neutral.css` gives every variable of the contract a brandless value —
greys, and a red for destructive actions — for light (`:root`) and dark (`.dark`). It meets WCAG
AA for text on every surface. Import it before your Tailwind entry, then redeclare any variable
to layer a brand or an accent over it:

```ts
import '@zarel-ai/ui-kit/themes/neutral.css';
import './styles/globals.css'; // your Tailwind entry, below
```

It declares no face, so text uses the system stack.

Your Tailwind entry also needs the base layer the components assume: without it Tailwind's
preflight draws every `border` in `currentColor`, and the page keeps the browser's white
background in dark mode.

```css
@import 'tailwindcss';

@config '../../tailwind.config.ts';

@layer base {
    * {
        @apply border-border;
    }
    body {
        @apply bg-background text-foreground;
    }
}
```

## The contract a theme fills

Colours are HSL triplets without the `hsl()` wrapper (`--primary: 180 100% 36%;`), declared under
`:root` for light and `.dark` for dark:

`--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`,
`--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`,
`--muted-foreground`, `--accent`, `--accent-foreground`, `--destructive`,
`--destructive-foreground`, `--border`, `--input`, `--ring`, and `--radius`.

Faces are `--font-sans`, `--font-mono` and `--font-serif`. Each is optional: a surface that
declares none gets the system stack for that role.

## License

MIT
