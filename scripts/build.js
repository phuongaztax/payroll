/*
 * Gộp src/ thành MỘT file HTML độc lập: dist/Bang_luong_AZ.html
 * (giữ cách phát hành cũ: gửi 1 file, mở bằng trình duyệt là chạy).
 * Chạy: node scripts/build.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { ROOT, readManifest, readSrc } = require('./manifest');

function build(){
  const { html, css, js } = readManifest();
  const strip = s => s.replace(/\n+$/, '');
  const cssBlock = '<style>\n' + css.map(f => strip(readSrc(f))).join('\n') + '\n</style>';
  const jsBlock = '<script>\n' + js.map(f => `/* ===== ${f} ===== */\n` + strip(readSrc(f))).join('\n\n') + '\n</script>';
  let out = html;
  // thay khối <link> cục bộ bằng 1 thẻ <style>
  out = out.replace(/(<link rel="stylesheet" href="[^"]+">\n?)+/, cssBlock + '\n');
  // bỏ chú thích nhóm + thẻ <script src> cục bộ, chèn 1 thẻ <script>
  out = out.replace(/<!-- THỨ TỰ NẠP[\s\S]*<\/script>\n/, jsBlock + '\n');
  // nhúng ảnh trong src/assets dưới dạng data URI để dist vẫn là 1 file
  const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp' };
  out = out.replace(/(src|href)="(assets\/[^"]+)"/g, (m, attr, rel) => {
    const mime = MIME[path.extname(rel).toLowerCase()];
    if(!mime) throw new Error('Không nhúng được file: ' + rel);
    return `${attr}="data:${mime};base64,${fs.readFileSync(path.join(ROOT, 'src', rel)).toString('base64')}"`;
  });
  if(/="assets\//.test(out)) throw new Error('Còn tham chiếu assets/ trong bản build');
  if(/<script src="(?!https?:)/.test(out) || /<link rel="stylesheet" href="(?!https?:)/.test(out)) throw new Error('Còn tham chiếu file cục bộ trong bản build');
  const dist = path.join(ROOT, 'dist');
  fs.mkdirSync(dist, { recursive: true });
  const file = path.join(dist, 'Bang_luong_AZ.html');
  fs.writeFileSync(file, out);
  return { file, bytes: Buffer.byteLength(out), modules: js.length };
}

if(require.main === module){
  const r = build();
  console.log(`Đã build ${r.modules} module → ${path.relative(ROOT, r.file)} (${r.bytes} bytes)`);
}
module.exports = { build };
