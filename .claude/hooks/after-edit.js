/*
 * Hook PostToolUse (Edit/Write): khi Claude sửa file trong src/, tests/ hoặc scripts/
 *   1) chạy test hồi quy  node tests/run.js
 *   2) nếu đạt → build lại dist/Bang_luong_AZ.html
 * Test lỗi → exit 2: nội dung lỗi được gửi lại cho Claude để sửa ngay.
 */
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');

let input = '';
process.stdin.on('data', d => (input += d));
process.stdin.on('end', () => {
  let file = '';
  try { const j = JSON.parse(input || '{}'); file = (j.tool_input && (j.tool_input.file_path || j.tool_input.path)) || ''; } catch(e){}
  const rel = path.relative(ROOT, path.resolve(file || '.')).replace(/\\/g, '/');
  if(!/^(src|tests|scripts)\//.test(rel)) process.exit(0);

  const run = args => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
  const t = run(['tests/run.js']);
  if(t.status !== 0){
    process.stderr.write(`[after-edit] Test hồi quy THẤT BẠI sau khi sửa ${rel}:\n${t.stdout || ''}${t.stderr || ''}`);
    process.exit(2);
  }
  const b = run(['scripts/build.js']);
  if(b.status !== 0){ process.stderr.write(`[after-edit] Build lỗi:\n${b.stderr || b.stdout}`); process.exit(2); }
  process.stdout.write(`[after-edit] ${t.stdout.trim()} • đã build lại dist/\n`);
  process.exit(0);
});
