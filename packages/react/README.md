# @zarel-ai/react

Entity-driven React components for applications built on the Zarel. Pair with `@zarel-ai/sdk` for data; supply your own visual primitives via `<PrimitivesProvider>`.

This package ships zero design opinions: every visual building block (buttons, inputs, dialogs, etc.) is injected by the consumer. Use it with shadcn, Material UI, Mantine, an in-house design system — any React component library that can satisfy the `Primitives` contract below.

## Install

```bash
npm install @zarel-ai/react @zarel-ai/sdk \
            @tanstack/react-query zod react-hook-form @hookform/resolvers \
            react react-dom
```

`@zarel-ai/react` declares `@zarel-ai/sdk`, React, react-query, zod, react-hook-form, and `@hookform/resolvers` as **peer dependencies**. Install whatever versions match your stack (see `peerDependencies` in `package.json` for the supported ranges).

## The Primitives contract

`@zarel-ai/react` consumes 18 visual primitives through context — Button, Input, Badge, Checkbox, DatePicker, Label, Textarea, the Select family (5 symbols), and the Dialog family (6 symbols). Implement them with any library you like; they only need to satisfy the `Primitives` interface.

```ts
import type { Primitives } from '@zarel-ai/react';
```

For the full prop shapes see [`src/provider/primitives.ts`](src/provider/primitives.ts) (also re-exported as types from the package root: `ButtonProps`, `InputProps`, `BadgeProps`, `CheckboxProps`, `DatePickerProps`, `LabelProps`, `TextareaProps`, `SelectProps`+4, `DialogProps`+5).

## Quickstart — wire `<PrimitivesProvider>` with shadcn

Once you have shadcn installed (`npx shadcn@latest init` + add the components below), construct a `Primitives` object and mount the provider near the root of your app.

```tsx
// src/lib/zarel-primitives.tsx
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import {
    Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import type { Primitives, DatePickerProps } from '@zarel-ai/react';

// shadcn does NOT ship a DatePicker — it ships a recipe combining Popover + Calendar.
// Below is a minimal native-input shim that satisfies the contract; replace with
// your own implementation when you wire shadcn's calendar.
function DatePicker({ value, onChange, disabled, id, name, className }: DatePickerProps) {
    const formatted = value ? value.toISOString().slice(0, 10) : '';
    return (
        <input
            type="date"
            id={id}
            name={name}
            className={className}
            disabled={disabled}
            value={formatted}
            onChange={(e) => onChange(e.target.value ? new Date(e.target.value) : undefined)}
        />
    );
}

export const primitives: Primitives = {
    Button, Input, Badge, Checkbox, DatePicker, Label, Textarea,
    Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
    Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription,
};
```

Mount the provider at the root of the React tree that renders any `@zarel-ai/react` component:

```tsx
// src/main.tsx (or your app shell)
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PrimitivesProvider, SchedulerProvider } from '@zarel-ai/react';
import { primitives } from './lib/zarel-primitives';

const queryClient = new QueryClient();

export function Root({ children }: { children: React.ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            <PrimitivesProvider value={primitives}>
                {/* The time components read: the browser's own timers when given none. */}
                <SchedulerProvider>
                    {children}
                </SchedulerProvider>
            </PrimitivesProvider>
        </QueryClientProvider>
    );
}
```

A component that waits — the reference picker's debounce, the conversation's dry-run polling — reads its time from `<SchedulerProvider>`, never the global timers. In a test, hand it `createManualScheduler()` and move time with `advance(ms)`: nothing runs until you do, so no test waits on the wall clock.

Now you can render entity-driven components anywhere inside that tree:

```tsx
import { EntityProvider, EntityTable } from '@zarel-ai/react';

export function CustomersPage({ catalog }: { catalog: import('@zarel-ai/sdk').UserToolCatalog }) {
    return (
        <EntityProvider entity="customer" catalog={catalog}>
            <EntityTable entity="customer" />
        </EntityProvider>
    );
}
```

## Mutation override (server-backed adopters)

By default, `<EntityForm>` calls `@zarel-ai/sdk` directly from the browser to mutate records. That works when your auth model is "browser → tenant API with a tenant JWT" (e.g., a thin SPA against a Zarel tenant). It does not work when your adopter has a server-side boundary in front of the tenant — for example, a Next.js app that holds an Auth.js session and mints downstream credentials inside route handlers, or any backend that wraps the tenant call with business logic, audit, or rate limits.

For those cases, `<EntityForm>` (and `<EntityFormProvider>`) accept an optional `submitFn` prop. When supplied, the form runs schema validation as usual, then invokes `submitFn` instead of the SDK hooks. The package performs **no automatic cache invalidation** when `submitFn` is supplied — the adopter owns whatever caching strategy they use.

