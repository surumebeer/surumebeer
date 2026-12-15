---
title: "Minifier（Terser）は一体何をしているのか"
description: ""
pubDate: 2026-12-06
tags: ["Minifier"]
draft: true
---

# 目次

# Minification・Minify・Minifierの区別

はじめに用語の整理を提示しておきます。  

| 用語 | 意味 | 
| --- | --- | 
| Minification | コードサイズを削減する処理 |
| Minify | Minificationを行うこと |
| Minifier | Minificationを行うツール | 

という違いを持って、以後説明していきます。

# Minificationとは

[MDN - Minification](https://developer.mozilla.org/ja/docs/Glossary/Minification) によると、

> ミニファイ (Minification) とは、ブラウザーによるリソースの処理に影響を与えることなく、不要なデータや冗長なデータを削除する処理です。
> 
> ミニファイには、コードコメント、空白、未使用コードの削除、変数名や関数名の短縮が含まれます。ミニファイはファイルサイズを削減することで、ウェブのパフォーマンスを向上させるために使用されます。一般的には、ビルド時に自動的に実行されます。
> 
> ミニファイにより人間にとって読みにくいコードになるので、開発者ツールにはコードに空白を戻して少しでも読みやすくすることができる「整形」 機能があります。

とあります。  
つまり、

- 原則としてプログラムの意味や実行時の挙動を維持したまま

変更を行い、

- ファイルサイズを削ることでWebのパフォーマンスを上げる
  - ネットワークを介したデータ転送量の削減
  - リソースのダウンロード時間の短縮
  - ページの読み込み時間の短縮

ことを目的とした変更で、その一方で

- 可読性の低くデバッグしづらいコードになる

というデメリットを含むものになります。  
ただし、この可読性の低下は、人間にとっての読みやすさよりもコードサイズの削減を優先した結果であり、Minificationにおけるトレードオフと捉えることができます。

これらのMinificationを行う対象は、HTML, JavaScript, CSSなど、多岐に渡ります。  

この記事では、JavaScriptを対象としたMinificationを提示して、「どのようにコードサイズを削減しているのか」を掘り下げます。

# 代表的なMinifier

| Minfier名 | 実装言語 | 特徴 |
| --- | --- | --- |
| UgilifyJS | JavaScript | 歴史の長いJavaScriptのMinifier。 |
| Terser | JavaScript | UglifyJSから派生しuglify-esをforkすることで生まれた。豊富な最適化オプス音 |
| esbuild | Go | 処理速度を重視したビルドツール。Mifinicationだけなくバンドルやトランスパイラも行う |
| SWC | Rust | 高速なJavaScriptとTypeScriptのコンパイラ。設定インターフェースを提供。 |
| Oxc | Rust | JavScript | 

と、なっておりMinificationのみを主とするツールがある一方で、より広範な機能を持ちながらコンパイラのいち機能としてMinificationを提供しているものがあります。  

この記事では、代表的な `Terser` を対象に、どういった効果と機能があるかを掘り下げていきます。

# Terserについて

## Terserとは

- [Terser - 公式サイト](https://terser.org/?utm_source=chatgpt.com)
- [Terser - GitHub](https://github.com/terser/terser)

`Terser` を取り上げることになったわけですが、TerserはJavaScriptを対象としたMinifierです。  
uglify-esをforkすることで生まれ、JavaScriptで記載されています。2026年12月現在もアップデートが行われています。  
CLIやNode.js APIでの提供もあります。

## Terserが持つ設定

[Terser - Options](https://terser.org/docs/options/)


## Terserの機能は標準的か

Terserが持つ設定の中でも、コードサイズの削減に直接関わるものとして、主に以下の3つが挙げられます。

- Compress
  - コードの最適化
- Mangle
  - 識別子の短縮
- Format
  - コンパクトなコードの生成

これらはTerser固有の機能ではなく、esbuildやSWC、Oxcなど、他のMinifierにも共通して見られる機能です。
もちろん、具体的な設定や最適化の範囲、その実現方法などは各Minifierによって異なります。
本記事では、これらの共通する機能について、Terserの設定と実装を参照しながら掘り下げていきます。

# Terserはどういった変更を行うか

### 変更前のコード例

下記のようなコードを書いたとします。

```JavaScript
function calculateTotalPrice(price, quantity) {
  const taxRate = 0.1;
  const discountRate = 0.05;
  const secondsPerHour = 60 * 60;

  const subtotal = price * quantity;

  if (false) {
    console.log("Debug mode");
  }

  if (subtotal >= 10000) {
    return subtotal * (1 - discountRate) * (1 + taxRate);
  }

  return subtotal * (1 + taxRate);
}

console.log(calculateTotalPrice(1200, 10));
```

```JavaScript


```

# Minifierはどのように最適化するか

列挙されたものがどのように変わっているかの提示

# まとめ

# 参考

- [MDN - Minfication](https://developer.mozilla.org/ja/docs/Glossary/Minification)
- [esbuild - API - Minify](https://esbuild.github.io/api/#minify)


