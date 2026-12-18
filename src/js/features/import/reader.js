/* features/import/reader.js
 * Kiểm tra mẫu DN – đọc dòng dữ liệu theo mẫu, ghép NV theo CCCD/họ tên.
 * Phụ thuộc: parser
 */
/* ---- Đọc dữ liệu theo mẫu ---- */
function readRows(fi, si, t){
  const ws = impSheet(fi, si); const ps = parseSheet(ws, t.h);
  const byRole = r => t.cols.filter(x=>x.role===r);
  const one = r => byRole(r)[0];
  const nameC = one('name').c;
  return dataRowsRaw(ps, nameC).map(r => {
    const row = ps.aoa[r]; const g = (x, q) => x ? (q ? qtyv(row[x.c]) : numv(row[x.c])) : null;
    const o = {r: r+ps.offR, name:String(row[nameC]).trim(), code: one('code') ? String(row[one('code').c]).replace(/\s/g,'') : '',
      month: one('month') ? row[one('month').c] : null, contract: one('contract') ? String(row[one('contract').c]).trim() : '',
      base:g(one('base')), std:g(one('stdDays'),1), days:g(one('days'),1), leave:g(one('leave'),1), bhSalary:g(one('bhSalary')), deps:g(one('deps'),1),
      incomes: byRole('income').map(x=>({label:x.label, c:x.c, amt:numv(row[x.c]), bh:x.bh, tax:x.tax, cap:x.cap})),
      ot: byRole('otAmt').reduce((s,x)=>s+numv(row[x.c]),0), advance: byRole('advance').reduce((s,x)=>s+numv(row[x.c]),0),
      dedOther: byRole('dedOther').reduce((s,x)=>s+numv(row[x.c]),0), charity: byRole('charity').reduce((s,x)=>s+numv(row[x.c]),0), dn:{}};
    CHECK_FIELDS.forEach(([f, role]) => { const x = one(role); if(x) o.dn[f] = numv(row[x.c]); });
    return o;
  });
}
function keyOf(code, name){ const d = String(code||'').replace(/\D/g,''); return d.length>=6 ? 'c'+d : 'n'+nz(name); }
function findEmp(c, code, name){
  const d = String(code||'').replace(/\D/g,'');
  return c.employees.find(e => d.length>=6 && (String(e.code).replace(/\D/g,'')===d || String(e.mst).replace(/\D/g,'')===d)) || c.employees.find(e => nz(e.name)===nz(name));
}
