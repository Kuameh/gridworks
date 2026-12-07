/**
 * The private-name scanner used by private-names.test.ts. Names are matched as words, so short
 * acronyms don't fire inside ordinary words, and longer names also match inside longer words.
 */

/** Words of a line: split on anything that isn't a letter or digit, and on camelCase humps. */
const tokens = (line: string) =>
  line
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * Line numbers and list positions of every hit. A name of five or more letters matches anywhere,
 * even inside a longer word ("acmecorp" in "acmecorpGh"). A shorter one (three-letter acronyms)
 * only matches as whole words, so it doesn't fire inside ordinary words. A name with spaces
 * matches those words in a row, or run together.
 */
export function scan(text: string, list: readonly string[]): string[] {
  const hits: string[] = [];
  const lines = text.split(/\r\n|\n|\r/);
  lines.forEach((line, i) => {
    const words = tokens(line);
    const joined = words.join(" ");
    const squashed = words.join("");
    list.forEach((name, n) => {
      const parts = tokens(name);
      const phrase = parts.join(" ");
      const glued = parts.join("");
      const hit =
        glued.length >= 5
          ? squashed.includes(glued)
          : parts.length > 1
            ? ` ${joined} `.includes(` ${phrase} `)
            : words.includes(glued);
      if (hit) hits.push(`line ${i + 1}: private name #${n + 1}`);
    });
  });
  return hits;
}
