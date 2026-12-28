// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The left panel the dashboard and the Desk share. It owns no state: what it renders is what the
 * caller passed, and every interaction leaves through a callback. These clauses hold the three
 * things a second consumer would otherwise re-decide — what collapsing HIDES, what folding a
 * section hides, and which element a row becomes.
 */

import * as React from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Check } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { SidePanel, SidePanelItem, SidePanelSection } from '../components/side-panel.js';

const LABELS = { expand: 'Expandir', collapse: 'Contraer' };

describe('SidePanel', () => {
    it('names the ACTION the toggle performs, in both states, and calls back with the next one', async () => {
        const user = userEvent.setup();
        const onCollapsedChange = vi.fn();
        const { rerender } = render(
            <SidePanel collapsed={false} onCollapsedChange={onCollapsedChange} labels={LABELS}>
                <p>body</p>
            </SidePanel>,
        );
        await user.click(screen.getByRole('button', { name: 'Contraer' }));
        expect(onCollapsedChange).toHaveBeenCalledWith(true);

        rerender(
            <SidePanel collapsed onCollapsedChange={onCollapsedChange} labels={LABELS}>
                <p>body</p>
            </SidePanel>,
        );
        await user.click(screen.getByRole('button', { name: 'Expandir' }));
        expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
    });

    it('a caller\'s error replaces the toggle\'s tooltip and never its accessible name', () => {
        // The dashboard writes the rail's width to the server; a failed write rolls back and the
        // rail then disagrees with the click. The tooltip is where that is explained — and the
        // NAME stays the action, so a screen reader is not told about a transport.
        render(
            <SidePanel collapsed={false} onCollapsedChange={vi.fn()} labels={LABELS} collapseError="Falló: offline">
                <p>body</p>
            </SidePanel>,
        );
        const toggle = screen.getByRole('button', { name: 'Contraer' });
        expect(toggle).toHaveAttribute('title', 'Falló: offline');
    });

    it('hides the brand while collapsed and keeps the body and footer', () => {
        const { rerender } = render(
            <SidePanel
                collapsed={false}
                onCollapsedChange={vi.fn()}
                labels={LABELS}
                brand={<span>ZAREL</span>}
                footer={<span>Cuenta</span>}
            >
                <p>body</p>
            </SidePanel>,
        );
        expect(screen.getByText('ZAREL')).toBeInTheDocument();

        rerender(
            <SidePanel
                collapsed
                onCollapsedChange={vi.fn()}
                labels={LABELS}
                brand={<span>ZAREL</span>}
                footer={<span>Cuenta</span>}
            >
                <p>body</p>
            </SidePanel>,
        );
        expect(screen.queryByText('ZAREL')).toBeNull();
        // The rail keeps what it can still show: the rows and whatever is pinned under them.
        expect(screen.getByText('body')).toBeInTheDocument();
        expect(screen.getByText('Cuenta')).toBeInTheDocument();
    });
});

describe('SidePanelSection', () => {
    it('folds on the caller\'s state and reports the next one', async () => {
        const user = userEvent.setup();
        const onOpenChange = vi.fn();
        const { rerender } = render(
            <SidePanelSection title="Recibos" collapsed={false} open onOpenChange={onOpenChange} sectionKey="receipts">
                <p>una fila</p>
            </SidePanelSection>,
        );
        expect(screen.getByText('una fila')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Recibos/ }));
        expect(onOpenChange).toHaveBeenCalledWith(false);

        rerender(
            <SidePanelSection title="Recibos" collapsed={false} open={false} onOpenChange={onOpenChange} sectionKey="receipts">
                <p>una fila</p>
            </SidePanelSection>,
        );
        expect(screen.queryByText('una fila')).toBeNull();
        expect(screen.getByRole('button', { name: /Recibos/ })).toHaveAttribute('aria-expanded', 'false');
    });

    it('is a heading, not a button, when the caller supplies no open state', () => {
        render(
            <SidePanelSection title="Operar" collapsed={false}>
                <p>una fila</p>
            </SidePanelSection>,
        );
        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.getByText('Operar')).toBeInTheDocument();
    });

    it('drops its header while the PANEL is collapsed, and shows the rows anyway', () => {
        // A folded section in icon-only mode would hide rows behind a control that is not on
        // screen — the rail would look empty with no way to fill it.
        render(
            <SidePanelSection title="Recibos" collapsed open={false} onOpenChange={vi.fn()}>
                <p>una fila</p>
            </SidePanelSection>,
        );
        expect(screen.queryByText('Recibos')).toBeNull();
        expect(screen.getByText('una fila')).toBeInTheDocument();
    });
});