```tsx
import { EntityForm } from '@zarel-ai/react';
import type { SubmitFn } from '@zarel-ai/react';

const postToApiApps: SubmitFn = async ({ payload }) => {
    const r = await fetch('/api/apps', {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json' },
    });
    if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw Object.assign(new Error(body.error ?? r.statusText), { field: body.field });
    }
    return r.json();
};

export function CreateAppForm() {
    return (
        <EntityForm
            entity="apps"
            mode="create"
            submitFn={postToApiApps}
            onSuccess={(record) => { /* e.g., reveal the one-time API key */ }}
        />
    );
}
```

The `submitFn` receives a single context argument `{ entity, mode, recordId?, payload }` and must resolve with a `RecordResponse`-shaped object on success or reject on failure. Rejections flow through the same server-error mapping the SDK path uses: errors carrying a `field` attach to the offending input (`form.setError`), otherwise a form-level alert renders.

## Styling — the Tailwind concession

`@zarel-ai/react` ships its own `cn` utility (`clsx` + `tailwind-merge`) and assumes adopters compose CSS classes that way. This is the only opinion the package holds about styling. If your stack is not Tailwind-based, your primitive implementations can ignore `className` props; your design system's components stay free to use whatever styling system they prefer.

Future versions may expose `cn` as injectable; for now it stays internal to keep the adoption path simple.

### The stylesheet — import it once

The graphs (`WorkflowGraph`, `StateMachineViewer`, `FlowGraph`) are drawn with xyflow, whose rules ship in the package's stylesheet. The JavaScript never loads it (so a server render pays nothing); the host imports it once:

```ts
import '@zarel-ai/react/styles.css';
```

Import it before or after Tailwind, either order renders the same: the sheet names Tailwind's layer order (`theme, base, components, utilities`) itself and files xyflow's rules in `components`, so Tailwind's reset never outranks the nodes and the host's utilities still outrank them. A bundler that tree-shakes side-effect imports must keep it (`sideEffects` of your own config).

## Missing-provider behavior

If you render an `@zarel-ai/react` component (or call `usePrimitives()` directly) without an ancestor `<PrimitivesProvider>` — or a component that waits (or call `useScheduler()`) without an ancestor `<SchedulerProvider>` — the package throws a synchronous error whose message is a catalog key — `common.primitivesProviderMissing` or `common.schedulerProviderMissing` — and the package's default messages (`defaultMessages`) hold the corrective action for each. Behavior is identical in development and production builds — there is no silent fallback or warning-only path.

## Constraint validation — `0.7.0` is a behaviour break

`compileFieldValidator` / `compileFormSchema` / `<EntityForm>` used to evaluate six constraint keys
themselves — `min_length`, `max_length`, `pattern`, `format`, `minimum`, `maximum` — and silently
ignore every other rule the platform enforces, so a `pattern` nested inside `any_of` read as
validated and was not.

They now ask an injected predicate, because this package may import no `@zarel-ai/*` package.
**Mount `<FieldConstraintProvider>` or the rules go unevaluated:**

```tsx
import { FieldConstraintProvider } from '@zarel-ai/react';
import { fieldConstraintChecker } from '@zarel-ai/contract-model/field-types';

<FieldConstraintProvider value={fieldConstraintChecker}>{/* … */}</FieldConstraintProvider>
```

The signature change is additive — the one-argument call still compiles — but the RUNTIME behaviour
of that identical call is inverted, which is why this is a break rather than an addition. Without a
provider nothing is silently accepted: every declared rule is reported as deferred and each affected
field renders "Checked when you save: …" where a human reads its rules. That is the fail-loud
default, and it is what an un-upgraded adopter sees instead of a field that merely stopped being
checked.

Supplying your own checker instead of the registry's is supported — it is a two-member interface
(`deferred(field)` for the declaration-only disclosure, `check(field, value)` for the verdict).
`deferred` takes no value on purpose: the disclosure has to be legible before the user has typed.

## Evolution policy

The initial `Primitives` interface declares every field as **required**. Future additions land as **optional** fields under a **MINOR** semver bump; the component that needs the new primitive performs a runtime existence check and throws a directive error (naming both the missing primitive and the requiring component) only when actually rendered. This means upgrading `@zarel-ai/react` to a MINOR release never breaks adopters that haven't yet supplied the new primitive — they only see the error if and when they render the new feature.

Promoting an optional primitive to required is reserved for **MAJOR** releases and always comes with a changelog migration note.

## License

ISC
