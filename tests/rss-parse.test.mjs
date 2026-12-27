import fs from "node:fs";
import path from "node:path";
import { test } from "vitest";
import assert from "node:assert/strict";
import { parseFeedXml } from "../src/core/rss-parse.mjs";

test("parseFeedXml parses sample RSS fixture", () => {
  const fixturePath = path.resolve(process.cwd(), "fixtures/sample-rss.xml");
  const xml = fs.readFileSync(fixturePath, "utf8");
  const entries = parseFeedXml(xml);

  assert.equal(entries.length, 3);
  assert.equal(entries[0].id, "post-one");
  assert.equal(entries[0].title, "Post One");
  assert.equal(entries[0].url, "https://example.com/post-one");
  assert.match(entries[0].descriptionHtml || "", /<strong>update<\/strong>/);
});

test("parseFeedXml parses Atom links with href attributes", () => {
  const atom = `
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <id>alpha</id>
        <title>Alpha Title</title>
        <updated>2026-02-15T13:00:00Z</updated>
        <link rel="alternate" href="https://example.com/alpha" />
      </entry>
    </feed>
  `;

  const entries = parseFeedXml(atom);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, "alpha");
  assert.equal(entries[0].title, "Alpha Title");
  assert.equal(entries[0].url, "https://example.com/alpha");
  assert.equal(entries[0].descriptionHtml, undefined);
});

test("untitled RSS items use the first sentence and expose decoded HTML for rendering", () => {
  const [entry] = parseFeedXml(`
    <item>
      <link>https://example.com/post</link>
      <description>&lt;p&gt;🚀 v0.6.0-beta is &lt;a href="https://example.com"&gt;out&lt;/a&gt; &amp;amp; ready. More here.&lt;/p&gt;</description>
    </item>
  `);

  assert.equal(entry.title, "🚀 v0.6.0-beta is out & ready.");
  assert.equal(entry.descriptionHtml, '<p>🚀 v0.6.0-beta is <a href="https://example.com">out</a> &amp; ready. More here.</p>');
});

test("RSS fallback stops at a line break and still requires text and a link", () => {
  const entries = parseFeedXml(`
    <item><link>https://example.com/a</link><description><![CDATA[<p>First<br/>Second</p>]]></description></item>
    <item><link>https://example.com/b</link><description>&lt;img src="pic.png"/&gt;</description></item>
    <item><description>Missing link</description></item>
    <item><title>Keep me</title><link>https://example.com/c</link><description>Other text.</description></item>
  `);

  assert.deepEqual(entries.map((entry) => entry.title), ["First", "Keep me"]);
});

test("escaped RSS descriptions keep literal angle brackets in the post text", () => {
  const [entry] = parseFeedXml(`
    <item>
      <link>https://example.com/post</link>
      <description>&lt;p&gt;We &amp;lt;3 open source. Thanks!&lt;/p&gt;&lt;p&gt;&lt;a href="https://example.com"&gt;More&lt;/a&gt;&lt;/p&gt;</description>
    </item>
  `);

  assert.equal(entry.title, "We <3 open source.");
  assert.equal(entry.descriptionHtml, '<p>We &lt;3 open source. Thanks!</p><p><a href="https://example.com">More</a></p>');
});