describe('SidePanelItem count', () => {
    it('expanded, shows the number as a badge', () => {
        render(<SidePanelItem label="Decisiones" collapsed={false} icon={Check} onSelect={vi.fn()} count={3} />);
        expect(screen.getByTestId('side-panel-count')).toHaveTextContent('3');
        expect(screen.queryByTestId('side-panel-count-dot')).toBeNull();
    });

    it('collapsed, shows a dot on the icon and keeps the number for assistive technology', () => {
        render(<SidePanelItem label="Decisiones" collapsed icon={Check} onSelect={vi.fn()} count={3} />);
        expect(screen.getByTestId('side-panel-count-dot')).toHaveTextContent('3');
        expect(screen.queryByTestId('side-panel-count')).toBeNull();
    });

    it('shows nothing at zero or when absent', () => {
        const { rerender } = render(<SidePanelItem label="Decisiones" collapsed={false} icon={Check} onSelect={vi.fn()} count={0} />);
        expect(screen.queryByTestId('side-panel-count')).toBeNull();
        rerender(<SidePanelItem label="Decisiones" collapsed icon={Check} onSelect={vi.fn()} />);
        expect(screen.queryByTestId('side-panel-count-dot')).toBeNull();
    });

    it('reaches a caller\'s own render as part of the row', () => {
        render(<SidePanelItem label="Decisiones" collapsed={false} count={2} render={(row) => <a href="/x" className={row.className({ isActive: false })}>{row.children}</a>} />);
        expect(screen.getByRole('link')).toHaveTextContent('2');
    });
});

describe('SidePanelItem', () => {
    it('is a button for onSelect, an anchor for href', async () => {
        const user = userEvent.setup();
        const onSelect = vi.fn();
        render(
            <>
                <SidePanelItem label="Nueva" collapsed={false} icon={Check} onSelect={onSelect} />
                <SidePanelItem label="Cuenta" collapsed={false} icon={Check} href="/profile" />
            </>,
        );
        await user.click(screen.getByRole('button', { name: /Nueva/ }));
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('link', { name: /Cuenta/ })).toHaveAttribute('href', '/profile');
    });

    it('collapsed, the label becomes the tooltip instead of text', () => {
        const { rerender } = render(<SidePanelItem label="Resumen" collapsed={false} icon={Check} onSelect={vi.fn()} />);
        expect(screen.getByRole('button')).toHaveTextContent('Resumen');

        rerender(<SidePanelItem label="Resumen" collapsed icon={Check} onSelect={vi.fn()} />);
        const row = screen.getByRole('button');
        expect(row).toHaveTextContent('');
        expect(row).toHaveAttribute('title', 'Resumen');
    });

    it('renders a detail line under the label, and drops it when collapsed', () => {
        const { rerender } = render(
            <SidePanelItem label="21/9/2026" collapsed={false} detail="3 turnos · web" onSelect={vi.fn()} />,
        );
        expect(within(screen.getByRole('button')).getByText('3 turnos · web')).toBeInTheDocument();

        rerender(<SidePanelItem label="21/9/2026" collapsed detail="3 turnos · web" onSelect={vi.fn()} />);
        expect(screen.queryByText('3 turnos · web')).toBeNull();
    });

    it('hands `render` a class BUILDER, because a router answers activeness itself', () => {
        // The dashboard's rows are `NavLink`s: `className` is called with the router's own
        // `isActive`, which nothing outside the router can compute. A row that took a finished
        // string would force every consumer to answer that question twice.
        const seen: string[] = [];
        render(
            <SidePanelItem
                label="Flujos"
                collapsed={false}
                icon={Check}
                render={(row) => {
                    seen.push(row.className({ isActive: true }), row.className({ isActive: false }));
                    return <div data-testid="custom">{row.children}</div>;
                }}
            />,
        );
        expect(screen.getByTestId('custom')).toHaveTextContent('Flujos');
        expect(seen[0]).toContain('text-primary');
        expect(seen[1]).not.toContain('text-primary');
    });

    it('a caller\'s tooltip replaces the default, in BOTH states', () => {
        // The dashboard's session rows show a CUT key; the default tooltip (the label, and only
        // while collapsed) would drop exactly the part that was cut off.
        const { rerender } = render(
            <SidePanelItem label="abc-123-tru…" collapsed={false} tooltip="abc-123-truncated-key" onSelect={vi.fn()} />,
        );
        expect(screen.getByRole('button')).toHaveAttribute('title', 'abc-123-truncated-key');

        rerender(<SidePanelItem label="abc-123-tru…" collapsed tooltip="abc-123-truncated-key" onSelect={vi.fn()} />);
        expect(screen.getByRole('button')).toHaveAttribute('title', 'abc-123-truncated-key');
    });

    it('marks the active row, whichever element it is', () => {
        render(<SidePanelItem label="Resumen" collapsed={false} icon={Check} active onSelect={vi.fn()} />);
        expect(screen.getByRole('button').className).toContain('text-primary');
    });
});

