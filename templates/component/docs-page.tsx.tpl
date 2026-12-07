import { __Name__ } from "@kuameh/gridworks-__name__";
import { Code, Demo, Page, Section } from "../ui";

export function __Name__Page() {
  return (
    <Page title="__Title__" lead="What it is for, in one or two plain sentences.">
      <Demo note="Describe what to try.">
        <__Name__ label="__Title__ example">Replace this with a live example on generated data.</__Name__>
      </Demo>
      <Section title="Usage">
        <Code>{`import { __Name__ } from "@kuameh/gridworks-__name__";`}</Code>
      </Section>
    </Page>
  );
}
