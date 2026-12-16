/*
 * Test hồi quy: nạp các module trong src/ (theo thứ tự ở src/index.html, trừ app.js)
 * rồi so mọi kết quả với ảnh chuẩn tests/golden/baseline.json (chụp từ bản gốc 1 file).
 *
 *   node tests/run.js            chạy test src/
 *   node tests/run.js --dist     chạy test trên bản build dist/Bang_luong_AZ.html
 *   node tests/run.js --update   CHỈ dùng khi CỐ Ý đổi kết quả (đổi luật, đổi giao diện): ghi lại ảnh chuẩn
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { loadSources, collect } = require('./harness');
const { ROOT, readManifest, readSrc } = require('../scripts/manifest');

const GOLDEN = path.join(__dirname, 'golden', 'baseline.json');
const args = process.argv.slice(2);

function sources(){
  if(args.includes('--dist')){
    const html = fs.readFileSync(path.join(ROOT, 'dist', 'Bang_luong_AZ.html'), 'utf8');
    const code = html.match(/<script>\n([\s\S]*)\n<\/script>/)[1].replace(/\ninitShell\(\);\nload\(\); render\(\);\s*$/, '\n');
    return [{ name: 'dist.js', code }];
  }
  return readManifest().js.filter(f => f !== 'js/app.js').map(f => ({ name: 'src/' + f, code: readSrc(f) }));
}

function diff(a, b, p, out){
  if(out.length >= 15) return;
  if(typeof a !== typeof b || a === null || b === null || typeof a !== 'object'){
    if(JSON.stringify(a) !== JSON.stringify(b)) out.push(`${p}\n    chuẩn : ${JSON.stringify(a)?.slice(0, 160)}\n    hiện tại: ${JSON.stringify(b)?.slice(0, 160)}`);
    return;
  }
  if(typeof a === 'string' && a !== b){ out.push(p); return; }
  for(const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], p ? p + '.' + k : k, out);
}

let actual;
try { actual = collect(loadSources(sources())); }
catch(e){ console.error('✗ LỖI khi nạp/chạy module:', e.stack || e); process.exit(2); }

if(args.includes('--update')){
  fs.writeFileSync(GOLDEN, JSON.stringify(actual, null, 1));
  console.log('Đã ghi lại ảnh chuẩn:', path.relative(ROOT, GOLDEN));
  process.exit(0);
}
const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
const out = [];
diff(golden, actual, '', out);
const total = Object.keys(golden).length;
if(out.length){
  console.error(`✗ HỒI QUY: ${out.length}${out.length >= 15 ? '+' : ''} khác biệt so với ảnh chuẩn\n  - ` + out.join('\n  - '));
  console.error('\nNếu thay đổi là CỐ Ý (đổi luật/giao diện), xác nhận với người dùng rồi chạy: node tests/run.js --update');
  process.exit(2);
}
console.log(`✓ ${total}/${total} nhóm kiểm tra khớp ảnh chuẩn${args.includes('--dist') ? ' (bản build dist/)' : ''}`);
