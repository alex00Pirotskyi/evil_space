// Optional local export. The game and preview itself require no bundler.
// NODE_PATH=/path/to/node_modules node tool/tycoon-pack.cjs ./Tower.html
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve, extname } = require('node:path');
const { buildSync } = require('esbuild');

function pack(root = resolve(__dirname, '../web/play')) {
  const read = (name) => readFileSync(resolve(root, name));
  const data = (name, mime) => 'data:' + mime + ';base64,' + read('art/' + name).toString('base64');
  const sources = ['rain', 'sun', 'studio', 'roof', 'night'];
  const images = sources
    .map(
      (key) =>
        '<script type="application/octet-stream" id="bay-' +
        key +
        '">' +
        data('bay-' + key + '.webp', 'image/webp') +
        '</script>',
    )
    .join('\n');
  const js = buildSync({
    entryPoints: [resolve(root, 'live/main.mjs')],
    bundle: true,
    minify: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
  }).outputFiles[0].text;
  const styles = [];
  let page = read('index.html')
    .toString()
    .replace(/<link rel="stylesheet" href="\.\/(live\/[\w-]+\.css)"\s*\/>/g, (_, file) => {
      styles.push(read(file).toString());
      return '';
    });
  const css = styles
    .join('\n')
    .replace(/url\(\.\.\/art\/([\w-]+\.woff)\)/g, (_, file) => 'url(' + data(file, 'font/woff') + ')');
  const license = read('art/Nunito-LICENSE.txt').toString();
  page = page
    .replace('</head>', () => '<!--\n' + license + '\n-->\n<style>' + css + '</style>\n</head>')
    .replace(
      '<script type="module" src="./live/main.mjs"></script>',
      () => images + '\n<script>' + js + '</script>',
    );
  if (
    !styles.length ||
    /type="module"|<link rel="stylesheet"|url\(\.\./.test(page) ||
    !page.includes('<script>' + js) ||
    !page.includes(images)
  )
    throw Error('Check the play entry point for new resources.');
  return page;
}
module.exports = { pack };
if (require.main === module) {
  const dest = process.argv[2];
  if (!dest || extname(dest) !== '.html') throw Error('Choose a new .html output file.');
  const page = pack();
  writeFileSync(dest, page, { flag: 'wx' });
  console.log('Created ' + resolve(dest) + ' (' + Buffer.byteLength(page) + ' bytes)');
}
