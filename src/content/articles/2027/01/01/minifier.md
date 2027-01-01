---
title: "Minifier（Terser）は一体何をしているのか"
description: "Minifierに関する調査"
pubDate: 2027-01-01
tags: ["Minifier"]
draft: false
---

# Minification・Minify・Minifierの区別

はじめに、自分でも区別が曖昧だった用語を整理してみます。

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
つまり、「原則としてプログラムの意味や実行時の挙動を維持したまま」、「ファイルサイズを削ることで、Webのパフォーマンスを上げる」ことを目的とした変更です。  
ファイルサイズが削れると、ネットワークを介して転送するデータが減り、ページの読み込み時間の短縮につながります。  
一方で、変数名が短くなったり改行が省かれたりすると、コードの可読性が下がり、デバッグにも手間がかかるようになります。 
ただし、この可読性の低下は、人間にとっての読みやすさよりもコードサイズの削減を優先した結果であり、Minificationにおけるトレードオフと捉えることができます。

これらのMinificationを行う対象は、HTML、JavaScript、CSSなど、多岐にわたります。

この記事では、JavaScriptを対象としたMinificationを用いて、「どのようにコードサイズを削減しているのか」を掘り下げます。

# 代表的なMinifier

| Minifier名 | 実装言語 | 特徴 |
| --- | --- | --- |
| UglifyJS | JavaScript | 歴史の長いJavaScriptのMinifier。 |
| Terser | JavaScript | UglifyJSから派生したuglify-esをforkすることで生まれた。最適化のオプションが豊富。 |
| esbuild | Go | 処理速度を重視したビルドツール。Minificationだけでなく、バンドルやトランスパイルも行う。 |
| SWC | Rust | 高速なJavaScriptとTypeScriptのコンパイラで、Minificationにも対応。 |
| Oxc | Rust | JavaScriptとTypeScript向けの高速なツールチェーン。パーサー、トランスフォーマー、Minifierなどを提供。 |

となっており、Minificationのみを主とするツールがある一方で、より広範な機能を持ちながらコンパイラのいち機能としてMinificationを提供しているものがあります。

ここからは、代表的なMinifierの一つであるTerserを取り上げ、その機能と効果を見ていきましょう。

# Terserについて

## Terserとは

