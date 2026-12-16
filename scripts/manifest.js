/*
 * Đọc danh sách CSS/JS cục bộ từ src/index.html theo đúng thứ tự.
 * src/index.html là NGUỒN DUY NHẤT về thứ tự nạp module (dùng cho build và test).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const isLocal = u => !/^(https?:)?\/\//i.test(u);

function readManifest(){
  const html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const css = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]).filter(isLocal);
  const js = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]).filter(isLocal);
  return { html, css, js };
}
const readSrc = rel => fs.readFileSync(path.join(SRC, rel), 'utf8');

module.exports = { ROOT, SRC, readManifest, readSrc };
