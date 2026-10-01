# Design system: dropdowns, theme parity, cards

## Dropdowns: one `<Select>`

There are no native `<select>` elements in the app. Every dropdown is `@/components/ui/select`, an accessible **select-only combobox** (WAI-ARIA APG) with no extra dependencies.

```tsx
<Select value={region} onChange={(e) => setRegion(e.target.value)}>
  <option>Greater Accra</option>
  <option value="ash">Ashanti</option>
</Select>
```

- **Same API as a native select.**
  - `<option>` and `<optgroup>` children work; an option with no `value` uses its text.
  - `value`, `defaultValue`, `name`, `disabled`, `required`, `invalid` and `aria-*` all apply.
  - `onChange(e)` gives `e.target.value`. `target` is a hidden `<input>` that carries `name`, so form submissions include it.
  - react-hook-form's `{...register("x")}` works unchanged, including `defaultValues`.
- **For new code:** `onValueChange={(v) => …}` and `placeholder`.
- **Keyboard:**
  - ↓/↑, Enter or Space opens the list.
  - ↑/↓, Home/End and PageUp/PageDown move the highlight.
  - Enter or Space chooses; Tab chooses and moves on.
  - Esc closes the list only; a dialog around it stays open.
  - Typing letters finds an option, and changes it directly when the list is closed, as a native select does.
- **Where the list opens:** in the **top layer** (Popover API). Dialogs and `overflow` containers never clip it, and it flips above the trigger when there's no room below. Browsers without the Popover API get a fixed-position fallback.
- **Compact variant:** `variant="filter"` gives the "Label: Value ▾" chip. `FilterSelect` is this with an `options` array.

## Colour: tokens only

Components use semantic tokens, never palette literals (`text-white`, `bg-red-500`, hex).

- **Surfaces and text:** `bg-surface`, `bg-background-*`, `text-ink`, `text-secondary-text`, `text-muted`.
- **Borders:**
  - `border-border` for controls
  - `border-border-card` for containers
  - `border-border-hairline` for dividers
- **Status:** `pill-*`, `callout-*`, `danger` (text and outline), `signal-*` (solid fills and data).
- **On solid fills:** `text-on-solid` on navy, signal and success fills; `text-accent-foreground` on `bg-accent`.
- **Solid green confirm:** `bg-success-solid`, which keeps white text at 4.5:1 or better.
- **Navy rail:** the rail is navy in both themes. Use `text-on-solid` and `bg-on-solid/10` on it, and `text-nav-danger` for errors there.

Pills, callouts, `danger` and the toggle track are **CSS variables with dark values** (`globals.css`). Before this, they stayed light-theme hex in dark mode. `danger` text is now `#fca5a5` in dark mode, which is 9:1 on the dark surface, up from about 2:1.

`src/styles/tokens.ts` keeps hex values for charts and canvas only.

## Buttons

| Intent | Use | Notes |
| --- | --- | --- |
| `primary` | Main action | Ink fill; flips with the theme |
| `secondary` | Second action | Tinted neutral fill |
| `outline` | Bordered, transparent | Sits on any surface |
| `ghost` | The app's bordered neutral button | Unchanged look |
| `success` | Publish or confirm | `success-solid` fill |
| `danger` | Destructive, outlined | Themed red text and outline |
| `critical` | Irreversible money-out | Filled red |
| `link` | Inline action | Accent text |

- **Focus:** every button shows a focus-visible ring: `ring-accent`, offset from `surface`.
- **States:** hover and active states on every intent; disabled at 50% opacity with no pointer events.

## Radius: three steps

| Step | Token | Size |
| --- | --- | --- |
| Controls: input, select, button | `rounded-control` (aliases `input`, `input-sm`, `btn`, `btn-desktop`) | 8px at every breakpoint |
| Boxes inside surfaces: menus, dropdown panels, insets | `rounded-box` | 10px |
| Surfaces: cards, modals | `rounded-card`, `rounded-modal` | 12px |

## Cards

Content containers are `rounded-card border border-border-card bg-surface`. Use `<Card>`, `<CardBody>` (p-4; account screens add `lg:p-5`) or the account `<Panel>`. Intentional exceptions:
- danger-zone cards: `border-danger-border`
- highlighted action cards: `border-accent/30`

`/account/addresses/new` and `/account/addresses/[id]` put the form in a `Card` inside `mx-auto max-w-2xl`.

## Checking a change in both themes

Toggle the theme from the user menu (Appearance) and check:
- **Text:** readable on every fill; pills and callouts are tinted, not pale blocks, in dark mode.
- **Focus:** Tab through the page; every button and control shows a ring.
- **Dropdowns:** open inside a dialog (e.g. Ops → Orders → Hold); the list isn't clipped, and Esc closes only the list.
