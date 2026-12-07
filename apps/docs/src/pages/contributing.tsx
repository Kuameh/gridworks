import { Code, Page, Section } from "../ui";

export function ContributingPage() {
  return (
    <Page
      title="Adding a component"
      lead="Gridworks is meant to hold more data components than the table. Each one is its own package, built, tested and released the same way."
    >
      <Section title="Scaffold it">
        <Code label="Terminal">{`pnpm new pivot`}</Code>
        <p>That creates, from templates/component:</p>
        <Code>{`
packages/pivot/
  package.json        @kuameh/gridworks-pivot, ESM exports, publishConfig for GitHub Packages
  tsup.config.ts      ESM + .d.ts, React external
  tsconfig.json
  README.md
  src/index.ts
  test/index.test.tsx
apps/docs/src/pages/pivot.tsx     a docs page stub
.changeset/new-pivot.md           a minor changeset for the first release`}</Code>
        <p>
          Then add the page to the list in <code>apps/docs/src/App.tsx</code>, and run{" "}
          <code>pnpm install</code> so the workspace links the new package.
        </p>
      </Section>

      <Section title="What every package follows">
        <ul className="doc-list">
          <li>
            Logic that doesn't need React goes in <code>@kuameh/gridworks-core</code>, so servers and other
            frameworks can use it.
          </li>
          <li>
            Styles use the <code>--gw-*</code> tokens and <code>:where()</code> selectors, and every part gets
            a <code>gw-*</code> class and <code>data-part</code>.
          </li>
          <li>
            Every string goes through <code>labels</code>, every icon through <code>icons</code>.
          </li>
          <li>Keyboard first, and an axe test on each state.</li>
          <li>Exact dependency versions; no new icon library.</li>
        </ul>
      </Section>
    </Page>
  );
}
