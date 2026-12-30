#!/usr/bin/env node
// Bundle a single offline file without a server or a build-time CDN.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../docs/',import.meta.url));
const target = resolve(process.argv[2] || './Лист.html');
const read = path => readFileSync(resolve(root,path),'utf8');
const formats = {
  '.webp':'image/webp', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.mp3':'audio/mpeg'
};
function inline(path) {
  const format = formats[extname(path)];
  if (!format) throw new Error('Unsupported asset: ' + path);
  return 'data:' + format + ';base64,' + readFileSync(resolve(root,path)).toString('base64');
}

const pictures = new Map();
const css = ['styles.css','atelier.css','scenes.css','post.css','bench.css','phone.css'].map(read).join('\n').replace(
  /url\(["']?(assets\/[-.\/a-z0-9]+)["']?\)/gi,
  (_,asset) => {
    if (!asset.endsWith('.webp')) return 'url("' + inline(asset) + '")';
    pictures.set(asset,'--local-' + asset.split('/').at(-1).split('.')[0]);
    return 'var(' + pictures.get(asset) + ')';
  }
);
const embedded = [...pictures].map(([path,name]) => name + ':url("' + inline(path) + '");').join('\n');

const modules = ['motion','letters','collection','sound','sketch','builder','air','stage','pen','foil','star','reader','souvenir','post','bench','script'];
const scripts = modules.map(name => read(name + '.js')
  .replace(/^import .*?;\s*$/gm,'')
  .replace(/^export /gm,'')
).join('\n\n');
if (/^\s*(import |export )/m.test(scripts)) throw new Error('Unbundled script');
const licenses = readdirSync(resolve(root,'assets/fonts')).filter(file => file.endsWith('.txt'))
  .map(file => read('assets/fonts/' + file)).join('\n').replaceAll('--','—');
const symbols = read('icons.svg').replaceAll('<symbol id="','<symbol id="atelier-icon-').replace('<svg ', '<svg width="0" height="0" class="filters" aria-hidden="true" ');
const page = read('index.html')
  .replace(/<script type="importmap">[\s\S]*?<\/script>/,'')
  .replace(/^\s*<link rel="(?:preload|stylesheet)"[^>]+>\s*$/gm,'')
  .replace(/<script type="module" src="script\.js(?:\?[^"]*)?"><\/script>/,'')
  .replace('</head>',() => '<style data-bundle>\n:root {\n' + embedded + '\n}\n' + css + '\n</style>\n</head>')
  .replace('<body>',() => '<body>\n' + symbols)
  .replaceAll('href="icons.svg#','href="#atelier-icon-')
  .replace('href="favicon.svg"','href="' + inline('favicon.svg') + '"')
  .replace(/src="(assets\/[^"]+)"/g, (_,path) => 'src="' + inline(path) + '"')
  .replace('</body>', () => '<script type="module">\n' + scripts + '\n</script>\n<template id="font-credits"><pre>' + licenses + '</pre></template>\n</body>');

mkdirSync(dirname(target), {recursive:true});
writeFileSync(target,page);
console.log(target + ' · ' + (Buffer.byteLength(page)/1024/1024).toFixed(2) + ' MiB');
