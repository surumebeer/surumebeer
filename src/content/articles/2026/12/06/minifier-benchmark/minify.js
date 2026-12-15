const fs = require('fs');
const path = require('path');
const { minify } = require('terser');

async function minifyCode() {
  const inputPath = path.join(__dirname, 'input.js');
  const code = fs.readFileSync(inputPath, 'utf8');

  const options = {
    compress: {
      dead_code: true,
      unused: true,
      conditionals: true,
      booleans: true,
      if_return: true,
      evaluate: true,
      drop_console: false,
    },
    mangle: true,
    format: {
      comments: false,
      beautify: false,
      max_line_len: false,
    },
  };

  try {
    const result = await minify(code, options);

    if (result.error) {
      console.error('Minification error:', result.error);
      process.exit(1);
    }

    // Output results
    console.log('=== Minification Results ===\n');
    console.log('Original code size:', code.length, 'bytes');
    console.log('Minified code size:', result.code.length, 'bytes');
    const reduction = ((1 - result.code.length / code.length) * 100).toFixed(2);
    console.log('Size reduction:', reduction, '%\n');

    console.log('--- Original Code ---');
    console.log(code);
    console.log('\n--- Minified Code ---');
    console.log(result.code);

    // Write minified code to output file
    const outputPath = path.join(__dirname, 'output.js');
    fs.writeFileSync(outputPath, result.code);
    console.log('\n--- Output saved to output.js ---');

  } catch (error) {
    console.error('Error during minification:', error);
    process.exit(1);
  }
}

minifyCode();
