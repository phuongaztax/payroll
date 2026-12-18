/* engine/compare.js
 * So sánh bảng lương 2 kỳ (mặc định với tháng liền trước) theo từng người: vào mới, nghỉ, thay đổi lớn.
 * Dùng để rà soát trước khi chốt. Không chạm DOM.
 * Phụ thuộc: payroll-store (payrollLines), period (prevPer)
 */
const CMP_F = ['paid','gross','bhNLD','tax','net','bhDN'];
function cmpSum(c, per){
  const m = {};
  payrollLines(c, per).forEach(L => {
    const a = m[L.emp.id] = m[L.emp.id] || {emp:L.emp, n:0};
    a.emp = L.emp; a.n++; CMP_F.forEach(f => a[f] = (a[f]||0) + (+L.k[f]||0));
  });
  return m;
}
/* tol: % chênh thực lĩnh coi là "thay đổi lớn" (mặc định 20) */
function perDiff(c, per, base, tol){
  base = base || prevPer(per); tol = tol == null ? 20 : +tol;
  const A = cmpSum(c, base), B = cmpSum(c, per), rows = [];
  const ids = [...new Set([...Object.keys(B), ...Object.keys(A)])];
  ids.forEach(id => {
    const a = A[id], b = B[id], why = [];
    let st = 'same';
    if(!a){ st = 'new'; why.push('Có ở kỳ này, không có ở kỳ trước'); }
    else if(!b){ st = 'left'; why.push('Có ở kỳ trước, không có ở kỳ này'); }
    else {
      const pct = a.net ? (b.net - a.net) / Math.abs(a.net) * 100 : (b.net ? 100 : 0);
      if(Math.abs(pct) >= tol){ st = 'chg'; why.push(`Thực lĩnh ${pct > 0 ? 'tăng' : 'giảm'} ${Math.abs(Math.round(pct))}%`); }
      if(Math.round(a.bhNLD) !== Math.round(b.bhNLD)){ st = 'chg'; why.push(b.bhNLD > a.bhNLD ? (a.bhNLD ? 'BH tăng' : 'Bắt đầu đóng BH') : (b.bhNLD ? 'BH giảm' : 'Ngừng đóng BH')); }
      if(a.paid !== b.paid && (a.paid || b.paid)) why.push(`Công ${String(a.paid).replace('.',',')} → ${String(b.paid).replace('.',',')}`);
      if(!a.tax && b.tax) why.push('Bắt đầu bị khấu trừ thuế'); else if(a.tax && !b.tax) why.push('Không còn khấu trừ thuế');
      if(why.length && st === 'same' && (!a.tax !== !b.tax)) st = 'chg';
    }
    rows.push({id, emp:(b||a).emp, st, a:a||null, b:b||null, dNet:(b ? b.net : 0) - (a ? a.net : 0), why});
  });
  const ord = {new:0, left:1, chg:2, same:3};
  rows.sort((x, y) => ord[x.st] - ord[y.st] || Math.abs(y.dNet) - Math.abs(x.dNet));
  const tot = m => Object.values(m).reduce((s, x) => { CMP_F.forEach(f => s[f] += x[f]); s.n++; return s; }, {n:0, paid:0, gross:0, bhNLD:0, tax:0, net:0, bhDN:0});
  return {base, per, rows, ta:tot(A), tb:tot(B), cnt:{new:rows.filter(r => r.st==='new').length, left:rows.filter(r => r.st==='left').length, chg:rows.filter(r => r.st==='chg').length}};
}
