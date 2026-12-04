---
name: create-article
description: このリポジトリ（Astro 7 のブログ）に記事の空テンプレートを作る。「記事を書きたい」「〜という記事の雛形を作って」「新しい記事を追加」といった依頼で使う。main から専用ブランチを切り、src/content/articles/YYYY/MM/DD/{slug}.md を frontmatter だけの状態で生成する。
---

# create-article

`src/content/articles/{YYYY}/{MM}/{DD}/{slug}.md` に、**frontmatter だけの空の記事**を作る。
本文は書かない。ユーザーがこれから書くための足場を用意するだけ。

このパスがそのまま URL になる。

```
src/content/articles/2026/09/06/hello-astro.md
  ->  /articles/2026/09/06/hello-astro/
```

## 1. 引数を確定する

| 項目 | 決め方 |
|------|--------|
| slug | ユーザーが指示した文字列。URL になるので ASCII 小文字の kebab-case に落とす（空白・`_` は `-`、記号は除去）。日本語を指示された場合は英語の slug 案を出して確認する。正規化した結果が空文字になったら、そのままでは作らず候補を出して確認する |
| 日付 | 指示がなければ**今日**（`date +%F` で取る）。指示があれば `YYYY-MM-DD` に正規化する |
| title | 指示された題名。なければ slug を人間可読にしたもの。日本語で構わない |
| description | 一覧・meta に出る 1 文。決まっていなければ空にせず、仮の 1 文を置いてユーザーに直してもらう |
| tags | 指示がなければ `[]` のまま。ユーザーが挙げたときだけ入れる |
| draft | 既定は `true`（本文が空のまま本番に出さないため）。「すぐ公開」と言われたら `false` |

## 2. 作業ブランチを切る

ファイルを作る前に、`main` から専用ブランチを切って checkout する。

```bash
git switch main && git pull --ff-only
git switch -c create/aritcles/<YYYY-MM-DD>/<slug>
```

ブランチ名は `create/aritcles/<公開日>/<slug>`（例: `create/aritcles/2026-09-07/hello-astro`）。
日付と slug は手順 1 で確定したものをそのまま使う。

- 作業ツリーが汚れている場合は勝手に stash せず、ユーザーに確認する。
- 既に `main` 以外の作業ブランチにいて、そこで書きたいと言われているなら切らずに進める。

## 3. ファイルを作る

```bash
mkdir -p src/content/articles/<YYYY>/<MM>/<DD>
```

`templates/article.md` を雛形として `<slug>.md` に置き、以下を置換する。

- `__TITLE__` / `__DESCRIPTION__` / `__PUBDATE__`
- `tags` / `draft` は指示があったときだけ書き換える

**値は YAML として安全な形で書く。** タイトルや description に `:` `#` `[` `{` `&` `*`
引用符・改行などが入ると、素の置換では YAML が壊れる。迷ったらシングルクォートで囲み、
値の中のシングルクォートは `''` に二重化する（`It's` → `'It''s'`）。改行は含めない。
タグも同じで、`templates/article.md` にならい `tags: ['Astro', 'TypeScript']` の形で書く。

注意点:

- **月・日は 2 桁ゼロ埋め**。`2026/9/6` は `parseArticlePath()` の正規表現に落ちてビルドが止まる。
- `pubDate` はディレクトリの日付と**必ず一致**させる。食い違うと
  `validateArticlePath()`（`src/lib/article-utils.ts`）がビルドを失敗させる。
- `pubDate` / `updatedDate` は**時刻を書かない**。`2026-09-06T10:00:00+09:00` はスキーマが弾く。
- 同じパスに既にファイルがあれば**上書きしない**。ユーザーに伝えて指示を仰ぐ。
- 存在しない日付（`2026/02/30` など）も弾かれる。

## 4. タグを入れる場合

タグは独立したコレクションではなく frontmatter から集約される（`src/lib/tags.ts`）。

- 既存の表記に合わせる。`grep -rh -A20 '^---$' src/content/articles --include='*.md' | grep 'tags:'`
  のように frontmatter を見て今使われている綴りを確認する
  （`grep '^tags:'` だけだと複数行で書かれたタグを取りこぼす）。
- 大文字小文字・空白・`_`・`-` の違いは同じタグに畳まれ、**最初に見つかった綴りが表示**に使われる。
- 別物のタグが同じ slug に衝突すると `groupByTag()` がビルド時に例外を投げる。その場合は改名する。
  ただし `draft: true` の記事は本番ビルドでは集約前に除外されるので、衝突が表面化するのは
  `draft: false` にした時点。下書きのうちにタグの綴りを既存に合わせておく。

## 5. 確認して報告する

1. `npm run check` と `npm run build` を実行する。
   `build` は `validateArticlePath()` を通るので、パスと `pubDate` の食い違いはここで出る。
   `draft: true` の記事は本番ビルドから除外されるため、一覧には出ない（それが正しい）。
2. 下書きの見え方を確認したいと言われたら `npm run dev` を案内する（dev では draft も表示される）。
3. 作成したブランチ名とファイルパス、公開時に必要な作業（本文を書く・`draft` を `false` にする）を
   1〜2 行で伝える。コミット・push はユーザーに言われるまで行わない。
