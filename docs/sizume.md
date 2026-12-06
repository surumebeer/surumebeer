# sizu.me の記事をブログに載せる

sizu.me に書いた記事を、このブログの記事一覧・タグページに並べる手順。
本文は sizu.me にあるまま、ブログ側からはリンクするだけ。

## 手順

### 1. 記事ファイルを作る

```bash
npm run new -- <slug> \
  --title "記事のタイトル" \
  --date 2026-11-20 \
  --tags "タグ1,タグ2" \
  --description "一覧に出る一文" \
  --external https://sizu.me/xxxx/posts/yyyy \
  --publish
```

| オプション | 内容 |
|------------|------|
| `<slug>` | ファイル名。英小文字・数字・ハイフンのみ（例: `night-run`）。外部記事なので URL には出ないが、ファイルを見分ける名前になる |
| `--title` | sizu.me の記事タイトル |
| `--date` | sizu.me に投稿した日。省略すると今日になる |
| `--tags` | カンマ区切り。既存のタグに綴りを合わせる（下記） |
| `--description` | 一覧に出る説明。省略可 |
| `--external` | sizu.me の記事 URL（`http(s)://` から始まる絶対 URL） |
| `--publish` | `draft: false` で作る。外部記事は本文を書かないので、最初から付けてよい |

`src/content/articles/YYYY/MM/DD/<slug>.md` ができ、そのパスが表示される。
中身は frontmatter だけ（本文は使われないので空）。

```yaml
---
title: "記事のタイトル"
description: "一覧に出る一文"
pubDate: 2026-11-20
tags: ["タグ1", "タグ2"]
draft: false
externalUrl: "https://sizu.me/xxxx/posts/yyyy"
---
```

既存のタグの確認:

```bash
grep -rh '^tags:' src/content/articles | sort | uniq -c
```

### 2. 確認する

```bash
npm run dev    # http://localhost:4321/articles/ で一覧に出ているか見る
npm run build  # 日付や URL の誤りがあればここで失敗する
```

### 3. コミットして main に push する

push すると GitHub Actions がビルドしてデプロイする。

## サイト上での見え方

- `/articles/` とタグページに、普通の記事と同じく日付順で並ぶ
- タイトルのリンク先は sizu.me の URL。タイトルに `↗`、日付の横に「sizu.me で読む」が付く
- ブログ内に詳細ページは作られない（`/articles/YYYY/MM/DD/<slug>/` は存在しない）

## 注意

- `--date` を間違えたら、ファイルを消して作り直すのが簡単。ファイルを手で動かす場合は
  `YYYY/MM/DD` のディレクトリと `pubDate` を必ず一致させる（ずれているとビルドが失敗する）
- `--publish` を付け忘れると `draft: true` になり、本番には出ない。その場合は
  ファイルの `draft: true` を `false` に書き換える
- 同じ日に同じ slug のファイルがあるとエラーで止まる（上書きはしない）
