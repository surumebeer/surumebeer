#!/usr/bin/env node
/**
 * 記事テンプレートを作る。
 *
 *   npm run new                       # 今日の日付で test.md（タイトル空）を作る
 *   npm run new -- <slug> [--title "タイトル"] [--date YYYY-MM-DD]
 *                         [--tags "Astro,TypeScript"] [--description "..."]
 *                         [--external https://sizu.me/...] [--publish]
 *
 * src/content/articles/{YYYY}/{MM}/{DD}/{slug}.md を作り、そのパスを標準出力に出す。
 * pubDate とディレクトリの日付は同じ値から作るので、ずれることはない。
 * 既定では draft: true（`npm run dev` でだけ見える）。--publish で draft: false。
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    title: { type: 'string' },
    date: { type: 'string' },
    tags: { type: 'string' },
    description: { type: 'string' },
    external: { type: 'string' },
    publish: { type: 'boolean', default: false },
  },
});

// slug 省略時は "test"。同じ日に既にあれば test-2, test-3 … と空いている名前にする。
const slugGiven = positionals[0] !== undefined;
const baseSlug = positionals[0] ?? 'test';
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(baseSlug)) {
  fail(`slug "${baseSlug}" は英小文字・数字・ハイフンだけにしてください（例: half-marathon）`);
}

/** 実行環境のローカル日付（日本なら JST）の YYYY-MM-DD。toISOString() は UTC になるので使わない。 */
function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const date = values.date ?? today();
const dateMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
if (dateMatch === null) fail(`--date "${date}" は YYYY-MM-DD で書いてください`);
const [, year, month, day] = dateMatch;
const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
if (parsed.getUTCMonth() !== Number(month) - 1 || parsed.getUTCDate() !== Number(day)) {
  fail(`--date "${date}" は存在しない日付です`);
}

if (values.external !== undefined) {
  let url;
  try {
    url = new URL(values.external);
  } catch {
    fail(`--external "${values.external}" は絶対 URL で書いてください`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    fail('--external は http(s) の URL にしてください');
  }
}

const tags = (values.tags ?? '')
  .split(',')
  .map((t) => t.trim())
  .filter((t) => t.length > 0);

const dir = join(root, 'src/content/articles', year, month, day);
let file = join(dir, `${baseSlug}.md`);
if (existsSync(file)) {
  if (slugGiven) fail(`${relative(root, file)} は既にあります`);
  for (let n = 2; existsSync(file); n++) file = join(dir, `${baseSlug}-${n}.md`);
}

// JSON の文字列は YAML の double-quoted スカラーとしてそのまま有効なので、引用符のエスケープを任せる。
const q = (s) => JSON.stringify(s);
const frontmatter = [
  '---',
  `title: ${q(values.title ?? '')}`,
  `description: ${q(values.description ?? '')}`,
  `pubDate: ${date}`,
  `tags: [${tags.map(q).join(', ')}]`,
  `draft: ${!values.publish}`,
  ...(values.external !== undefined ? [`externalUrl: ${q(values.external)}`] : []),
  '---',
];

// externalUrl の記事は本文が使われないので、本文は空にする。
const body = values.external !== undefined
  ? ''
  : [
      '',
      '書き出し。',
      '',
      '## 見出し',
      '',
      '本文。画像は同じディレクトリに置いて `![説明](./image.png)` で参照する。',
      '',
    ].join('\n');

mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, `${frontmatter.join('\n')}\n${body}`);
console.log(relative(root, file));
