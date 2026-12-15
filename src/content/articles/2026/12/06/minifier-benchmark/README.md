# Minifier Benchmark Environment

このディレクトリは、Terserを使用したJavaScriptのminification（ミニファイ）をテストするための環境です。

## セットアップ

### 依存関係のインストール

```bash
npm install
```

## ファイル構成

- `input.js` - テスト用のサンプルJavaScriptコード
- `minify.js` - 単一のminification処理を実行するスクリプト
- `test.js` - 複数のminification設定でテストを実行するスクリプト
- `output.js` - minify.jsの実行結果（自動生成）

## 使用方法

### 基本的なminification実行

```bash
npm run minify
```

このコマンドは、`input.js`を読み込み、Terserを使用してminifyし、以下の結果を表示します：
- 元のコードサイズ
- minifyされたコードサイズ
- 削減率
- 元のコード
- minifyされたコード
- `output.js`に結果を保存

### テストスイート実行

```bash
npm run test
```

このコマンドは、複数のminification設定でテストを実行し、以下をテストします：

1. **デフォルト圧縮** - 標準的なcompress、mangle、format設定
2. **マングリングなし** - 変数名を保持する場合の圧縮効果
3. **圧縮のみ** - beautified出力での圧縮効果を確認
4. **アグレッシブ最適化** - 複数パスでの最適化処理
5. **デッドコード削除** - 到達不可能なコードの削除を確認
6. **全最適化** - コメントを保持した完全なminification

## Terserの主要な最適化

### 1. Compress（圧縮）
- **dead_code** - 到達不可能なコードの削除
- **unused** - 未使用の変数や関数の削除
- **conditionals** - 条件式の最適化
- **booleans** - ブール値の最適化
- **if_return** - if文の最適化
- **evaluate** - 定数式の事前評価
- **reduce_vars** - 変数への参照の追跡と削減
- **inline** - 関数の内製化
- **side_effects** - 副作用のある式の削除

### 2. Mangle（変数名短縮）
- 変数や関数の名前を短い名前に置き換える
- スコープを超えない範囲で名前を再利用
- グローバルスコープや公開APIの名前は保護可能

### 3. Format（整形）
- **comments** - コメントの保持/削除
- **beautify** - 人間が読みやすいフォーマット
- **max_line_len** - 最大行長の設定
- **compact** - コンパクトな出力

## サンプルテストコード

`input.js`には以下のコードが含まれています：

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

このコードには以下の最適化機会があります：
- **未使用変数** - `taxRate`、`discountRate`、`secondsPerHour`が定義されていますが、一部は使用されません
- **デッドコード** - `if (false) { ... }` ブロックは到達不可能
- **変数名短縮** - mangle機能で関数名や変数名を短縮可能

## 参考資料

- [Terser GitHub](https://github.com/terser/terser)
- [Terser Documentation](https://terser.org/)
- [MDN - Minification](https://developer.mozilla.org/ja/docs/Glossary/Minification)
