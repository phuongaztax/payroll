/* engine/period.js
 * Kỳ lương & ngày công: công chuẩn, dòng bảng lương mới, kỳ trước, số ngày tháng.
 * Phụ thuộc: utils, state(S)
 */
function stdOf(c, per){
  const mode = c.stdMode||'fixed'; if(mode==='fixed') return +c.stdDays || 26;
  const [y,m] = per.split('-').map(Number), nd = new Date(y, m, 0).getDate(); let n = 0;
  for(let d=1; d<=nd; d++){ const w = new Date(y, m-1, d).getDay(); if(w!==0 && (mode==='t2t7' || w!==6)) n++; }
  return n;
}
function newRow(c, e, per){
  return {days: e.payType==='khoan' ? '' : stdOf(c, per || S.per), leave:0, hours:0, ot150:0, ot200:0, ot300:0, night:0,
    prod:{}, sales:0, kpiPct:0, khoan:'', vars:{}, advance:0, charity:0, noBH:false};
}
function perLabel(p){ const [y,m]=p.split('-'); return m+'/'+y; }
function prevPer(per){ let [y,m] = per.split('-').map(Number); m--; if(m<1){m=12;y--;} return y+'-'+String(m).padStart(2,'0'); }
function daysIn(per){ const [y,m]=per.split('-').map(Number); return new Date(y, m, 0).getDate(); }
function periodsInRange(from, to){ const out=[]; let p = from; while(p <= to){ out.push(p); let [y,m]=p.split('-').map(Number); m++; if(m>12){m=1;y++;} p = y+'-'+String(m).padStart(2,'0'); } return out; }
