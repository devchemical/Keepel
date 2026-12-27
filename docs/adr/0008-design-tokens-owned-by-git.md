# Own the design tokens in Git and let Penpot mirror them

Until now `styles/tokens.css` was described as a mirror of the "Keepel – Sistema de diseño" file in Penpot. The direction is now the opposite: Git owns the tokens, and the Penpot file is updated to match. Chembudget, the other product of Chemicaldev, takes the same decision in its ADR 0017. The two products share token names, not code, and each keeps its own look.

ADR 0006 still holds in everything else: native CSS, roles that carry both themes, and overlays that come from the browser.

- A token changes in Git first. The Penpot file is updated in the same delivery, or the pull request says that it is pending.
- Penpot stays the place to explore and review screens. It is Penpot Cloud, not an instance of our own.
- Penpot and Git are compared when a token changes, not in CI: the Penpot MCP server needs an open, connected tab.
- Both products use the same names for the tokens they have in common, each with its own values.
- Each product keeps the base of its dialogs and menus: the browser here, Base UI in Chembudget.
- There is no shared package or repository. Each product keeps its own tools: here a hand-written `styles/tokens.css`, in Chembudget a JSON file and a small CSS generator.
- A test in each repository fails if a common name is missing. The list is the table below: a change to it is made in both repositories.
- Bun is the package manager of both products, each at its own version.

## Common names

| Use                 | Keepel today       | Chembudget today  | Common name       |
| ------------------- | ------------------ | ----------------- | ----------------- |
| Page background     | `--canvas`         | `bg.paper`        | `bg.paper`        |
| Surface             | `--surface`        | `bg.surface`      | `bg.surface`      |
| Main text           | `--ink`            | `text.primary`    | `text.primary`    |
| Secondary text      | `--ink-2`          | `text.secondary`  | `text.secondary`  |
| Separator           | `--line`           | `border.default`  | `border.default`  |
| Edge of a control   | `--control`        | `border.control`  | `border.control`  |
| Main action         | `--brand`          | `bg.primary`      | `bg.primary`      |
| Text on main action | `--on-brand`       | `text.on-primary` | `text.on-primary` |
| Error background    | `--danger-soft`    | `bg.rose-soft`    | `bg.danger-soft`  |
| Radius of a control | `--radius-control` | `radius.control`  | `radius.control`  |

`--warn` has no common name: amber in Chembudget also identifies its professional area. Tokens of a single product, such as the number plate, stay out. In CSS the dot becomes a hyphen: `bg.paper` is `--bg-paper`.

## Considered Options

- **Penpot as the source of truth**: every change would have to go through Penpot, and an agent can write there only with a connected tab. Git already has review, history and tests.
- **A Penpot instance of our own**: no reason makes up for more services to maintain.
- **A shared package with the generator and the contrast checks**: each product already checks its own contrast, so it would only save a script of 123 lines. If it is private, whoever clones this public repository without access cannot install its dependencies. If it is public, it is one more repository to maintain.
- **A shared component library**: the two products build dialogs and menus differently. It would mean rebuilding what works before knowing that it pays off.
- **Terrazzo in both products**: in a trial, version 2.11 gave the same values as the generator in Chembudget. But it adds about 50 dependencies, checks contrast only in the default theme and does not write `light-dark()`. It is the first choice if a third product arrives or another platform needs the tokens.
- **Style Dictionary**: it has no theme handling of its own and adds about 100 dependencies. It was not tried.
- **Storybook**: it waits until there are shared components to document.

## Consequences

- This decision changes no value and no variable name yet. `styles/tokens.css` stays written by hand.
- The next step renames the ten variables of the table wherever they are used, with no aliases left behind, and adds the test. Every value stays the same. CSS does not report a variable that no longer exists, so the change also checks that no old name is left.
- Related roles outside the table, such as `--brand-hover` and `--on-danger-soft`, keep their names for now.
- Nothing compares one repository with the other: if the table changes in only one, the tests of both still pass.
