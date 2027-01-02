# DESIGN.md - akc.io design system

> **Status:** living document, iterated over time ([#79](https://github.com/applifting-vsecourse/team-4/issues/79)). Tokens live in `global.css` and are documented here.

Read this before writing or changing any UI. Everything here applies to `apps/frontend`.

You are extending an existing product, not designing a new one. Most UI rework so far came from screens built in isolation: their own width, button placement, wording and explanations. The rules below exist so new UI fits the app on the first try. Each rule states its reason; when a case is not covered, follow the reason and copy the nearest existing screen.

## Before you build

1. **Find the place.** Look up the area in the table below and the existing page the story belongs to. Extend that page; add a route only when the story names a new destination.
2. **Copy the neighbours.** Read two or three screens of the same area and match their shell, header, section style, action placement and states.
3. **Reuse before writing.** Search the feature folder for the domain word (status, amount, term, back link) and use the existing component or helper.
4. **Build only the acceptance criteria.** No extra explanations, settings, statistics or decorations; propose them to the PM instead.

| Area             | Routes                                                                                     | Shell                                                             | Audience and viewport                                |
| ---------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------- |
| Public           | `/`, `/for-*`, `/events`, `/e/$publicId`, `/e/$publicId/registration`, `/login`, `/signup` | `PublicShell`; landing pages own layout; `AuthLayout` for sign-in | Anyone; **mobile first**                             |
| Participant      | `/my-registrations/*`, `/my-profile`, `/my-notifications`, `/platba/$token`                | `ParticipantLayout`                                               | Event attendee, usually on a phone; **mobile first** |
| Organization     | `/organizations`, `/organizations/$organizationId`                                         | `OrganizerBar` + `WorkspacePage` + `PageHeader`                   | Organizer at a desktop                               |
| Event management | `/organizations/$organizationId/events/$eventId/*`                                         | `OrganizerBar` + `WorkspacePage` + `PageHeader`                   | Organizer at a desktop                               |

**Viewport.** Public and participant screens are designed at 360 px first and must work there without horizontal page scrolling. Organizer screens are desktop screens: they must work from 1024 px up with nothing overlapping, clipped or pushed out of reach (row actions stay visible), but a phone is not a target. Dense organizer views such as Přihlášky are not meant to fit a phone; let their table scroll in its container and do not build mobile card layouts or hide columns unless the story asks.

## Layout and navigation

- **One container per area.** Render pages inside the area's shell and do not add your own `mx-auto max-w-*` page wrapper. A narrow form sits inside the page, left-aligned with the header. _Why: breadcrumbs and titles must not jump when moving between sibling routes._
- **The organizer frame grows; its content keeps its own width.** `OrganizerBar` and `WorkspacePage` share one frame that grows with the window up to 1760 px. Tables, charts and lists of records use its full width; filters beside a table keep a fixed narrow column (`w-60`). A page of forms or settings uses `WorkspacePage width="form"` (`max-w-6xl`), a description or long answer at `max-w-prose`, and a short list (K vyřízení) at `max-w-3xl`, all at the frame's left edge. Several short values of one record sit side by side in `DefinitionList layout="grid"`. _Why: a wider window should show more data, not stretch inputs and lines of text across the screen._
- **One public navigation.** The header uses the `card` surface with a quiet `border` divider above the page background in both themes. Public pages, participant pages and organizer sign-in/sign-up keep the same header: logo → home; Katalog akcí, Pro účastníky, Pro organizátory; then Moje přihlášky and Správa akcí; theme and the participant account. Mobile keeps the same order in its menu, with logo left and account/menu right. Navigation links use outlined pills; hover and the current page share the same secondary fill in both themes. Správa akcí opens the organizer workspace through its existing authentication gate; Pro organizátory is informational. Signing in changes account access, never the navigation. Reserve the account slot while its session loads and after logout. Active states follow the section: published event details/forms belong to Katalog akcí, registration details/editing to Moje přihlášky, and organizer sign-in/sign-up to Správa akcí. An unpublished event's direct registration form has no catalog selection. The organizer workspace keeps its own context navigation.
- **The organizer bar carries the context.** Every organizer page sits under `OrganizerBar`: the brand, the organization switcher and, inside an event, the event switcher, then the account; below them the navigation of the organization or of the event. The organization and the event are never repeated in the page: a page of the bar's navigation is titled by its section („Přihlášky“, „Ubytování“; Přehled by the event's name) and has no breadcrumb.
- **Fixed page anatomy.** Every page title is a `PageHeader`: breadcrumb (organizer sub-pages only), title with status badge, actions on the right, short lines under the title. Auth, error, landing and e-mail pages keep their own layout. At most one primary (green) button per view. Actions of a card or row sit at its trailing end; Cancel (`outline`) comes before the confirming button.
- **A way back from every page.** An organizer sub-page (a registration's detail, editing the event, a new event) starts with `EventBreadcrumb`: its parent page, then itself („Přihlášky / Jakub Dvořák“). Public and participant sub-pages (detail, form, payment) start with a back link above the title: `Button variant="ghost" size="sm"` with `IconArrowLeft`, label "Zpět na …" naming the target.
- **Show the result of an action.** After creating or changing something, land where the result is visible (a term added from Přehled → the term list) and confirm with a toast.
- **State that should survive refresh or Back/Forward lives in the URL**: tab, view, filters, selected term or queue, sort. Validate it in the route's `validateSearch` (zod, `.catch(undefined)`). Keep only transient UI (open dialog, hover) in component state.
- **In-page changes keep the scroll position.** Updating search params for a tab, filter or selection navigates with `resetScroll: false` and adds a history entry, so Back returns to the previous selection. Use `replace: true` only for values that change on every keystroke, such as a search box. Moving to another route keeps the router default (top of the page; restored on Back). A link to a section uses the router's `hash` and the target element's `id`, so it lands on that content.
- **Loading never shrinks the page.** Keep tabs and selectors rendered while their content loads. When a parameter changes, show the previous data until the new data arrives (`placeholderData: keepPreviousData`); while it belongs to the previous selection, make it `inert` with `aria-busy` when acting on it would target the wrong item. A first load uses a `Skeleton` about the height of the content it replaces. _Why: a shrinking page jumps the user away from where they were working._
- **Tab rows and switchers stay on one line.** Wrap them in `HorizontalOverflowViewport`, which scrolls sideways and shows an edge cue. Do not wrap them onto two lines or truncate labels.
- **Buttons are as wide as their content.** Use full width only on purpose, for a single primary action in a narrow column, and cap it: `w-full max-w-sm`. Do not give buttons fixed widths to line them up.

## Content

- **Write only what the user needs to decide or act.** Headings, labels and the controls explain the UI; do not add a muted paragraph that restates them. Business rules belong in the issue, not on the screen.
- **One state, one message, with the next step.** Do not stack badges, alerts and paragraphs that describe the same state.
  - Don't: „Bez návrhu“ + „Termín zatím nebyl vyhodnocen“ + „Bez platného návrhu“ on one screen.
  - Do: „Termín zatím nebyl vyhodnocen. Návrh vznikne automaticky, nebo ho spusťte tlačítkem Přepočítat.“
- **A disabled control says why**, in visible text next to it. If an action is never available in the current state, hide it instead of linking to a dead-end page.
- **Information is text, not a control.** Notices use `Alert` or plain text with an icon, shown in full and wrapped onto more lines when needed; never a disabled button or a badge carrying a sentence.
- **No implementation details in user copy**: no "simulace", IDs, enum values, error codes or time-zone identifiers ("Europe/Prague"). Times are shown in Prague local time without a zone label.
- **One word, one meaning.** Before naming something, search the existing labels for the same concept and reuse them. Examples: „Přihláška obdržena“ (date) vs „Zaplaceno“ (money); „Zrušit účast“ (registration) vs „Odhlásit se“ (session).
- **Buttons name the outcome**: „Vyplnit přihlášku“, not „Přihlásit se“, when the click opens a form.
- **Make the deciding figure stand out.** When a view shows several numbers, the one the user acts on (remaining balance, free beds) is the most prominent and coloured by state, as in `BalanceAmount`.

## Data display

- **Tables align by column.** Header and cells share alignment. Amounts and counts are right-aligned in `font-mono tabular-nums`; text, statuses and badges are left-aligned. Do not right-align a column without numbers.
- **A row that opens a detail is one link across the whole row** (hover spans every column, one keyboard stop named by the row's main text). Reuse the row-link pattern of `RegistrationsSection` and `EventsTable`; it works in Safari.
- **The same value looks the same everywhere.** Amounts use `formatCzk` and tabular digits (`font-mono tabular-nums`) in organizer and participant views alike; dates use the helpers in `src/lib/date.ts`.
- **Statuses reuse the feature's badge** (`ParticipationBadge`, `PaymentStateBadge`, `EventStatusBadge`, …). The same state has the same label and variant for organizers and participants.
- The event overview groups registration and catalog states in `EventStatusBadges`, with matching quiet badges and spacing only. Use `PageHeader badgePlacement="trailing"` to align this group to the right of the title without adding a separate status row; on narrow screens it may wrap. Do not insert punctuation separators.
- **Things on one line align.** Icon and text: `items-center`, icon `shrink-0`. A status badge sits on the line of the title it describes; buttons for that item go below it, aligned to the row end.

## Forms

- **Use the shared `Field` primitives for every labeled control.** Pair `Field` with `FieldLabel`; use `FieldSet` and `FieldLegend` for related options, and horizontal `Field` rows for checkbox and radio choices. The React Hook Form helpers (`FormItem`, `FormLabel`, descriptions and messages) render through the same primitives.
- **Guide input instead of only rejecting it.** Disable impossible choices (dates that overlap a stored term or end before the start) and reveal a follow-up field as soon as its option is picked (e.g. „Jiná odpověď“ → text input).
- **Required fields are marked**, and an invalid submit moves focus to the first invalid field without clearing the other values.
- **Steps only where the issue asks for them.** The public registration is the one stepped form (Termíny, Účastník a kontakt, Doplňující údaje, Souhrn a odeslání). It is one form: „Pokračovat“ checks only the current step, done steps collapse into a line with „Změnit“, going back never loses a value, and a refused submit returns to the step of the first problem. The price and the way on sit in a sticky bar. Other forms stay on one page.

## Checklist before handoff

- [ ] The page lives in its area's shell and matches its neighbours' structure.
- [ ] Public/participant: works at 360 px. Organizer: nothing clipped or overlapping at 1024 px.
- [ ] Light and dark themes.
- [ ] Loading, empty, error and disabled states, each with one message and a next step.
- [ ] No text that repeats the UI or reveals implementation.
- [ ] Switching tabs, filters or selections keeps the scroll position; refresh and Back restore them.
- [ ] Columns, numbers, badges and buttons are aligned; each page has a way back; each action shows its result.

## Sources

| What                                      | Where                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Tokens, colours, type (canonical)         | `apps/frontend/src/styles/global.css`                                                                        |
| Components in code                        | `apps/frontend/src/components/ui/`                                                                           |
| Live preview of all tokens and components | `/design-system` in the running dev app (`src/routes/design-system.tsx`, dev only, 404 in production builds) |
| Component and screen stories              | Storybook: `pnpm storybook` → <http://localhost:6006>; what gets a story: [CLAUDE.md](CLAUDE.md#storybook)   |

## Principles

- **shadcn/ui is the design system.** Every control is a shadcn component from `src/components/ui/`. Nothing is hand-rolled, not even where a native element would do.
- **Semantic tokens only.** Use classes like `bg-background`, `text-muted-foreground`, `border-border`, `bg-success-subtle`. No hex values, no arbitrary colours (`bg-[#...]`).
- **Accessible by default.** Keyboard reachable, visible focus, accessible names, errors shown at the field without losing the other values. `eslint-plugin-jsx-a11y` is on.
- **States are part of the design.** Data views have loading (`LoadingBlock` with `Skeleton`), empty (`EmptyState`) and error (`LoadError`) states; controls have disabled and invalid states.
- **Czech UI copy, brand "akc.io".** Amounts in CZK; times in Prague local time.
- **Light and dark.** Both themes are defined in `global.css` (`.dark` class via `next-themes`). Using tokens makes both work; check new UI in both with the theme switcher.

## Components

### Using them

Import from `@/components/ui/<name>` and use the component meant for the job (`Button` for buttons, `Select` for selects, `Table` for tables, ...). The `/design-system` page shows what exists and how each looks in every state; its source in `src/features/design-system/components/` is a working usage example for each one, including a validated form (`react-hook-form` + `zod` + `Form`).

Currently in the kit: alert, aspect-ratio, avatar, badge, breadcrumb, button, card, checkbox, command, dialog, dropdown-menu, empty, field, form, input, label, popover, progress, radio-group, select, separator, sheet, sidebar, skeleton, sonner (toasts), switch, table, tabs, textarea, tooltip.

Patterns built from them:

- **Searchable select (combobox):** `Combobox` from `src/components/ui/combobox.tsx`, composed of `Popover` + `Command`; see `EventCombobox` in the preview. Inside a form it takes the label, `aria-invalid` and `aria-describedby` on its trigger.
- **Collapsible section:** `CollapsibleSection` from `src/components/ui/collapsible-section.tsx` for consistent full-row triggers and animated content height.
- **Status labels:** `Badge` with a status variant (table below).
- **Table labels:** Place a badge that leads a left-aligned cell directly inside `TableCell`. Its text aligns with the column header and the fill extends into the gutter.
- **Confirmation of destructive actions:** `ConfirmDeleteDialog` (below).
- **Feedback after an action:** `toast` from `sonner` (the `Toaster` is mounted in `__root.tsx`). Each tone uses the status pair of its badge: success `success` on `success-subtle`, warning `warning` on `warning-subtle`, error `destructive-subtle-foreground` on `destructive-subtle`; info and plain toasts use the `popover` surface. These colours are set once in `components/ui/sonner.tsx` and pass WCAG AA in both themes; do not turn them off with `richColors: false`. The `Toasts` stories of the design-system screen check their contrast.

The organizer header uses forest green in light mode and a quiet green charcoal in dark mode. Use the `sidebar*` tokens for its
surface, text, selected navigation, hover and focus; dark mode content surfaces remain neutral.

### KPI summaries

Event section overviews use `OverviewCard` in a grid: its four shared subgrid rows align headings, metrics, supporting text and actions across each row. Use `scope` for a term-specific metric so its term appears before the figure. The kit's `Card padding="compact"` owns the reduced vertical padding and gaps; default cards keep their existing spacing. `CollapsibleSection badgePlacement="title"` keeps a section count beside its title while its full header remains the disclosure control.

New KPI summaries use the shared `StatGrid` and `StatCard` components from `src/components/`.
`StatGrid` sets the gaps and chooses one, two or the configured maximum of three or four columns
from the width of its own content area. A `StatCard` is one standalone metric: a muted label, a
prominent monospaced value, optional secondary detail and, when needed, one text-button action.
The grid's row subgrid aligns labels and metric rows and gives every card in that row the height
of its tallest content, without a fixed card height. Each card uses its available width to place
value, detail and action on one baseline when they fit; otherwise it places the value above the
detail and action. Zero values may use the muted value colour.

Use these for concise KPI summaries, without wrapping the grid in another card or adding borders
inside each metric. A card without an action is informational and is not clickable. Use the normal
`Card` for related content such as forms, tables, explanations or controls; it groups content
rather than presenting one metric.

### Tabs

The event overview uses Souhrn / K vyřízení / Statistiky. Souhrn is the default; the task tab shows the number of actionable rows and contains the expanded task list at the full panel width. Optional tips follow the active tab content, each in its own compact card. The selected tab lives in the URL as `summary`, `todo` or `statistics`.

Use `Tabs variant="attached"` when peer sections switch the main content of the same workspace:
Ubytování (Obsazenost / Rozdělení / Pokoje a kapacity), Přihlášky, Nastavení, Program, Stravování, and Doprava.
The trigger row and its content form one panel. Keep one attached group per workspace view. The
opt-in `mobileVariant="flush"` removes the panel surface and outer padding below the mobile
breakpoint when page cards should align directly beneath the tab row. Add
`mobileTabStyle="quiet"` only when that row should also lose its attached borders and joins; the
selected trigger then uses the `secondary` surface and foreground tokens. Neither option changes
desktop attachment or the default panel variant.
A term selector can be attached when it is the page's main selector, as in Program, Stravování and Doprava. Pass `variant="attached"` to
`AccommodationTermTabs` when it is the page's main selector; its default stays `line` for nested use.

Use the default `Tabs` (`variant="line"`) for nested selectors, such as terms inside
Ubytování or queues inside a term, and for compact views inside an existing card or panel.
Do not nest attached panels or add them to a dialog, sidebar, or vertical tab group.
Do not use tabs for links to different pages (use navigation links), filters that combine
(use filter controls), or sequential form steps (use the form's step pattern).

Compose `TabsList`, `TabsTrigger` and `TabsContent` from `@/components/ui/tabs`:

```tsx
<Tabs variant="attached" value={section} onValueChange={selectSection}>
  <TabsList aria-label="Sekce">
    <TabsTrigger value="overview">Přehled</TabsTrigger>
    <TabsTrigger value="settings">Nastavení</TabsTrigger>
  </TabsList>
  <TabsContent value="overview">...</TabsContent>
  <TabsContent value="settings">...</TabsContent>
</Tabs>
```

The attached `TabsList` owns horizontal scrolling and its overflow cue; do not wrap it in
`HorizontalOverflowViewport`. The panel owns its padding, quiet surface and border; cards
inside keep their brighter surface. Pages arrange content inside it without recreating the
panel's spacing, fill, border or trigger styles. Base inner layout breakpoints on the panel's
available container width: the viewport width also includes the page and panel padding.
Registration filters reflow above the table when the panel cannot fit a sidebar and all columns.
Nested line tabs keep their existing
`HorizontalOverflowViewport`. Each group owns its variant independently.

Hover keeps its light-green fill through both side joins so it curves into the panel without
an outline around the trigger. The selected tab keeps the classic bordered join. Keyboard focus
stays visible on both. Retain the existing URL tab state, Back/Forward behavior and scroll
position when adopting the variant.

### Shared app components

Recurring states and page actions have one component each in `src/components/`. Use them instead of composing `Alert`, `Empty` or `Skeleton` in a feature; `Alert` is imported only by `Notice` and `FormError`.

For supplementary explanations next to a label, use `InfoTooltip label="Accessible name" text="Explanation"`. It owns the information icon and opens on hover, keyboard focus or click/tap. Keep its trigger outside the field label so reading help never changes the field. Essential instructions remain visible; `ActionTooltip` continues to name an existing icon-only action.

| Need                                      | Component                                                                        | Rule                                                                                                                                                                                                                                                                                      |
| ----------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In-page message                           | `Notice tone="info" \| "success" \| "warning" \| "error"`                        | The tone picks the icon and colour; `title` is always set (a one-sentence notice is a title only); details and actions go in children; `icon` only for an extra meaning (`Lock`).                                                                                                         |
| Failed save or action of a form or dialog | `FormError message title? action?`                                               | At the form, above its buttons. `action` only for a way on that differs from submitting again (a retry that checks a lost response). Success is a `toast`, never a dialog or a notice.                                                                                                    |
| Failed load or refresh                    | `LoadError title? description? shownFrom? onRetry action? variant`               | `inline` in a section, `page` instead of the whole content. With old data still shown, pass `shownFrom`. Never shown as an empty state.                                                                                                                                                   |
| Loading placeholder                       | `LoadingBlock label` around `Skeleton`s                                          | Always a named `role="status"`; never an `aria-label` without a role, never the empty state while loading.                                                                                                                                                                                |
| Empty list or section                     | `EmptyState icon title description? action?`                                     | One frame, a dashed border, never inside a `Card`. Title without a trailing period. Never shown while loading or after a failed load.                                                                                                                                                     |
| Missing or foreign record                 | `RecordUnavailable title? icon? action?`                                         | Same look for a missing and a foreign record.                                                                                                                                                                                                                                             |
| Confirming a deletion                     | `ConfirmDeleteDialog title consequence errorMessage? onConfirm`                  | One verb: „Odstranit“. It cannot be closed while it deletes, and its failure stays in the dialog.                                                                                                                                                                                         |
| Button whose action takes a while         | `PendingButton isPending icon?` + `Button` props                                 | Disabled with a spinner before the label while pending; the spinner replaces `icon`. The label stays, or says what is running („Ukládám…“).                                                                                                                                               |
| Footer of a dialog confirming one action  | `DialogActions submitLabel isPending isCancelDisabled? onSubmit? submitVariant?` | „Zrušit“, then the confirming `PendingButton`; without `onSubmit` it submits the dialog's form. When a failure must not be missed (money, a deletion), the dialog stays open while it saves and „Zrušit“ is disabled. Footers with other or alternating buttons compose `DialogFooter`.   |
| Reloading a list or detail                | `RefreshButton`                                                                  | „Aktualizovat“ / „Aktualizuji…“.                                                                                                                                                                                                                                                          |
| Way back to the parent page               | `BackLink to params`                                                             | Ghost button with `IconArrowLeft` above the page heading.                                                                                                                                                                                                                                 |
| Titled part of a page                     | `PageSection title description? actions? isBusy? headingId?`                     | A region named by its `h2`; actions on the right of the heading. `headingId` only when a link points at the section. Subsections with an `h3` stay hand-written.                                                                                                                          |
| Labels and values of a record             | `DefinitionList layout?` with `DefinitionRow label isEmphasised?`                | `inline` (label left, value right) for short values such as amounts and dates; `stacked` (label above) for longer text; `grid` (stacked pairs in columns by the list's width) for several short values of one record on a wide page. `isEmphasised` for the total, e.g. „Zbývá zaplatit“. |
| State of a registration's term            | `ParticipationBadge status`                                                      | One type and label set in `src/lib/participation.ts` for every screen; a screen that cannot show a state narrows the type with `Exclude`.                                                                                                                                                 |
| Phone number with its country             | `PhoneField value onChange`                                                      | Country select plus the national number; the value is the full `+prefix` number, `""` while empty. Validate with `toE164` and `PHONE_FIELD_MESSAGE`.                                                                                                                                      |
| Amount of money from haléře               | `Money minor isEmphasised?`                                                      | Monospaced digits of equal width. Components that receive an already formatted amount keep it as text.                                                                                                                                                                                    |

### Adding or composing

1. **A shadcn component that is not in the kit yet:** from the repo root run
   `pnpm dlx shadcn@latest add <name> --cwd apps/frontend`
   - Answer **No** to every "overwrite?" prompt; existing files may be customised.
   - Check the diff afterwards. The CLI has resolved `@/lib/utils` to an npm package named `cn` (`import { cn } from "cn"`) and added `cn` to `package.json`; fix the import to `@/lib/utils` and remove the dependency.
   - The CLI may append CSS variables to `global.css`; replace their values with the tokens documented here.
   - Run `pnpm prettier --write` on the new files; `src/components/ui/` is excluded from ESLint (vendored code) but not from Prettier.
2. **A reusable variant or generic composition** of kit primitives: put it in `src/components/ui/` too, built only from kit primitives and tokens. Example: the `success`, `warning` and `destructive-subtle` variants added to `badge.tsx`, and the `success` and `warning` variants of `alert.tsx` (icon in the status colour). An app component with akc.io copy or behaviour that several features share goes to `src/components/` (see Shared app components).
3. **Something used by one feature only:** a feature component in `src/features/<feature>/components/`, built from the kit.
4. Show any new component or variant on the `/design-system` page.

Hooks used by shadcn components live in `src/hooks/` with the repo's naming (`useIsMobile.ts`, not shadcn's `use-mobile.ts`), because that folder is linted.

## Foundations

### Colour tokens

Light and dark values are defined in `global.css`. Utility class = `bg-`/`text-`/`border-` + token name.

The visual direction is **G „Tábor v krocích“** (S5-T03): warm sand surfaces, forest green for the action, the selection and the focus, light sage for panels that belong to the event, soft warm shadows, generous rounding and pills. akc.io serves every kind of event, so nothing in the look is camp-specific. Dark mode uses **neutral black content surfaces** with a subtly green charcoal organizer header. Cards and popovers use lighter neutral surfaces for elevation, with off-white text instead of pure white. In dark mode cards are outlined in `border` and there are no shadows except under floating layers. No large light areas in dark mode: illustrations are dimmed and inverted panels become dark cards (see Shape).

| Token                                       | Light                                                    | Dark                                               | Use for                                                    |
| ------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------- |
| `background` / `foreground`                 | `oklch(0.97 0.014 80)` sand / `oklch(0.25 0.03 155)` ink | `oklch(0.16 0 0)` black / `oklch(0.96 0.005 85)`   | Page                                                       |
| `card` / `card-foreground`                  | `oklch(0.995 0.006 85)` / ink                            | `oklch(0.205 0 0)` / off-white                     | Cards, tables, panels                                      |
| `popover` / `popover-foreground`            | same as `card`                                           | `oklch(0.235 0 0)` / off-white                     | Menus, popovers, select lists                              |
| `primary` / `primary-foreground`            | `oklch(0.42 0.09 155)` forest green / cream              | `oklch(0.76 0.12 150)` / `oklch(0.18 0.03 150)`    | Main action, selection, active state, links that need hue  |
| `secondary` / `secondary-foreground`        | `oklch(0.94 0.04 140)` sage / `oklch(0.36 0.08 155)`     | `oklch(0.25 0.025 150)` / `oklch(0.86 0.07 150)`   | Panels of the event (header of a registration), sage pills |
| `muted` / `muted-foreground`                | `oklch(0.945 0.02 80)` / `oklch(0.42 0.03 120)`          | `oklch(0.25 0 0)` / `oklch(0.72 0 0)`              | Subdued surfaces and bands, secondary text                 |
| `accent`                                    | `oklch(0.93 0.035 150)`                                  | `oklch(0.28 0.025 150)`                            | Hover and selected rows and items                          |
| `border`                                    | `oklch(0.895 0.022 80)`                                  | `oklch(0.29 0 0)`; also the card outline           | Dividers, table rules                                      |
| `input`                                     | `oklch(0.62 0.03 75)`                                    | `oklch(0.52 0 0)`                                  | Form control and outline button boundaries                 |
| `input-editable-surface`                    | `oklch(1 0.003 85)` white                                | `oklch(0.18 0 0)`                                  | Editable form controls                                     |
| `ring`                                      | `oklch(0.58 0.12 150)` green                             | `oklch(0.76 0.12 150)`                             | Focus ring                                                 |
| `destructive`                               | `#b91c1c`                                                | `oklch(0.69 0.19 23)`                              | Destructive actions, form errors                           |
| `destructive-subtle` / `-subtle-foreground` | `#fef2f2` / `#b91c1c`                                    | `oklch(0.285 0.07 23)` / `oklch(0.81 0.11 23)`     | Failed, error status                                       |
| `success` / `success-subtle`                | `#166534` / `#f0fdf4`                                    | `oklch(0.8 0.15 152)` / `oklch(0.28 0.055 155)`    | Confirmed, paid                                            |
| `warning` / `warning-subtle`                | `#c2410c` / `#fff7ed`                                    | `oklch(0.82 0.14 72)` amber / `oklch(0.3 0.06 65)` | Waitlisted (náhradník), overpaid                           |
| `sidebar*`                                  | `oklch(0.3 0.05 155)` dark green, cream text             | green charcoal `oklch(0.205 0.012 155)`            | Organizer navigation bar                                   |
| `chart-1` … `chart-5`                       | green, sage, ochre, orange, warm gray                    | the same hues, lighter                             | Charts only                                                |
| `illustration-*`                            | ochre, three skin tones, hair (see Illustrations)        | dimmed                                             | Illustrations only, never UI                               |
| `overlay`                                   | black at 50 % opacity                                    | black at 65 % opacity                              | Scrim behind dialogs and sheets                            |

Status meaning, used consistently across the app:

| Domain state                    | Badge variant            |
| ------------------------------- | ------------------------ |
| Payment due (unpaid or partial) | `destructive-subtle`     |
| Payment settled                 | `success`                |
| Overpayment                     | `warning`                |
| No payment required             | `muted`                  |
| Failed, error                   | `destructive-subtle`     |
| Neutral / informational         | `secondary` or `outline` |

Filled in by shadcn convention: `popover-foreground`, `accent-foreground`, `destructive-foreground`, `sidebar-foreground`, `sidebar-accent-foreground`, `sidebar-border`, `sidebar-ring`, `overlay`.

### Shape

The shape of G is part of the components, set once in `global.css`; pages don't recreate it:

- **Cards** have no visible outline in light mode and lift off the sand with a soft warm shadow (`shadow-sm`). In dark mode they have a `border` outline and no shadow.
- **Buttons are pills** (filled, secondary and outline variants), without a shadow and without a pressed shift. Outline buttons have an `input` boundary, so an icon-only button still reads as a button. Ghost and link buttons have no boundary. A button keeps the shape as a trigger too (`DialogTrigger asChild` and the like): the rules match its variant and size, not its `data-slot`.
- **Fields** (`Input`, `Textarea`, `Select` triggers, date pickers, input groups) are rounded rectangles, not pills, with a 1 px `input` outline and the `input-editable-surface` fill; focus and invalid states keep their own colour. Checked checkboxes and radios keep the primary fill; disabled controls stay faded.
- **Badges** are small tinted pills. A neutral `secondary` badge sits on `muted`, so it never reads as a settled (sage) state.
- **Table heads** are weight 600 in `muted-foreground`; a band in `muted` groups rows.
- A panel inverted with `bg-foreground`/`text-background` in light mode adds `dark:bg-card dark:text-card-foreground dark:border-border`, so it stays a dark card in dark mode instead of turning into a light block.
- `h1`–`h4` and card titles are DM Sans 700 with -0.025 em tracking.

### Contrast rules (checked against WCAG 2.2 AA)

Light / dark ratios, measured from the tokens:

- `foreground` on `background` 14.5 / 17.3, on `card` 15.6 / 16.0, on `muted` 13.5 / 14.2.
- `muted-foreground` on `background` 7.7 / 7.8, on `card` 8.3 / 7.2, on `muted` 7.1 / 6.5.
- **`primary` may be text, icon and link colour**: on `background` 7.4 / 9.5, on `card` 8.0 / 8.7, on `muted` 6.9 / 7.8. `primary-foreground` on `primary` 7.7 / 9.1. Body links stay `text-foreground underline`; green text is for emphasis and the selection.
- `secondary-foreground` on `secondary` (sage panels) 8.9 / 10.6.
- Non-text: `input` boundaries are at least 3.3:1 on `background`, `card` and `input-editable-surface` in both themes; `ring` is 3.7 / 9.5 on `background`.
- Status pairs on their `*-subtle`: success 6.8 / 8.1, warning 4.9 / 7.8, destructive 5.9 / 7.8. `destructive` text on `card` 6.4 / 5.9; white on `destructive` 6.5. In dark mode the kit fills destructive buttons at 60 %, where their text is 6.0:1; never put `destructive-foreground` on a full `destructive` fill in dark mode (2.9:1).
- The organizer bar: `sidebar-foreground` on `sidebar` 11.6 / 15.9.

### Typography

- **DM Sans** (variable, with the optical size axis) is the only family: `font-sans` for text, `font-heading` for headings, and `font-mono` maps to it too. Headings differ by weight, size and the font's display optical size, never by a second family.
- Amounts, counts, variable symbols and account numbers use `font-mono`, which in G is DM Sans with tabular digits (set in `global.css`), so columns of digits align.
- Heading scale, as Tailwind utilities defined in `global.css`:

| Class     | Size / line height | Weight | Tracking  |
| --------- | ------------------ | ------ | --------- |
| `text-h1` | 40 / 42 px         | 700    | -0.025 em |
| `text-h2` | 26 / 28.6 px       | 700    | -0.025 em |
| `text-h3` | 22 / 26.4 px       | 700    | -0.025 em |
| `text-h4` | 18 / 22.5 px       | 700    | -0.01 em  |

Body text is `text-sm` (14 / 20 px) or `text-base`. Use real heading elements (`h1`-`h4`) with these classes.

### Radius

`--radius: 0.875rem` → `rounded-lg` 14 px, `rounded-md` 12 px, `rounded-sm` 10 px, `rounded-xl` 18 px. Buttons and badges are pills.

### Spacing

Tailwind's default scale.

### Logo

- The akc.io logo is the monogram „a.“ (a round single-storey a and the dot of akc.io on one baseline, on a tile in `primary`) next to the wordmark „akc.io“. Use `BrandMark` everywhere, in every header, bar and printout; never plain text or another icon.
- The monogram sizes with the wordmark's font size and never shrinks; the wordmark never wraps.
- The monogram alone is only the app icon: `public/favicon.png` (64 px, rounded tile; also the e-mail logo, inlined by `apps/backend/src/core/email/brand-logo.ts`) and `public/apple-touch-icon.png` (180 px, full bleed).

### Icons

- **Tabler icons** (`@tabler/icons-react`, `Icon…` components) everywhere, at the kit's sizes (`size-4` by default) and their default 2 px stroke. `components.json` sets `iconLibrary: tabler`, so shadcn components arrive with them.
- An icon next to text is decorative; an icon-only button has an `aria-label` and a tooltip (`ActionTooltip`).

### Illustrations

- Public pages may carry flat illustrations in the akc.io style: the event's things (a calendar, a name badge with the monogram, a ticket, a pin), people, and a board for the organizer's photos.
- They fit every kind of event (a camp, a course, a workshop, a weekend), never only a camp: no tents or forest scenes.
- Colours come only from theme tokens plus `illustration-ochre`, `illustration-skin-light`, `illustration-skin-mid`, `illustration-skin-deep` and `illustration-hair`, which exist only for illustrations. In dark mode they are dimmed.
- Illustrations are decorative (`aria-hidden`), never carry information and never sit under text.

### Motion

- Motion is short and functional: opacity and transform transitions of about 150–300 ms for overlays, collapsing sections and scroll reveals. No looping or decorative animation in the app.
- Scroll interactions keep natural scrolling (no scroll hijacking) and the content readable at every scroll position.
- With `prefers-reduced-motion: reduce` every transition and animation is off (set once in `global.css`); content must be complete without them.
