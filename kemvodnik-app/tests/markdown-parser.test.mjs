import assert from "node:assert/strict";
import test from "node:test";

import {
  parseInlineMarkdown,
  parseMarkdown,
  stripMarkdownToPlainText,
} from "../src/utils/markdownParser.ts";

test("parseInlineMarkdown parses bold, italic, inline code, and links cleanly", () => {
  const tokens = parseInlineMarkdown(
    "New **beta** in `v1.3.0` — report in [Issues](https://github.com/CyborneWeb/KemVodnik/issues) or *test*."
  );

  assert.deepEqual(tokens, [
    { type: "text", value: "New " },
    { type: "bold", value: "beta" },
    { type: "text", value: " in " },
    { type: "code", value: "v1.3.0" },
    { type: "text", value: " — report in " },
    {
      type: "link",
      label: "Issues",
      url: "https://github.com/CyborneWeb/KemVodnik/issues",
    },
    { type: "text", value: " or " },
    { type: "italic", value: "test" },
    { type: "text", value: "." },
  ]);
});

test("parseMarkdown handles GitHub release notes blocks (alerts, headings, lists, hr, code blocks)", () => {
  const sample = `
> [!WARNING]
> **Beta preizkusna različica** za testiranje.

---

## Novosti v \`v1.3.0-beta.2\`

### 1. Deljenje situacije
- Samodejno centriranje zemljevida
  - Podtočka za cone
1. Prenesite APK
2. Namestite

\`\`\`text
ABC123  kemvodnik-1.3.0-beta.2.apk
\`\`\`
`;

  const blocks = parseMarkdown(sample);

  assert.equal(blocks[0].type, "alert");
  assert.equal(blocks[0].kind, "WARNING");
  assert.equal(blocks[0].lines.length, 1);

  assert.equal(blocks[1].type, "hr");

  assert.equal(blocks[2].type, "heading");
  assert.equal(blocks[2].level, 2);

  assert.equal(blocks[3].type, "heading");
  assert.equal(blocks[3].level, 3);

  assert.equal(blocks[4].type, "bullet");
  assert.equal(blocks[4].indent, 0);

  assert.equal(blocks[5].type, "bullet");
  assert.equal(blocks[5].indent, 1);

  assert.equal(blocks[6].type, "ordered");
  assert.equal(blocks[6].marker, "1.");

  assert.equal(blocks[7].type, "ordered");
  assert.equal(blocks[7].marker, "2.");

  assert.equal(blocks[8].type, "code");
  assert.equal(blocks[8].language, "text");
  assert.match(blocks[8].content, /ABC123/);
});

test("stripMarkdownToPlainText removes raw Markdown symbols for clean card previews", () => {
  const raw = `
> [!WARNING]
> **Beta** build — see [Issues](https://example.com)

## Highlights
- Added \`Settings\` screen
`;
  const plain = stripMarkdownToPlainText(raw);
  assert.doesNotMatch(plain, /\[!WARNING\]/);
  assert.doesNotMatch(plain, /\*\*|##|`/);
  assert.match(plain, /Beta build — see Issues/);
  assert.match(plain, /• Added Settings screen/);
});
