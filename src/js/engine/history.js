/* engine/history.js
 * Quá trình HĐ & lương của nhân viên: e.hist = [{id, from:'YYYY-MM-DD', kind, no, signed, to, note, v:{contract, payType, position, baseSalary, hourRate, bhSalary, allow{}}}]
 * Mỗi mốc lưu ĐỦ các giá trị áp dụng từ ngày hiệu lực (v). Field cấp cao nhất của NV = mốc mới nhất (giữ cho form, xuất Excel).
 * NV không có hist: mọi hàm trả đúng hồ sơ hiện tại (tương thích dữ liệu cũ).
 * Mốc hiệu lực giữa tháng → kỳ đó tách nhiều đoạn (empSegs), mỗi đoạn một dòng bảng lương (khóa dòng: id NV, id NV~ngày).
 * Phụ thuộc: period (daysIn, stdOf)
 */
const HIST_KINDS = {goc:'Hồ sơ ban đầu', hd:'Ký HĐ mới / gia hạn HĐ', pl:'Phụ lục HĐ', qd:'Quyết định tăng / điều chỉnh lương', pc:'Thay đổi phụ cấp', khac:'Thay đổi khác'};
const HIST_FIELDS = ['contract','payType','position','baseSalary','hourRate','bhSalary','allow'];

function histSorted(e){ return (e.hist||[]).slice().sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : 0); }
function histVals(e){ const v = {}; HIST_FIELDS.forEach(f => v[f] = f==='allow' ? Object.assign({}, e.allow||{}) : e[f]); return v; }

/* Hồ sơ NV có hiệu lực tại ngày date ('YYYY-MM-DD') */
function empAt(e, date){
  const h = histSorted(e); if(!h.length) return e;
  let m = h[0]; h.forEach(x => { if(x.from <= date) m = x; });
  return Object.assign({}, e, m.v, {allow: Object.assign({}, (m.v && m.v.allow) || e.allow || {})});
}

/* Các đoạn của kỳ per: [{key, d1, d2, e}] – 1 đoạn nếu không có mốc giữa tháng */
function empSegs(e, per){
  const nd = daysIn(per), d0 = per + '-01', dN = per + '-' + String(nd).padStart(2, '0');
  const cuts = [...new Set(histSorted(e).map(x => x.from).filter(f => f > d0 && f <= dN))];
  const starts = [d0, ...cuts];
  return starts.map((f, i) => ({key: i ? e.id + '~' + f : e.id, d1: +f.slice(8), d2: i < starts.length-1 ? +starts[i+1].slice(8) - 1 : nd, e: empAt(e, f)}));
}

/* Công chuẩn ứng với đoạn ngày d1..d2 của kỳ (theo tỷ lệ ngày làm việc trong tháng, làm tròn 0,5) */
function segStd(c, per, d1, d2){
  const std = stdOf(c, per), mode = c.stdMode || 'fixed', [y, m] = per.split('-').map(Number), nd = daysIn(per);
  let n = 0, N = 0;
  for(let d = 1; d <= nd; d++){ const w = new Date(y, m-1, d).getDay(); if(w !== 0 && (mode !== 't2t6' || w !== 6)){ N++; if(d >= d1 && d <= d2) n++; } }
  return N ? Math.round(std * n / N * 2) / 2 : 0;
}

/* Ghi field hiện tại của NV vào mốc mới nhất (khi sửa hồ sơ trực tiếp) và ngược lại */
function histSyncLatest(e){ const h = histSorted(e); if(h.length) h[h.length-1].v = histVals(e); }
function histApplyLatest(e){ const h = histSorted(e); if(!h.length) return; const v = h[h.length-1].v; HIST_FIELDS.forEach(f => { if(v[f] !== undefined) e[f] = f==='allow' ? Object.assign({}, v.allow) : v[f]; }); }

/* HĐ có thời hạn sắp hết / đã hết: mốc HĐ mới nhất có ngày kết thúc */
function contractExpiry(e, today, days){
  const hd = histSorted(e).filter(x => x.kind === 'hd' || x.kind === 'goc');
  const last = hd[hd.length-1]; if(!last || !last.to) return null;   // HĐ mới nhất không thời hạn → không nhắc
  const left = Math.round((new Date(last.to) - new Date(today)) / 864e5);
  return left <= (days || 30) ? {to: last.to, left, no: last.no || ''} : null;
}