/**
 * A SECTION THAT DISAPPEARS WHEN THE RAIL NARROWS.
 *
 * Collapsed, a section drops its heading and renders its rows into a 4rem column. That works for
 * rows that carry an icon and fails for a body that does not: the Desk's receipts section is a
 * column of cards whose body returns `null` at that width, so the whole section — heading
 * included — rendered nothing, and a reader who narrowed the rail lost a surface with no sign it
 * had ever been there.
 *
 * `icon` is the answer: collapsed, the section becomes one row that opens its body in a flyout
 * beside the rail. It is OPTIONAL, so a section without one keeps the old behaviour, which the
 * clause above this block holds.
 */
/** A `DOMRect` with the fields a clause states, zero everywhere else. jsdom lays nothing out. */
const rectOf = (over: Partial<DOMRect>): DOMRect => ({
    top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0, x: 0, y: 0,
    toJSON: () => ({}), ...over,
} as DOMRect);

describe('SidePanelSection collapsed with an icon', () => {
    const Body = (): React.JSX.Element => <button type="button">un recibo</button>;

    it('is one row named by its title, and its body is not rendered until it is opened', async () => {
        const user = userEvent.setup();
        render(
            <SidePanelSection title="Recibos" collapsed icon={Check} sectionKey="receipts">
                <Body />
            </SidePanelSection>,
        );
        // Non-vacuity for the clause below: the body is genuinely absent first.
        expect(screen.queryByText('un recibo')).toBeNull();
        expect(screen.queryByRole('dialog')).toBeNull();

        const trigger = screen.getByRole('button', { name: 'Recibos' });
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
        // BOTH, and asserted separately because the role query cannot tell them apart: `title` is
        // the LAST step of the accessible-name algorithm, so deleting `aria-label` leaves the
        // name intact here while making it a tooltip a screen reader may never reach. The
        // tooltip earns its own clause too — an icon alone in a 4rem rail says nothing to a
        // sighted reader either, which is why `SidePanelItem` gives every collapsed row one.
        expect(trigger).toHaveAttribute('aria-label', 'Recibos');
        expect(trigger).toHaveAttribute('title', 'Recibos');
        await user.click(trigger);

        expect(trigger).toHaveAttribute('aria-expanded', 'true');
        expect(within(screen.getByRole('dialog', { name: 'Recibos' })).getByText('un recibo')).toBeInTheDocument();
    });

    it('renders the body EXPANDED inside the flyout, though the rail is collapsed', async () => {
        // The whole point: the flyout is 18rem, so a body that hides itself at rail width must be
        // told it is not at rail width. The caller cannot know — it does not see the flyout.
        const user = userEvent.setup();
        render(
            <SidePanelSection title="Recibos" collapsed icon={Check}>
                {({ collapsed }) => <span>{collapsed ? 'estrecho' : 'ancho'}</span>}
            </SidePanelSection>,
        );
        await user.click(screen.getByRole('button', { name: 'Recibos' }));
        expect(screen.getByText('ancho')).toBeInTheDocument();
        expect(screen.queryByText('estrecho')).toBeNull();
    });

    it('closes on Escape and on a click outside, and stays open on a click inside', async () => {
        const user = userEvent.setup();
        render(
            <div>
                <SidePanelSection title="Recibos" collapsed icon={Check}>
                    <Body />
                </SidePanelSection>
                <button type="button">afuera</button>
            </div>,
        );
        const open = async (): Promise<void> => await user.click(screen.getByRole('button', { name: 'Recibos' }));

        await open();
        await user.click(screen.getByText('un recibo'));
        expect(screen.queryByRole('dialog')).not.toBeNull();

        await user.keyboard('{Escape}');
        expect(screen.queryByRole('dialog')).toBeNull();

        await open();
        await user.click(screen.getByRole('button', { name: 'afuera' }));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('escapes the rail\'s scroll container, and is placed from the trigger\'s own rect', async () => {
        // THE RAIL'S `<nav>` IS `overflow-y-auto`, and CSS computes `overflow-x: visible` to
        // `auto` when the other axis is not visible — so it is a scroll container on BOTH axes and
        // an `absolute` child at `left: 100%` is clipped by it. A flyout whose whole job is to
        // leave a 4rem column cannot be positioned inside the thing it is leaving. jsdom runs no
        // layout and can never see that, which is why this clause holds the MECHANISM.
        const user = userEvent.setup();
        render(
            <SidePanelSection title="Recibos" collapsed icon={Check}>
                <Body />
            </SidePanelSection>,
        );
        const trigger = screen.getByRole('button', { name: 'Recibos' });
        trigger.getBoundingClientRect = (): DOMRect => rectOf({ top: 200, right: 64, bottom: 240, left: 12, width: 52, height: 40, y: 200 });
        await user.click(trigger);

        const flyout = screen.getByRole('dialog');
        expect(flyout.className).toContain('fixed');
        expect(flyout.className).not.toContain('absolute');
        expect(flyout.style.top).toBe('200px');
        expect(flyout.style.left).toBe('72px');
        // Bounded by the distance to the bottom of the viewport, so a long body scrolls inside
        // the flyout rather than off the screen — measured, not guessed at with a `vh`.
        expect(flyout.style.maxHeight).toBe(`${window.innerHeight - 200 - 16}px`);
    });

    it('clears the RAIL, not just the row, when it is inside one', async () => {
        // The rail pads its `<nav>`, so a trigger's right edge stops ~12px short of the rail's
        // own. Placed off the button alone, the flyout lands ON TOP of the rail's border —
        // measured in a browser at left 59 against a rail ending at 64. jsdom runs no layout, so
        // both rects are stated here; what is under test is which one decides.
        const user = userEvent.setup();
        render(
            <SidePanel collapsed onCollapsedChange={vi.fn()} labels={LABELS}>
                <SidePanelSection title="Recibos" collapsed icon={Check}>
                    <Body />
                </SidePanelSection>
            </SidePanel>,
        );
        const rail = document.querySelector('aside');
        if (rail === null) throw new Error('SidePanel no longer renders an <aside>');
        rail.getBoundingClientRect = (): DOMRect => rectOf({ right: 64, width: 64 });
        const trigger = screen.getByRole('button', { name: 'Recibos' });
        trigger.getBoundingClientRect = (): DOMRect => rectOf({ top: 120, right: 52, left: 12, width: 40, height: 36 });

        await user.click(trigger);
        const flyout = screen.getByRole('dialog');
        expect(flyout.style.left).toBe('72px');
        expect(flyout.style.top).toBe('120px');
    });

    it('closes on a resize, because the placement was measured once', async () => {
        const user = userEvent.setup();
        render(
            <SidePanelSection title="Recibos" collapsed icon={Check}>
                <Body />
            </SidePanelSection>,
        );
        await user.click(screen.getByRole('button', { name: 'Recibos' }));
        expect(screen.queryByRole('dialog')).not.toBeNull();

        // `act`, because the handler's `setState` lands outside React's event system and nothing
        // else would flush it before the assertion.
        act(() => { window.dispatchEvent(new Event('resize')); });
        // A flyout hanging beside where its trigger used to be is worse than one that closed.
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('closes on Escape even after focus has left it', async () => {
        // MEASURED IN A BROWSER, and it is why the handler is on the document rather than on the
        // wrapper: clicking the flyout's own sentence — which is not focusable — moves focus to
        // `<body>`, and a wrapper handler never sees the key again. The flyout stayed open. A
        // reader who clicks inside the thing they opened must not lose the way to close it.
        const user = userEvent.setup();
        render(
            <SidePanelSection title="Recibos" collapsed icon={Check}>
                <p>un recibo</p>
            </SidePanelSection>,
        );
        await user.click(screen.getByRole('button', { name: 'Recibos' }));
        expect(screen.queryByRole('dialog')).not.toBeNull();

        act(() => { (document.activeElement as HTMLElement | null)?.blur(); });
        expect(document.activeElement).toBe(document.body);

        await user.keyboard('{Escape}');
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('the icon changes nothing while the panel is EXPANDED', () => {
        // An expanded section is its heading and its rows, icon or not — the flyout exists only
        // because there is no room for a heading.
        render(
            <SidePanelSection title="Recibos" collapsed={false} icon={Check} open onOpenChange={vi.fn()}>
                {({ collapsed }) => <span>{collapsed ? 'estrecho' : 'ancho'}</span>}
            </SidePanelSection>,
        );
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.getByRole('button', { name: /Recibos/ })).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByText('ancho')).toBeInTheDocument();
    });

    it('a plain body still works, so the dashboard\'s sections need no change', () => {
        // `children` grew a function form; the node form is what every existing caller passes.
        render(
            <SidePanelSection title="Recibos" collapsed={false}>
                <Body />
            </SidePanelSection>,
        );
        expect(screen.getByText('un recibo')).toBeInTheDocument();
    });
});
