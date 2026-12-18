/* features/timesheet.js
 * Tab Chấm công: lưới ký hiệu, điền nhanh, chuyển công sang bảng lương.
 * Phụ thuộc: engine/period, engine/payroll-store
 */
/* ================= TAB CHẤM CÔNG ================= */
function vTimesheet(v, c){
  const nd = daysIn(S.per), [y,m] = S.per.split('-').map(Number);
  c.timesheets = c.timesheets||{}; const ts = c.timesheets[S.per] = c.timesheets[S.per]||{};
  const emps = c.employees.filter(e=>activeIn(e, S.per) && e.payType!=='khoan');
  const dow = d => new Date(y, m-1, d).getDay();
  let h = `<div class="card"><div class="bar"><h3 style="margin:0;flex:1">Bảng chấm công tháng ${perLabel(S.per)}</h3>
    <button class="btn" onclick="tsFill(6)">Điền X cho T2–T7</button><button class="btn" onclick="tsFill(5)">Điền X cho T2–T6</button>
    <button class="btn red" onclick="tsClear()">Xóa trắng</button><button class="btn pri" onclick="syncTimesheet(true)">Chuyển sang bảng lương</button></div>
    <p class="note">Bấm vào ô để đổi ký hiệu: ${Object.entries(TS_LABEL).map(([k,t])=>`<span class="c-${k}" style="padding:1px 6px;border-radius:4px">${k}</span> ${t}`).join(' • ')}. Ngày công = X + 0,5×N; Phép/Lễ = P + L (hưởng lương). Nghỉ K + O ≥ 14 ngày → tự tick không đóng BH.</p>
    <div class="tw"><table class="ts" id="tstab"><thead><tr><th class="sticky">Họ tên</th>`;
  for(let d=1; d<=nd; d++) h += `<th class="${dow(d)===0?'we':''}">${d}<br><small>${['CN','T2','T3','T4','T5','T6','T7'][dow(d)]}</small></th>`;
  h += `<th>Công</th><th>Phép/Lễ</th><th>K+O</th></tr></thead><tbody>`;
  emps.forEach(e => {
    const row = (ts[e.id]||'').padEnd(nd, ' ');
    h += `<tr><td class="sticky" style="padding:3px 8px;text-align:left">${esc(e.name)}</td>`;
    for(let d=1; d<=nd; d++){ const k = row[d-1].trim(); h += `<td class="cell ${k?'c-'+k:''} ${dow(d)===0&&!k?'we':''}" data-e="${e.id}" data-d="${d}">${k}</td>`; }
    const sm = tsSum(row);
    h += `<td class="n">${String(sm.days).replace('.',',')}</td><td class="n">${sm.leave}</td><td class="n">${sm.off}</td></tr>`;
  });
  h += `</tbody></table></div>${emps.length?'':'<p class="note">Chưa có nhân viên hưởng lương theo công trong kỳ.</p>'}</div>`;
  v.innerHTML = h;
  $('#tstab').addEventListener('click', ev => {
    const td = ev.target.closest('td.cell'); if(!td) return;
    const id = td.dataset.e, d = +td.dataset.d;
    let row = (ts[id]||'').padEnd(nd, ' ').split('');
    const cur = row[d-1].trim(); const nx = TS_CODES[(TS_CODES.indexOf(cur)+1) % TS_CODES.length];
    row[d-1] = nx || ' '; ts[id] = row.join('');
    td.textContent = nx; td.className = 'cell ' + (nx ? 'c-'+nx : (dow(d)===0?'we':''));
    const sm = tsSum(ts[id]); const cells = td.parentElement.querySelectorAll('td.n');
    cells[0].textContent = String(sm.days).replace('.',','); cells[1].textContent = sm.leave; cells[2].textContent = sm.off;
    save();
  });
}
function tsSum(row){ let days=0, leave=0, off=0; for(const ch of row){ if(ch==='X') days++; else if(ch==='N') days+=.5; else if(ch==='P'||ch==='L') leave++; else if(ch==='K'||ch==='O') off++; } return {days, leave, off}; }
function tsFill(n){
  const c = co(), nd = daysIn(S.per), [y,m] = S.per.split('-').map(Number), ts = c.timesheets[S.per];
  c.employees.filter(e=>activeIn(e,S.per) && e.payType!=='khoan').forEach(e => {
    let row = (ts[e.id]||'').padEnd(nd,' ').split('');
    for(let d=1; d<=nd; d++){ const w = new Date(y,m-1,d).getDay(); if(row[d-1]===' ' && w!==0 && (n===6 || w!==6)) row[d-1]='X'; }
    ts[e.id] = row.join('');
  });
  render();
}
function tsClear(){ if(confirm('Xóa trắng bảng chấm công tháng này?')){ co().timesheets[S.per] = {}; render(); } }
function syncTimesheet(goto){
  const c = co(), ts = (c.timesheets||{})[S.per]||{};
  const pr = getPayroll(c, S.per, true);
  if(pr.locked){ alert('Bảng lương kỳ này đã chốt.'); return; }
  let n = 0;
  Object.entries(ts).forEach(([id,row]) => {
    if(!pr.rows[id] || !row.trim()) return;
    const sm = tsSum(row), e = c.employees.find(x => x.id === id), segs = e ? empSegs(e, S.per) : [];
    if(segs.length > 1){   // mốc lương giữa tháng: công từng đoạn lấy đúng các ngày của đoạn
      segs.forEach(g => { const r = pr.rows[g.key]; if(!r) return; const s2 = tsSum(row.slice(g.d1-1, g.d2)); r.days = s2.days; r.leave = s2.leave; r.noBH = sm.off >= 14; });
      n++; return;
    }
    const r = pr.rows[id];
    r.days = sm.days; r.leave = sm.leave; r.noBH = sm.off >= 14; n++;
  });
  if(goto) S.tab = 'payroll';
  render(); toast(`Đã chuyển công của ${n} nhân viên sang bảng lương`);
}
