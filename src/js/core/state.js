/* core/state.js
 * Trạng thái toàn cục S, đọc/ghi localStorage, công ty đang chọn.
 * Phụ thuộc: defaults, sample-data
 */
let S;
let saveHook = null;   // có máy chủ: ui/sync.js gắn hàm lưu lên máy chủ (không ghi cả S vào localStorage)
function load(){
  try{ const t = localStorage.getItem(LS); if(t){ S = JSON.parse(t); } }catch(e){}
  if(!S || !S.companies){
    S = {settings:defSettings(), companies:[sampleCompany()], cur:null, per:'2026-12', tab:'payroll'};
  }
  if(!S.cur || !S.companies.find(c=>c.id===S.cur)) S.cur = S.companies[0] ? S.companies[0].id : null;
}
function save(){ if(saveHook) return saveHook(); try{ localStorage.setItem(LS, JSON.stringify(S)); }catch(e){} }
function co(){ return S.companies.find(c=>c.id===S.cur); }
function load2(){ if(!S.settings) S.settings = defSettings(); if(!S.cur || !S.companies.find(c=>c.id===S.cur)) S.cur = S.companies[0]?.id||null; S.per = S.per||'2026-12'; }
