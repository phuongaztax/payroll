/* features/import/parser.js
 * Kiểm tra mẫu DN – đọc sheet: dò dòng tiêu đề, tiêu đề 2 tầng, ô gộp, khớp mẫu đã lưu.
 * Phụ thuộc: rules, XLSX
 */
function isNumLike(v){ return typeof v==='number' || (/^[\d.,\s-]+$/.test(String(v).trim()) && /\d/.test(String(v))); }
function numv(v){ return typeof v==='number' ? v : pm(v); }
function qtyv(v){ return typeof v==='number' ? v : pq(v); }
function colL(c){ return XLSX.utils.encode_col(c); }

// Đọc 1 sheet: dò dòng tiêu đề, tiêu đề 2 tầng, ô gộp
function parseSheet(ws, hOverride){
  const aoa = XLSX.utils.sheet_to_json(ws, {header:1, defval:'', raw:true, blankrows:true});
  const ref = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : {s:{r:0,c:0}, e:{r:0,c:0}};
  const offR = ref.s.r, offC = ref.s.c; // sheet_to_json bắt đầu từ ô đầu của vùng dữ liệu
  const nCol = Math.max(0, ...aoa.map(r=>r.length));
  const grid = aoa.map(r => { const x = r.slice(); while(x.length<nCol) x.push(''); return x; });
  (ws['!merges']||[]).forEach(m => {
    const r0 = m.s.r-offR, c0 = m.s.c-offC; if(r0<0 || !grid[r0]) return;
    const v = grid[r0][c0];
    for(let r=r0; r<=m.e.r-offR; r++) for(let c=c0; c<=m.e.c-offC; c++) if(grid[r] && grid[r][c]==='') grid[r][c] = v;
  });
  let h = hOverride;
  if(h==null){
    let best = -1; h = 0;
    for(let r=0; r<Math.min(30, grid.length); r++){
      let sc = 0; grid[r].forEach(v => { if(typeof v==='string' && v.trim() && !isNumLike(v)){ sc += 0.2; if(guessRole(v)) sc += 1; } });
      if(sc > best){ best = sc; h = r; }
    }
  }
  const nx = grid[h+1]||[];
  const strs = nx.filter(v=>typeof v==='string' && v.trim() && !isNumLike(v)).length, nums = nx.filter(v=>v!=='' && isNumLike(v)).length;
  const sub = strs>=2 && nums===0;
  const labels = [], subs = [];
  for(let c=0; c<nCol; c++){
    const p = String(grid[h][c]||'').trim(), s = sub ? String(nx[c]||'').trim() : '';
    labels.push(s && p && nz(s)!==nz(p) ? p+' / '+s : (s||p)); subs.push(s && nz(s)!==nz(p) ? s : '');
  }
  return {aoa:grid, h, sub, labels, subs, first:(sub?h+2:h+1), offR, offC, nCol};
}
function autoCols(ps){
  const firstData = dataRowsRaw(ps, null).slice(0,1)[0];
  const cols = ps.labels.map((lb, c) => {
    if(!lb) return {c, label:'', role:'ignore'};
    let g = (ps.subs[c] && guessRole(ps.subs[c])) || guessRole(lb) || {role:'ignore'};
    const sample = firstData!=null ? ps.aoa[firstData][c] : '';
    if(AMOUNT_ROLES.concat(['days','leave','deps','stdDays']).includes(g.role) && sample!=='' && !isNumLike(sample)) g = {role:'ignore'};
    return {c, label:lb, role:g.role, bh:!!g.bh, tax:g.tax||'full', cap:0};
  }).filter(x=>x.label);
  return dedupBHCols(cols);
}
/* Bảng có cả phần DN đóng và NLĐ đóng (vd "BHXH" 17% và "BHXH 8%"): giữ cột ghi tỷ lệ NLĐ, cột kia bỏ qua */
function dedupBHCols(cols){
  const nld = S.settings.nld;
  [['o_bhxh', nld.bhxh], ['o_bhyt', nld.bhyt], ['o_bhtn', nld.bhtn]].forEach(([role, rate]) => {
    const cs = cols.filter(x=>x.role===role); if(cs.length < 2) return;
    const rs = String(rate), alt = rs.replace('.', ',');
    const keep = cs.find(x => { const n = x.label.replace(/\s/g,''); return n.includes(rs+'%') || n.includes(alt+'%'); });
    if(keep) cs.forEach(x => { if(x!==keep) x.role = 'ignore'; });
  });
  return cols;
}
function dataRowsRaw(ps, nameCol){
  const out = [];
  for(let r=ps.first; r<ps.aoa.length; r++){
    const row = ps.aoa[r];
    let nm = nameCol!=null ? row[nameCol] : row.find(v=>typeof v==='string' && /[a-zA-ZÀ-ỹ]{2,}\s+[a-zA-ZÀ-ỹ]/.test(v));
    if(typeof nm!=='string' || nm.trim().length<2 || isNumLike(nm)) continue;
    if(/^(tong|cong|nguoi lap|ke toan|giam doc|thu truong|ky|lap bieu|ngay)/.test(nz(nm))) continue;
    if(!row.some(v=>typeof v==='number' && v!==0)) continue;
    out.push(r);
  }
  return out;
}
function sigOf(labels){ return labels.filter(Boolean).map(nz); }
function simSig(a, b){ const A = new Set(a), B = new Set(b); let i=0; A.forEach(x=>{ if(B.has(x)) i++; }); return i / Math.max(1, Math.max(A.size, B.size)); }
function matchTemplate(c, ps){
  let best=null, bs=0; (c.templates||[]).forEach(t => { const s = simSig(t.sig, sigOf(ps.labels)); if(s>bs){ bs=s; best=t; } });
  return bs>=0.75 ? best : null;
}
