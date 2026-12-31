---
title: "Minifier（Terser）は一体何をしているのか"
description: ""
pubDate: 2026-12-06
tags: ["Minifier"]
draft: true
---

# 目次

# Minification・Minify・Minifierの区別

はじめに、自分でもよくわかってなかった用語の整理をしてみます。

| 用語         | 意味                       |
| ------------ | -------------------------- |
| Minification | コードサイズを削減する処理 |
| Minify       | Minificationを行うこと     |
| Minifier     | Minificationを行うツール   |

# Minificationとは

[MDN - Minification](https://developer.mozilla.org/ja/docs/Glossary/Minification) によると、

> ミニファイ (Minification) とは、ブラウザーによるリソースの処理に影響を与えることなく、不要なデータや冗長なデータを削除する処理です。
>
> ミニファイには、コードコメント、空白、未使用コードの削除、変数名や関数名の短縮が含まれます。ミニファイはファイルサイズを削減することで、ウェブのパフォーマンスを向上させるために使用されます。一般的には、ビルド時に自動的に実行されます。
>
> ミニファイにより人間にとって読みにくいコードになるので、開発者ツールにはコードに空白を戻して少しでも読みやすくすることができる「整形」 機能があります。

とあります。  
つまり、 「原則としてプログラムの意味や実行時の挙動を維持したまま」、 「ファイルサイズを削ることで、Webのパフォーマンスを上げる」ことを目的とした変更です。  
パフォーマンスを上げる目的の詳細としては、

- ネットワークを介したデータ転送量の削減
- リソースのダウンロード時間の短縮
- ページの読み込み時間の短縮

があり、

- 可読性が低くデバッグしづらいコードになる

というデメリットを含むものになります。  
ただし、この可読性の低下は、人間にとっての読みやすさよりもコードサイズの削減を優先した結果であり、Minificationにおけるトレードオフと捉えることができます。

これらのMinificationを行う対象は、HTML, JavaScript, CSSなど、多岐にわたります。

この記事では、JavaScriptを対象としたMinificationを提示して、「どのようにコードサイズを削減しているのか」を掘り下げます。

# 代表的なMinifier

| Minifier名 | 実装言語 | 特徴 |
| --- | --- | --- |
| UglifyJS | JavaScript | 歴史の長いJavaScriptのMinifier。 |
| Terser | JavaScript | UglifyJSから派生しuglify-esをforkすることで生まれた。最適化のオプションが豊富。 |
| esbuild | Go | 処理速度を重視したビルドツール。Minificationだけでなく、バンドルやトランスパイルも行う。 |
| SWC | Rust | 高速なJavaScriptとTypeScriptのコンパイラ。設定インターフェースを提供。 |
| Oxc | Rust | JavaScript |

と、なっており、Minificationのみを主とするツールがある一方で、より広範な機能を持ちながらコンパイラのいち機能としてMinificationを提供しているものがあります。

ここからは、代表的なMinifierの一つであるTerserを取り上げ、その機能と効果を見ていきましょう。

# Terserについて

## Terserとは

- [Terser - 公式サイト](https://terser.org/?utm_source=chatgpt.com)
- [Terser - GitHub](https://github.com/terser/terser)

`Terser` はJavaScriptを対象としたMinifierです。  
uglify-esをforkすることで生まれ、JavaScriptで記載されています。2026年12月現在もアップデートが行われています。  
CLIやNode.js APIでの提供もあります。

## Terserの処理の流れ

まずはどのような処理の流れになっているか、ソースコードを見ながら確認します。（以降で参照するソースコードは2026/12/26時点の[5.51.4](https://github.com/terser/terser/releases/tag/v5.51.4)の[87d88e3](https://github.com/terser/terser/commit/bd270d079070403e398df8a3b6652de0ed4dcc20)をベースに話をしていきます。）

### エントリーポイント・全体の処理制御

https://github.com/terser/terser/blob/87d88e3/main.js  
上記の `minify()` がエントリーポイントになっており、  
https://github.com/terser/terser/blob/87d88e3/lib/minify.js  
が処理の制御を行っています。  
`minify()` は `files` 、 `options` 、 `_fs_modules` を引数に受け取り、 `minify_sync_or_async` に渡しながら順番に処理を行うように指示しています。 https://github.com/terser/terser/blob/87d88e3/lib/minify.js#L106 `minify_sync_or_async` はオプションとファイルを貰いつつ、それに従った指示を行うような処理がだーっと連なっています。コメントアウトでフェーズが書かれているように、下記のようなphaseに分かれています。

- Parse Phase
- Compress Phase
- Mangle Phase
- Format Phase

その後、結果をreturnしています。これが、Terserが行っている大きな処理の流れです。

## 各フェーズはどういった処理をしているか

簡単に、各処理を説明していきましょう。

### Parse Phase

ParseのPhaseは

- 字句解析（Lexical Analysis）
- 構文解析（Syntax Analysis）

の2つの処理で構成されます。  
両者の違いは

- 文字列を意味のある単位に分解すること
- 分けられた単位同士の構造的な関係を解析すること

です。

#### 字句解析

字句解析は、Tokenと呼ばれる最小の文法的な単位に分解します。  
例えば、

```javascript
const x = 1 + 2 * 3;
```

という文は、  
`const` `x` `=` `1` `+` `2` `*` `3` `;`  
といった単位に区切られます。

#### 構文解析

構文解析は字句解析によって区切られたトークンをプログラミング言語の文法に従って解析し、構造化を行う処理です。  
演算子の優先順位などを考慮し、どのような構造の式であるかを判断することで、グループ化を行い、ASTの構造として表現します。

これらParse Phaseで行われる分類と構造化は、後続のCompress、Mangle、Formatの各処理がプログラムの構造を文法的な意味を持つものと理解した上で操作をしていくために、ASTに変換していきます。  
下準備のようなものですね。

### Compress Phase

実際に最適化を行い、プログラムの実行時の振る舞いを維持しながら、より小さいコードで表現できる構造に圧縮していくフェーズです。

#### どのような最適化が行われるか

```javascript
const x = 1 + 2 * 3;
```

例えば上記のようなコードがあったとすると、コンパイル時に計算結果は確定できるため、単一のノードに置き換えます。

```javascript
const x = 7;
```

これは「定数畳み込み（Constant Folding）」と呼ばれる最適化です。このような最適化をASTに対して働かせ、より小さいコードにしていきます。

#### Compressの処理の流れ

CompressはASTを用いて最適化されます。  
主な処理は次の5つです。

- スコープ解析
  - `figure_out_scope()`
- 変数・最適化情報の解析と更新
  - `reset_opt_flags()` / `reduce_vars()`
- ASTの走査・変換
  - `transform()`
- ノードごとの最適化
  - `optimase()`
- 未使用宣言の除去
  - `drop_unused()`

上記を設定に応じて繰り返していきます。

##### スコープ解析（`figure_out_scope()`）

Parseフェーズでは、AST上のノードとして変数の宣言と参照が分類されましたが、「ある変数への参照が、どの宣言を参照しているか」の情報も最適化には必要です。

```javascript
const x = 100;

function calc() {
  const x = 10;
  return x * 2;
}
```

上記のようなコードの最適化には、`calc` 関数内にある2つの `x` の関係を解析する必要があります。

- スコープ階層の構築と変数・関数の宣言の収集
- 識別子の参照先の解決
- 特殊なスコープ・ループスコープ問題への対応

上記の処理によってスコープ解析を行い、変数の定義と参照の関係の解析を行い、必要な情報付与を行います。

##### 変数・最適化情報の解析と更新（`reset_opt_flags()` / `reduce_vars()`）

- スコープ解析によって付与された情報の初期化
- （必要であれば）変数に関するフロー解析を行う。

最適化は複数回実行されるため、その実行状態を初期化します。

```javascript
let x = 10;

if (condition) {
  x = 20;
}

console.log(x);
```

この場合、 `console.log(x);` 内の `x` を、事前に宣言され代入している `10` に、単純な置き換えを行うことはできません。  
この置き換えが行えるかどうかを調べるため、代入、条件分岐、ループ、参照など、各文法的な関係を調べる必要があります。

`reduce_vars()` はこの基本的なフロー解析のために、ASTを実行順序に沿って調べ、最適化に関する情報の付与を行います。  
これによって、変数が実行時にどのような値を取り得るか、どのように使用されるかを解析していきます。

##### ASTの走査・変換（`transform()`）

ここまでの処理によって得られた解析情報を利用し、実際にASTを変換していきます。  
ASTの各ノードと、それに付与されている情報を再帰的に辿りながら、ノードを変更・置換していきます。

##### ノードごとの最適化（`optimise()`）

`optimize()` 関数により、最適化処理を定義していきます。  
これらはASTノードの種類ごとに最適化処理を定義しています。

| ASTノード       | 対応する最適化             | 処理を行っている関数コード |
| --------------- | -------------------------- | -------------------------- |
| AST_Binary      | 二項演算・定数式の簡略化   |                            |
| AST_If          | if文の簡略化               |                            |
| AST_Conditional | 三項演算子の簡略化         |                            |
| AST_Call        | 関数呼び出し・インライン化 |                            |
| AST_Block       | 文の結合・不要な文の除去   |                            |

```javascript
function calc() {
  const x = 10;
  const unused = 99;

  return x * 2;
}
```

上記の `return x * 2;` に対しては2つ最適化を行うことで

```javascript
return 10 * 2;
```

このように、ここまで解析し保持していた情報を用いて、各ASTノードに最適化を適用していきます。

##### 未使用宣言の除去（`drop_unused()`）

`drop_unused()` は、スコープ内に存在する変数や関数が必要かどうかを解析し、不要な宣言を除去する処理です。

下記の3つの処理を主に行っています。

1. スコープ内で直接使用されている識別子を収集
2. 使用中の識別子の初期化式などを辿り、間接的な依存関係を収集
3. 使用されていない宣言などを除去

```javascript
function calc() {
  const x = 10;
  const y = x + 5;
  const unused = 99;

  return y;
}
```

`x` は `return` からの直接的な参照はありませんが、yの初期化式から参照されているため、直接・間接的な依存関係を見つけられます。  
一方で `unused` を宣言している式は依存関係がなく、除去可能であることがわかります。

トップレベルでのこういった未使用の宣言の除去は、`topLevel` 等の設定にも依存しています。

### Mangle Phase

Mangle Phaseでは、変数や関数名などを短い名前に置き換えます。Compressがプログラムの構造を最適化する処理であるのに対し、Mangleは主に識別子の名前を最適化する処理です。  
静的解析によって識別子の参照関係を把握した上で、最適化を行っています。

#### どのような変換が行われるか

```javascript
function funcName(unitPrice, quantity) {
  return unitPrice * quantity;
}
```

上記のような記述は、下記のように簡略できる識別子を特定し、変換されます。

```javascript
function funcName(a, b) {
  return a * b;
}
```

#### Mangleの処理の流れ

- スコープ解析
  - `figure_out_scope()`
- 文字の出現頻度の解析
  - `compute_char_frequency()`
- 識別子の短縮
  - `mangle_names()`
- プライベートプロパティ名の短縮
  - `mangle_private_properties()`
- 通常のプロパティ名の短縮
  - `mangle_properties()`

##### スコープ解析（`figure_out_scope()`）

`Compress` でも行ったスコープ解析を、再度行います。  
これは、CompressによってASTの構造や変数の参照関係が変更されている可能性があるため、改めてスコープ解析を行います。

```javascript
function outerFunc(outerValue) {
  function innerFunc(innerValue) {
    return outerValue + innerValue;
  }

  return innerFunc(10);
}
```

こういった関数のコードの変換が単純に行われると、スコープによって

```javascript
function outerFunc(a) {
  function b(a) {
    return a + a;
  }
  return b(10);
}
```

といった形になりますが、これは名前の衝突が起きてしまいます。

```javascript
function outerFunc(a) {
  function b(c) {
    return a + c;
  }
  return b(10);
}
```

上記のように名前の衝突を防ぐために、スコープ解析を行います。

##### 文字の出現頻度の解析（`compute_char_frequency()`）

`Terser` は識別子を単純に `a` `b` `c` といったアルファベット順の短縮に行うわけではなく、文字の出現頻度を解析し、短縮名に使用する文字の優先順位を決定しています。

1. 文字の出現頻度を初期化
2. ASTを一時的に文字列として出力
3. 出力される文字の出現頻度を集計
4. 短縮対象となり得る識別子などの文字の出現頻度を差し引いていく
5. 出現頻度に応じて文字をソートする

###### 識別子の生成

`Terser` はデフォルトで [base54](https://github.com/terser/terser/blob/87d88e3/lib/scope.js#L1063-L1109) という識別子生成機の関数を用意し、使用しています。

文字の出現頻度と、指定された文字列の構成で、識別子が順に生成されていきます。

##### 識別子の短縮（`mangle_names()`）

`mangle_names()` 関数では、実際に各識別子に新しい名前を割り当てていきます。

1. 短縮対象となる識別子の収集
2. 短縮可能かどうかの判定
3. 名前の衝突を回避した新しい識別子の割り当て

###### 短縮対象となる識別子の収集

ASTを走査し、各スコープが持つ識別子情報を収集します。

###### 短縮可能かどうかの判定

コードの性質を考慮しながら、様々な制約によって短縮できるのかどうかを判定します。

###### 名前の衝突を回避した新しい識別子の割り当て

外部からのスコープ参照や、衝突しないかを確認しながら、短縮された識別子を割り当てていきます。

##### プライベートプロパティ名の短縮（`mangle_private_properties()`）

JavaScriptのClassが持つ `#` から始まるプライベート変数やメソッドも短縮対象となるため、元の名前と短縮後の名前の対応を管理しながら、AST上のプロパティ名を変更していきます。

##### 通常のプロパティ名の短縮（`mangle_properties()`）

```javascript
const user = {
  userName: "John",
};
```

上記のようなオブジェクトのプロパティ名も短縮可能であれば短縮を行います。

```javascript
const user = {
  a: "John",
};
```

この短縮は、下記の2段階で実行されます。

1. 短縮対象となるプロパティ名の収集
2. ASTのプロパティ名の変換

同じプロパティ名に対して一貫した短縮名を使用するためにキャッシュが利用されます。

ただし、プロパティ名の短縮は、安全性を確保することが、変数やメソッド名よりも難しいです。

```javascript
const user = {
  userName: "John",
};

const key = getKeyFromOuter();

console.log(user[key]);
```

こういったkeyの値を外部から受け取ってプロパティ名として指定する場合は、整合性の問題から安全性を担保することが難しくなっています。

公式ドキュメント（[CLI Usage | Terser - CLI mangling property names (--mangle-props)](https://terser.org/docs/cli-usage/#cli-mangling-property-names---mangle-props)）にも、

> THIS WILL BREAK YOUR CODE. A good rule of thumb is not to use this unless you know exactly what you're doing and how this works and read this section until the end.

と注意を促す記載があり、通常のプロパティ名の短縮はデフォルトで無効になっています。

### Format Phase

Format Phaseでは、ここまでのフェーズによって生成・最適化されたASTから、JavaScriptのソースコードを再生成するフェーズです。  
JavaScriptの文法や実行時の振る舞いを維持しながら、不要な空白、改行、括弧などを省略しながら、リテラルの表記も最適化していきます。

#### Formatの処理の流れ

CompressとMangle各処理が済んだASTに対して、下記のような処理が行われます。

- 出力ストリームの生成
  - `OutputStream()`
- ASTの走査・コード生成
  - `AST_Node.print()`
- 生成されたコードの取得
  - `OutputStream.get()`

[処理制御のコード](https://github.com/terser/terser/blob/87d88e3/lib/minify.js#L282-L363)は色々やってますが、非常にシンプルな構成です。

#### 出力ストリームの生成（`OutputStream()`）

`OutputStream()` 関数はJavaScriptのコードを生成するための状態と走査を管理するオブジェクトの生成を行います。  
現在の出力行、列、位置、インデントの深さ等の情報を管理しながら、出力先や空白、改行等の操作を行い、文字列の出力を要求できるようにします。

#### ASTの走査・コード生成（`AST_Node.print()`）

`print()` 関数は、ノードの種類ごとのコード生成処理を定義した `DEFPRINT()` によってコードの生成を行います。

```javascript
function DEFPRINT(nodetype, generator) {
  nodetype.DEFMETHOD("_codegen", generator);
}
```

`_codegen()` の定義をそれぞれのASTノードに対して行い、文法に沿ったコード生成を行います。  
この際に、`Mangle` で割り当てられた短縮名の出力も行っています。

この `print()` は4つの関数を各ASTノードに対して実行します。

- `need_parens()`
  - 括弧の必要性の判定
- `_codegen()`
  - ノードの種類に応じたコードの生成
- `OutputStream.print()`
  - 空白・セミコロン・改行などを制御し、文字列を蓄積
- `add_source_map()`
  - 必要に応じてソースマップの情報を記録する

#### 生成されたコードの取得（`OutputStream.get()`）

# 参考

- [MDN - Minification](https://developer.mozilla.org/ja/docs/Glossary/Minification)
- [esbuild - API - Minify](https://esbuild.github.io/api/#minify)
