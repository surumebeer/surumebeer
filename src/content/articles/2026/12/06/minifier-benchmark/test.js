const fs = require('fs');
const path = require('path');
const { minify } = require('terser');

async function testMinifier() {
  const inputPath = path.join(__dirname, 'input.js');
  const code = fs.readFileSync(inputPath, 'utf8');

  console.log('=== Terser Minification Test Suite ===\n');

  // Test 1: Default compression
  console.log('Test 1: Default compression');
  let result = await minify(code, {
    compress: true,
    mangle: true,
    format: { comments: false },
  });
  console.log(`  Original: ${code.length} bytes`);
  console.log(`  Minified: ${result.code.length} bytes`);
  console.log(`  Reduction: ${((1 - result.code.length / code.length) * 100).toFixed(2)}%\n`);

  // Test 2: No mangling
  console.log('Test 2: No mangling (variable names preserved)');
  result = await minify(code, {
    compress: true,
    mangle: false,
    format: { comments: false },
  });
  console.log(`  Original: ${code.length} bytes`);
  console.log(`  Minified: ${result.code.length} bytes`);
  console.log(`  Reduction: ${((1 - result.code.length / code.length) * 100).toFixed(2)}%\n`);

  // Test 3: Compress only
  console.log('Test 3: Compress only (no mangling, beautified output)');
  result = await minify(code, {
    compress: true,
    mangle: false,
    format: { beautify: true },
  });
  console.log(`  Original: ${code.length} bytes`);
  console.log(`  Minified: ${result.code.length} bytes`);
  console.log(`  Reduction: ${((1 - result.code.length / code.length) * 100).toFixed(2)}%\n`);

  // Test 4: Aggressive optimization
  console.log('Test 4: Aggressive optimization');
  result = await minify(code, {
    compress: {
      passes: 2,
      dead_code: true,
      unused: true,
      conditionals: true,
      booleans: true,
      if_return: true,
      evaluate: true,
      reduce_vars: true,
      inline: true,
      side_effects: false,
    },
    mangle: true,
    format: { comments: false },
  });
  console.log(`  Original: ${code.length} bytes`);
  console.log(`  Minified: ${result.code.length} bytes`);
  console.log(`  Reduction: ${((1 - result.code.length / code.length) * 100).toFixed(2)}%\n`);

  // Test 5: Dead code elimination
  console.log('Test 5: Dead code elimination');
  result = await minify(code, {
    compress: {
      dead_code: true,
      unused: true,
      conditionals: true,
    },
    mangle: false,
    format: { beautify: true },
  });
  console.log('  Minified code:');
  console.log(result.code);
  console.log();

  // Test 6: Show all optimizations
  console.log('Test 6: Full minification with comments preserved');
  result = await minify(code, {
    compress: {
      drop_console: false,
      unused: true,
      dead_code: true,
    },
    mangle: true,
    format: { comments: 'some' },
  });
  console.log(`  Original: ${code.length} bytes`);
  console.log(`  Minified: ${result.code.length} bytes`);
  console.log(`  Code:\n${result.code}\n`);

  console.log('=== All tests completed ===');
}

testMinifier().catch(console.error);
