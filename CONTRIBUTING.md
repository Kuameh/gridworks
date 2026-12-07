# Contributing to Gridworks

Thanks for helping. This file covers the layout of the repository, how to add a component, and how releases work.

## Set up

You need Node 22 or later and pnpm (the version in `package.json`'s `packageManager`; `corepack enable` picks it up).

```sh
pnpm install
pnpm docs        # docs and playground at http://localhost:5173/gridworks/
```

The docs app reads the packages' source files directly, so changes show up without rebuilding.

## Checks

Every pull request runs these, and they must pass:

```sh
pnpm lint        # Biome: lint and format (pnpm format fixes what it can)
pnpm typecheck
pnpm test
pnpm build
```

Tests live next to each package in `test/`. `.test.ts` files run in Node, `.test.tsx` files in jsdom with Testing Library. New UI needs keyboard tests and an axe check on each of its states.

### The private-name guard

`test/private-names.test.ts` fails if any tracked file or path contains a name from the `GRIDWORKS_PRIVATE_NAMES` environment variable (comma-separated). The list is a repository secret, never written into the repo. Locally it skips unless you set the variable; the release workflow sets `GRIDWORKS_REQUIRE_PRIVATE_NAMES=1`, so a release can't run without it.

Sample data in tests and docs is invented: made-up people, orders and invoices.

## Repository layout

```
packages/core       @kuameh/gridworks-core: no React, runs anywhere
packages/react      @kuameh/gridworks-react: components, hooks, styles.css
apps/docs           docs site and playground (Vite), deployed to GitHub Pages
templates/component the template `pnpm new` copies
scripts/            repository scripts
test/               repository-wide tests
```

## Adding a component

```sh
pnpm new pivot
```

This creates `packages/pivot` as `@kuameh/gridworks-pivot` (package.json with ESM exports and GitHub Packages publishing, tsup, tsconfig, README, `src/index.tsx`, a test with an axe check), a docs page stub at `apps/docs/src/pages/pivot.tsx`, and a changeset for its first release. The script prints the remaining steps: `pnpm install`, add the package to the docs app's dependencies, Vite aliases and tsconfig paths, and add the page to the docs navigation.

Every component follows the same rules:

- Logic that doesn't need React goes in `@kuameh/gridworks-core`.
- Styles use `--gw-*` tokens inside `:where()` selectors; every part gets a `gw-*` class and a `data-part` attribute; state goes in `data-*` attributes.
- Logical CSS properties (`inline-size`, `inset-inline-start`, `margin-inline`), so right-to-left works without extra CSS.
- Every visible or announced string goes through `labels`; every icon through `icons`, with coolicons defaults. No other icon library and no hand-written SVG.
- Panels are centred modals (`Dialog`), which become bottom sheets on narrow screens. No side drawers. A flow with more than one phase is a stepped modal with Back and Next.
- Animation respects `prefers-reduced-motion`.
- Errors shown to people use the error's message and its details (`errorText`).
- Exact dependency versions.

## Changesets and releases

Any change to a published package needs a changeset:

```sh
pnpm changeset
```

Pick the packages and the bump, and write a sentence or two for someone using the package. `@kuameh/gridworks-core` and `@kuameh/gridworks-react` are versioned together.

On `main`, the release workflow opens a "Version packages" pull request from the pending changesets. Merging it publishes the new versions to GitHub Packages (`npm.pkg.github.com`) and updates each package's `CHANGELOG.md`.

## Docs

The docs site deploys to GitHub Pages from `main` (`.github/workflows/docs.yml`). Write plainly: say what something does and when to use it, with a live example on generated data.