- [Terser - 公式サイト](https://terser.org/)
- [Terser - GitHub](https://github.com/terser/terser)

TerserはJavaScriptで実装されたMinifierです。    
CLIやNode.js APIでの提供もあります。  
（以降で参照するソースコードは2027/01/01時点の最新コミット[bd270d0](https://github.com/terser/terser/commit/bd270d079070403e398df8a3b6652de0ed4dcc20)をベースに話をしていきます。）

## ミニファイ前後の比較

まずは、商品の合計金額を計算する関数を例に、Terserを通すとコードがどう変わるか見てみましょう。

### ミニファイ前

```javascript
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

### ミニファイ後（Terser 5.51.4）

```javascript
function calculateTotalPrice(c,l){const e=c*l;return e>=1e4?.95*e*1.1:1.1*e}console.log(calculateTotalPrice(1200,10));
```

使われていない `secondsPerHour` と、実行されることのない `if (false)` のブロックが消えています。  
また、引数の `price` と `quantity` は `c` と `l` に短くなりました。  
どちらを実行してもこの例で表示される金額は同じで、ファイルサイズは396バイトから118バイトに削減されました。

## Terserの処理の流れ

まずはどのような処理の流れになっているか、ソースコードを見ながら確認します。

### エントリーポイント・全体の処理制御

[`main.js`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/main.js) の `minify()` がエントリーポイントになっており、[`lib/minify.js`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/minify.js) が処理の制御を行っています。  
`minify()` は `files` 、 `options` 、 `_fs_module` を引数に受け取り、 `minify_sync_or_async` に渡しながら順番に処理を行うように指示しています。  
[`minify_sync_or_async`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/minify.js#L106) はオプションとファイルを貰いつつ、それに従った指示を行うような処理がだーっと連なっています。ソースコードのコメントを見ると、次のフェーズに分かれています。

- Parseフェーズ
- Compressフェーズ
- Mangleフェーズ
- Formatフェーズ

その後、結果をreturnしています。これが、Terserが行っている大きな処理の流れです。

## 各フェーズはどういった処理をしているか

簡単に、各処理を説明していきましょう。

### Parseフェーズ

Parseフェーズは

- 字句解析（Lexical Analysis）
  - 文字列を意味のある単位に分解すること
- 構文解析（Syntax Analysis）
  - 分けられた単位同士の構造的な関係を解析すること

の2つの処理で構成されます。  

#### 字句解析

字句解析は、ソースコードを「トークン」と呼ばれる最小の単位に分解します。  
例えば、

```javascript
const x = 1 + 2 * 3;
```

という文は、  
`const` `x` `=` `1` `+` `2` `*` `3` `;`  
といった単位に区切られます。

#### 構文解析

構文解析は字句解析によって区切られたトークンをプログラミング言語の文法に従って解析し、抽象構文木（AST）による構造化を行う処理です。  
演算子の優先順位などを考慮し、どのような構造の式であるかを判断することで、グループ化を行い、ASTの構造として表現します。  
先ほどの例では、掛け算が足し算より優先されるので、`1 + 2 * 3` は「`1` と `2 * 3` の和」という構造として解釈されます。

このように、Parseフェーズではソースコードをトークンに分け、ASTに変換します。  
後続のCompress、Mangle、Formatの各フェーズが、プログラムの構造を踏まえて操作できるようにするための下準備のようなものです。

### Compressフェーズ

実際に最適化を行い、プログラムの実行時の振る舞いを維持しながら、より小さいコードで表現できる構造に圧縮していくフェーズです。

#### どのような最適化が行われるか

```javascript
const x = 1 + 2 * 3;
```

例えば上記のようなコードでは、右辺の計算結果はコンパイル時に確定できるため、単一のノードに置き換えます。

```javascript
const x = 7;
```

これは「定数畳み込み（Constant Folding）」と呼ばれる最適化です。このような最適化をASTに対して働かせ、より小さいコードにしていきます。

#### Compressの処理の流れ

CompressフェーズでASTを最適化する主な処理は、次の5つです。

- スコープ解析
  - `figure_out_scope()`
- 変数・最適化情報の解析と更新
  - `reset_opt_flags()` / `reduce_vars()`
- ASTの走査・変換
  - `transform()`
  - 走査の途中で、次の処理を呼び出す
    - ノードごとの最適化
      - `optimize()`
    - 未使用宣言の除去
      - `drop_unused()`

上記を設定に応じて繰り返していきます（デフォルトは1回）。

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
こうした関係を調べるのがスコープ解析です。

- スコープ階層の構築と変数・関数の宣言の収集
- 識別子の参照先の解決
- ループなどで生じるブロックスコープの処理

ここで各参照と宣言を結びつけておくと、同じ名前の変数も区別して最適化できます。

##### 変数・最適化情報の解析と更新（`reset_opt_flags()` / `reduce_vars()`）

- 前の走査で使った最適化用のフラグの初期化
- 必要に応じた変数のフロー解析

最適化を複数回行う場合は、各回で改めてASTを調べられるようにします。

```javascript
let x = 10;

if (condition) {
  x = 20;
}

console.log(x);
```

この場合、`condition` が真なら `x` の値は `20` になります。  
`console.log(x);` 内の `x` を、事前に宣言され代入している `10` に、単純な置き換えを行うことはできません。  

この置き換えが行えるかどうかを調べるため、代入、条件分岐、ループ、参照など、各文法的な関係を調べる必要があります。

`reduce_vars()` はこの基本的なフロー解析のために、ASTを実行順序に沿って調べ、最適化に関する情報の付与を行います。  
これによって、変数が実行時にどのような値を取り得るか、どのように使用されるかを解析していきます。

##### ASTの走査・変換（`transform()`）

ここまでの処理によって得られた解析情報を利用し、実際にASTを変換していきます。  
ASTの各ノードを再帰的にたどり、ここまでの解析で得た情報をもとにノードを変更したり置き換えたりしていきます。

##### ノードごとの最適化（`optimize()`）

`optimize()` は、ASTノードの種類ごとに定義された最適化処理を実行します。

| ASTノード       | 対応する最適化             | Terserの実装 |
| --------------- | -------------------------- | -------------------------- |
| AST_Binary      | 二項演算・定数式の簡略化   | [`def_optimize(AST_Binary, …)`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L2256)、[定数式の評価](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L2933-L2937) |
| AST_If          | if文の簡略化               | [`def_optimize(AST_If, …)`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L1099)、[条件の評価と分岐の簡略化](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L1107-L1120) |
| AST_Conditional | 三項演算子の簡略化         | [`def_optimize(AST_Conditional, …)`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L3230)、[条件に応じた式の選択](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L3239-L3246) |
| AST_Call        | 関数呼び出し・インライン化 | [`def_optimize(AST_Call, …)`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L1693)、[`inline_into_call()`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L2021) |
| AST_Block       | 文の結合・不要な文の除去   | [`def_optimize(AST_Block, …)`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L703)、[`tighten_body()`](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/compress/index.js#L704) |

```javascript
function calc() {
  const x = 10;
  const unused = 99;

  return x * 2;
}
```

この例では、`x` の値が `10` と分かっているので、まず `return x * 2;` の `x` を `10` に置き換えられます。

```javascript
return 10 * 2;
```

すると返す式が定数だけになり、先ほどの定数畳み込みを適用できます。  
`10 * 2` をあらかじめ計算して、次の形に書き換えます。

```javascript
return 20;
```

##### 未使用宣言の除去（`drop_unused()`）

`drop_unused()` は、スコープ内に存在する変数や関数が必要かどうかを解析し、不要な宣言を除去する処理です。

下記の3つの処理を主に行っています。

1. スコープ内で直接使用されている識別子を収集
2. 使用中の識別子の初期化式などをたどり、間接的な依存関係を特定・収集
3. 使用されていない宣言などを除去

```javascript
function calc() {
  const x = 10;
  const y = x + 5;
  const unused = 99;

  return y;
}
```

`return` が直接参照するのは `y` だけですが、その初期化式をたどると `x` も使われています。  
つまり、`x` も間接的に使われています。
一方で `unused` はどこからも参照されず、初期化式にも副作用がないため、除去可能であることがわかります。
（実際には値の置き換えと定数畳み込みも働くため、最終的には `return 15` になります。）

トップレベルでのこういった未使用の宣言の除去は、`toplevel` 等の設定にも依存しています。

### Mangleフェーズ

Mangleフェーズでは、変数や関数名などを短い名前に置き換えます。Compressフェーズがプログラムの構造を最適化する処理であるのに対し、Mangleフェーズは主に識別子の名前を最適化する処理です。  
静的解析によって識別子の参照関係を把握した上で、最適化を行っています。

#### どのような変換が行われるか

```javascript
function funcName(unitPrice, quantity) {
  return unitPrice * quantity;
}
```

上記のような記述は、下記のように簡略できる識別子を特定して名前を変換します。  
例えば、引数の宣言と参照を対応させたまま、`unitPrice` を `a`、`quantity` を `b` に短縮できます。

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
- 通常のプロパティ名の短縮（有効にした場合）
  - `mangle_properties()`

##### スコープ解析（`figure_out_scope()`）

Compressフェーズでも行ったスコープ解析を、再度行います。  
これは、CompressフェーズによってASTの構造や変数の参照関係が変更されている可能性があるため、Mangleフェーズでは変換後のASTでもう一度スコープを解析します。

```javascript
function outerFunc(outerValue) {
  function innerFunc(innerValue) {
    return outerValue + innerValue;
  }

  return innerFunc(10);
}
```

例えば、スコープを考慮せずに `outerValue` と `innerValue` をどちらも `a` に短縮すると、どうなるでしょうか。 

```javascript
function outerFunc(a) {
  function b(a) {
    return a + a;
  }
  return b(10);
}
```

といった形になりますが、`return a + a;` の両方の `a` が内側の引数を指しており、名前の衝突が起きてしまっています。    
元の参照関係を保つには、この2つの引数に別々の名前を割り当てる必要があります。

```javascript
function outerFunc(a) {
  function b(c) {
    return a + c;
  }
  return b(10);
}
```

上記のような記述なら、スコープ解析の結果をもとに、外側の引数には `a`、内側の引数には `c` と異なる名前を割り当てることで、名前の衝突を防げます。

##### 文字の出現頻度の解析（`compute_char_frequency()`）

Terserは、単純に `a` `b` `c` といったアルファベット順の短縮を行うとは限りません。  
下記のような手順で、文字の出現頻度を解析し、短縮名に使用する文字の優先順位を決定しています。

1. 文字ごとの出現頻度を初期化
2. ASTを一時的に文字列として出力しながら、短縮対象の識別子などに含まれる文字の出現回数を差し引く
3. 出力全体に含まれる文字の出現回数を加える
4. 出現頻度に応じて文字をソートする

###### 識別子の生成

Terserはデフォルトで [base54](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/scope.js#L1063-L1109) という識別子生成器を用意し、使用しています。

出現頻度をもとに決めた文字の順序を使って、短縮名の候補を順に生成します。

##### 識別子の短縮（`mangle_names()`）

`mangle_names()` は、実際に各識別子に新しい名前を割り当てていきます。

1. 短縮対象となる識別子の収集
2. 短縮可能かどうかの判定
3. 名前の衝突を回避した新しい識別子の割り当て

###### 短縮対象となる識別子の収集

ASTを走査し、各スコープが持つ識別子情報を収集します。

###### 短縮可能かどうかの判定

コードの性質や制約を考慮しながら、それぞれの識別子を短縮できるのかどうかを判定します。

###### 名前の衝突を回避した新しい識別子の割り当て

外部からのスコープ参照や、名前が衝突しないかを確認しながら、短縮された識別子を割り当てていきます。

##### プライベートプロパティ名の短縮（`mangle_private_properties()`）

JavaScriptのクラスが持つ `#` から始まるプライベートフィールドやメソッドも短縮の対象です。  
元の名前と短縮後の名前の対応を管理しながら、AST上のプロパティ名を変更していきます。

##### 通常のプロパティ名の短縮（`mangle_properties()`）

```javascript
const user = {
  userName: "John",
};
```

この例では、オブジェクトのプロパティ名 `userName` を短縮できる場合、次のように `a` に置き換えることができます。

```javascript
const user = {
  a: "John",
};
```

プロパティ名の短縮は、次の2段階で行います。  

1. 短縮対象となるプロパティ名の収集
2. ASTのプロパティ名の変換

同じプロパティ名に対して一貫した短縮名を使用するために、キャッシュが利用されます。

ただし、通常のプロパティ名はローカル変数名に比べて、安全に短縮できるかどうかの判断が難しくなります。  

```javascript
const user = {
  userName: "John",
};

const key = getKeyFromOuter();

console.log(user[key]);
```

こういった `key` の値を外部から受け取ってプロパティ名として指定する場合は、整合性の問題から安全性を担保することが難しくなっています。

公式ドキュメント（[CLI Usage | Terser - CLI mangling property names (--mangle-props)](https://terser.org/docs/cli-usage/#cli-mangling-property-names---mangle-props)）にも、

> THIS WILL BREAK YOUR CODE. A good rule of thumb is not to use this unless you know exactly what you're doing and how this works and read this section until the end.

と注意を促す記載があり、通常のプロパティ名の短縮はデフォルトで無効になっています。

### Formatフェーズ

Formatフェーズは、ここまでのフェーズによって生成・最適化されたASTから、JavaScriptのソースコードを再生成するフェーズです。  
JavaScriptの文法に従い、実行時の振る舞いを維持しながら、不要な空白、改行、括弧などを省略、リテラルの表記も最適化していきます。

#### Formatの処理の流れ

CompressフェーズとMangleフェーズの処理が済んだASTに対して、下記のような処理が行われます。

- 出力ストリームの生成
  - `OutputStream()`
- ASTの走査・コード生成
  - `toplevel.print(stream)`
- 生成されたコードの取得
  - `stream.get()`

処理全体の流れは、[`lib/minify.js` の該当箇所](https://github.com/terser/terser/blob/bd270d079070403e398df8a3b6652de0ed4dcc20/lib/minify.js#L282-L363)で確認できます。

#### 出力ストリームの生成（`OutputStream()`）

`OutputStream()` 関数は、出力位置などの状態を管理する出力ストリーム `stream` を生成します。  
このオブジェクトは、現在の出力位置（行、列）、インデントの深さ等の情報を管理しながら、出力先や空白、改行等の操作を行い、文字列の出力を要求できるようにします。

#### ASTの走査・コード生成（`toplevel.print(stream)`）

`print()` 関数は、`DEFPRINT()` がノードの種類ごとに登録した `_codegen()` を呼び出してコードを生成します。

```javascript
function DEFPRINT(nodetype, generator) {
  nodetype.DEFMETHOD("_codegen", generator);
}
```

`DEFPRINT()` は、各ノードの種類に対応するコード生成処理を `_codegen()` として定義します。  
コードを出力する際には、Mangleフェーズで割り当てた短縮名を使います。

このコード生成に関わる主な処理は次の4つです。

- `needs_parens()`
  - 括弧の必要性の判定
- `_codegen()`
  - ノードの種類に応じたコードの生成
- `stream.print(...)`
  - 空白・セミコロン・改行などを制御し、文字列を蓄積
- `add_source_map()`
  - 必要に応じてソースマップの情報を記録

#### 生成されたコードの取得（`stream.get()`）

AST全体の走査が終わると、出力ストリームに蓄積したコードをひとつの文字列として取り出します。  
この文字列が、最終的な圧縮後のJavaScriptです。

# まとめ

処理を見ていくことで、パフォーマンスのために行っていた「最適化」というものが、Terserにおいては、JavaScriptをASTに変換し、各段階で式の構造や変数の参照関係を確かめながら、式を簡略化したり、変数名を短くしたりを重ねていることがわかりました。  
普段身近に使っているツールでしたが、処理の流れを追うのはとても興味深かったです。

# 参考

- [MDN - Minification](https://developer.mozilla.org/ja/docs/Glossary/Minification)
- [esbuild - API - Minify](https://esbuild.github.io/api/#minify)
