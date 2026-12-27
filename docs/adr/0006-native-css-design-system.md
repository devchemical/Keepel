# Build the design system on native CSS, with roles that carry both themes

Keepel's interface moved from Tailwind, shadcn/ui and cva to its own design system written in native CSS. Design tokens live in `styles/tokens.css`, and the "Keepel – Sistema de diseño" file in Penpot mirrors them (ADR 0008). Components read roles (`--bg-surface`, `--text-secondary`, `--on-danger-soft`), never palette steps. Each role holds its light and dark value in one `light-dark()` declaration, so the theme is a single `color-scheme` switch and no component writes a rule for the dark theme. Each component has its CSS Module next to it.

Three cascade layers decide who wins: `tokens, base, ui`. `base` is `styles/base.css`: it evens out what browsers do by default and holds the few defaults of Keepel. `ui` is last and holds every CSS Module, so an element default never beats a component, whatever its specificity. The migration took several releases with Tailwind in layers of its own under `ui`, which is why the order is explicit.

The theme follows the system by default. A person can choose light or dark in the account area. The choice is a device preference, so it lives in the `keepel_theme` cookie and not in the account.

Overlays and pickers come from the browser: `Dialog` is a `<dialog>`, `Menu` is a popover placed with CSS anchors and `Select` is a `<select>`. The browser keeps focus, makes the page inert and gives focus back, so nothing locks the page by hand. Radix did, and left the page unclickable when a dialog closed while the menu that opened it was still animating out.

## Consequences

- No application CSS outside a layer: it would beat all of them. `app/globals.css` declares the order and is the first import of the root layout: a CSS Module loaded before it would put `ui` first, where it loses to every other layer.
- There are no utility classes. The only global class is `.sr-only`, in `styles/base.css`, for text that only screen readers get.
- Text on a solid or soft colour uses the matching `--on-*` role. `--border-default` separates and is too faint to mark a control, which uses `--border-control`. `tests/unit/ui/design-tokens.test.ts` fails when a pair falls below 4.5:1 for text or 3:1 for marks; a new pair is added there with its token.
- The theme is set only on `<html>`. The build rewrites `light-dark()` for older browsers and resolves the tokens there, so `color-scheme` on an inner element does not switch them.
- The server reads the cookie and renders `data-theme` on `<html>`, so the first paint has the right theme without an inline script. Following the system stores nothing and deletes the cookie. It is a necessary cookie, set only at the person's request, and is listed in the privacy page.
- Mona Sans is the only downloaded family, self-hosted by `next/font` with its weight and width axes. Headings and figures use the wide cut. Code uses the monospace font of the device.
- A view does not restyle a component from `components/ui`. It chooses a variant, and its classes only place the component in the layout.
- A browser without CSS anchors shows menus at the bottom of the window. One without `@starting-style` shows dialogs and menus without animation.
- Private views share `components/layout/view.tsx`, which is a size container: their parts ask how wide the view is, not the window. Those container queries have no name, because CSS Modules would rename it in each file.
- `components/layout/public-layout.tsx` frames every page outside the authenticated shell, and steps aside inside it. The landing page shows the parts of the private views with made-up vehicles, not pictures of them.
- `--deep` is a green field with the same colour in both themes. A section on it reassigns the roles its buttons read, inside its own CSS Module; the tokens stay as they are.
- Movement comes from the browser: transitions with `@starting-style` inside a component, and view transitions when a view, a list or the theme changes. React's `<ViewTransition>` chooses what takes part, through `components/ui/transition.tsx`, and `styles/view-transitions.css` draws it. A part moves only when a navigation, `changeInPlace` or data read with `useSettledData` asks for it: a view that renders again to show the same, as when the session is checked, does not. A browser without view transitions shows the change at once.
- View transitions paint what takes part over everything else. What stays over the page, such as a bar, takes a name from `fixedInTransitions`, and nothing has a name while a dialog or a menu is open.
- `loading.tsx` belongs to one page, inside a route group when its folder has other pages: once shown, React keeps it for a moment even if the page is ready, and nothing travels from one view to the next. A page that only checks the session has none, and its links use `prefetch`.
- Charts and figures do not animate: people read them. With reduced motion, a change fades without moving.
- React answers no event while the browser captures the page for a view transition. `lib/ui/capture-input.ts` keeps what is pressed or typed in that moment and gives it back after; without it, a form sent then reloads the page and loses what was typed. The name of a `<ViewTransition>` has only letters, digits and hyphens: React uses it in a selector as it is.
