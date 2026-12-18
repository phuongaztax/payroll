/* engine/law.js
 * Tham số luật theo kỳ, phương pháp thuế, trạng thái làm việc, biểu thuế lũy tiến.
 * Phụ thuộc: state(S), constants
 */
function P(per){
  const ps = [...S.settings.params].sort((a,b)=>a.from<b.from?-1:1);
  let p = ps[0]; ps.forEach(x => { if(x.from <= per) p = x; }); return p;
}
function contractTax(e){ return e.taxMethod && e.taxMethod!=='auto' ? e.taxMethod : CONTRACTS[e.contract].tax; }
/* Ngưỡng khấu trừ 10% của NV (loại HĐ noMin: khấu trừ mọi khoản) */
function flatMin(e, p){ return e && CONTRACTS[e.contract] && CONTRACTS[e.contract].noMin ? 0 : p.vangLai; }
/* Mã loại HĐ trong file DN (HDLD, HDLD2, CTV…) → khóa CONTRACTS; không nhận ra → null */
function contractOf(v){
  const n = nz(v); if(!n) return null;
  if(CONTRACTS[n]) return n;
  const k = Object.keys(CONTRACT_CODES).sort((a,b)=>b.length-a.length).find(x => n===x || n.replace(/\s/g,'')===x || (x.length>4 && n.includes(x)));
  return k ? CONTRACT_CODES[k] : null;
}
function activeIn(e, per){
  if(e.active===false) return false;
  const st = per+'-01', last = per+'-31';
  if(e.start && e.start > last) return false;
  if(e.end && e.end < st) return false;
  return true;
}
function progTax(t){
  let tax=0, prev=0;
  for(const [lim, rate] of S.settings.brackets){
    const top = lim>0 ? lim : Infinity;
    if(t > prev){ tax += (Math.min(t, top) - prev) * rate/100; }
    prev = top; if(t <= top) break;
  }
  return tax;
}
function progTaxWith(t, br){ let tax=0, prev=0; for(const [lim, rate] of br){ const top = lim>0?lim:Infinity; if(t>prev) tax += (Math.min(t,top)-prev)*rate/100; prev=top; if(t<=top) break; } return tax; }
const OLD7 = [[5e6,5],[10e6,10],[18e6,15],[32e6,20],[52e6,25],[80e6,30],[0,35]];
