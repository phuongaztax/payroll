/* core/utils.js
 * Tiện ích thuần: DOM $, escape, định dạng/parse số tiền, slug, chuẩn hóa chuỗi.
 * Phụ thuộc: không
 */
/* ================= TIỆN ÍCH ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s==null?'':s).replace(/[&<>"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
function money(v){ v = Math.round(+v||0); return v===0 ? '–' : v.toLocaleString('vi-VN'); }
function m0(v){ return Math.round(+v||0).toLocaleString('vi-VN'); }
function pm(s){ if(typeof s==='number') return s; s = String(s||'').replace(/[^\d-]/g,''); return +s||0; }
function pq(s){ if(typeof s==='number') return s; s = String(s||'').trim().replace(/\s/g,''); if(/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g,''); s = s.replace(',', '.'); return parseFloat(s)||0; }
/* Danh sách kỳ 'YYYY-MM' cho ô chọn, nhãn tiếng Việt (input type=month hiện chữ theo ngôn ngữ trình duyệt) */
function perOpts(cur){ cur = cur || ''; const y = +String(cur).slice(0,4) || new Date().getFullYear(); let h = '';
  for(let yy = y + 1; yy >= y - 3; yy--) for(let m = 12; m >= 1; m--){ const v = yy + '-' + String(m).padStart(2,'0'); h += '<option value="' + v + '"' + (v===cur?' selected':'') + '>Tháng ' + String(m).padStart(2,'0') + '/' + yy + '</option>'; }
  return h; }
function R(v){ return Math.round(v||0); }
function fmtIn(v){ if(typeof v==='number') return Number.isInteger(v) && Math.abs(v)>=1000 ? v.toLocaleString('vi-VN') : String(v).replace('.', ','); return v; }
function slug(s){ return String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^A-Za-z0-9]+/g,'_').slice(0,40); }
function nz(s){ return String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim(); }
