/* features/crosscheck.js
 * Nút "✓ Đối chiếu số liệu": tự đối chiếu chéo dữ liệu một năm của công ty đang mở để bảo đảm các báo cáo khớp số:
 *   1. Công thức trên từng dòng bảng lương (TNCT, TN tính thuế, thuế, thực lĩnh)
 *   2. Tổng các tháng = tổng theo nhân viên (Thu nhập NV / Quyết toán) = tổng 4 quý (báo cáo thuế quý) = cả năm
 *   3. Báo cáo thuế theo nhóm (lũy tiến / 10% / không cư trú) và dữ liệu QTT (05-1 + 05-2) cộng lại = tổng thuế năm
 *   4. Kỳ nhập từ bảng lương DN: số DN so với số tính theo luật
 *   5. Hồ sơ nhân viên (MST/CCCD thiếu hoặc trùng) và kỳ lương (thiếu tháng, chưa chốt)
 * crossCheck() thuần (không chạm DOM, có test); openCrossCheck() hiện kết quả trong modal.
 * Phụ thuộc: engine/payroll-store, engine/law (progTax), engine/period, features/reports (aggregate, kk05)
 */
const CC_F = [['gross','Tổng thu nhập'],['tnct','TN chịu thuế'],['bhNLD','BH NLĐ'],['tax','Thuế TNCN'],['net','Thực lĩnh']];
const CC_TOL = 2;   // sai số làm tròn chấp nhận (đồng)

function ccSum(lines){ const t = {}; CC_F.forEach(([f]) => t[f] = 0); lines.forEach(L => CC_F.forEach(([f]) => t[f] += L.k[f]||0)); return t; }
function ccDiff(a, b){ return CC_F.filter(([f]) => Math.abs((a[f]||0) - (b[f]||0)) > CC_TOL).map(([f, t]) => `${t}: ${m0(a[f]||0)} ≠ ${m0(b[f]||0)}`); }

/* Trả về {y, pers, items:[{grp, name, st:'ok'|'warn'|'err', msg, det:[]}], n:{ok,warn,err}} */
function crossCheck(c, y){
  const s = S.settings, items = [];
  const add = (grp, name, st, msg, det) => items.push({grp, name, st, msg, det: det||[]});
  const allPers = periodsInRange(y+'-01', y+'-12');
  const pers = allPers.filter(p => c.payrolls[p]);
  const byPer = {}; pers.forEach(p => byPer[p] = payrollLines(c, p));
  const lines = pers.flatMap(p => byPer[p].map(L => ({per:p, L})));
  if(!pers.length){ add('Kỳ lương', 'Bảng lương năm '+y, 'warn', 'Chưa có kỳ lương nào trong năm '+y+' để đối chiếu.'); return ccOut(y, pers, items); }

  // 1. Công thức trên từng dòng
  const G1 = 'Công thức từng dòng';
  const chk = (name, bad, okMsg) => add(G1, name, bad.length ? 'err' : 'ok', bad.length ? `${bad.length} dòng không khớp` : okMsg, bad.slice(0, 30));
  const who = (p, L) => `${perLabel(p)} · ${L.emp.name}`;
  chk('TN chịu thuế ≤ Tổng thu nhập', lines.filter(({L}) => L.k.tnct - L.k.gross > CC_TOL).map(({per, L}) => `${who(per, L)}: TNCT ${m0(L.k.tnct)} > tổng TN ${m0(L.k.gross)}`), `${lines.length} dòng đúng`);
  const netOf = k => k.gross - k.bhNLD - (k.union||0) - k.tax - (k.advance||0) - (k.ded||0);
  chk('Thực lĩnh = Tổng TN − BH NLĐ − đoàn phí − thuế − tạm ứng − khấu trừ', lines.filter(({L}) => Math.abs(L.k.net - netOf(L.k)) > CC_TOL)
    .map(({per, L}) => `${who(per, L)}: thực lĩnh ${m0(L.k.net)}, tính lại ${m0(netOf(L.k))} (lệch ${m0(L.k.net - netOf(L.k))})`), `${lines.length} dòng đúng`);
  // Lũy tiến kiểm theo người-tháng: tháng tách dòng (mốc lương giữa tháng) thì giảm trừ 1 lần, thuế tính trên tổng
  const pg = {}; lines.filter(({L}) => L.k.method === 'prog').forEach(({per, L}) => {
    const g = pg[L.emp.id+'|'+per] = pg[L.emp.id+'|'+per] || {per, L, pre:0, tntt:0, tax:0};
    g.pre += L.k.tnct - L.k.bhNLD - L.k.giamTru - (L.k.charity||0); g.tntt += L.k.tntt; g.tax += L.k.tax;
  });
  const prog = Object.values(pg);
  chk('Lũy tiến: TN tính thuế = TNCT − BH − giảm trừ GC − từ thiện', prog.filter(g => Math.abs(g.tntt - Math.max(0, g.pre)) > CC_TOL)
    .map(g => `${who(g.per, g.L)}: TNTT ${m0(g.tntt)}, tính lại ${m0(Math.max(0, g.pre))}`), `${prog.length} lượt người-tháng lũy tiến đúng`);
  chk('Lũy tiến: Thuế = biểu lũy tiến (TN tính thuế)', prog.filter(g => Math.abs(g.tax - R(progTax(g.tntt))) > CC_TOL)
    .map(g => `${who(g.per, g.L)}: thuế ${m0(g.tax)}, theo biểu ${m0(R(progTax(g.tntt)))}`), `${prog.length} lượt người-tháng lũy tiến đúng`);
  const flat = lines.filter(({L}) => L.k.method === 'flat' && L.k.tax > 0);
  chk(`Khấu trừ ${s.flat}%: Thuế = ${s.flat}% × TNCT`, flat.filter(({L}) => Math.abs(L.k.tax - R(L.k.tnct*s.flat/100)) > CC_TOL)
    .map(({per, L}) => `${who(per, L)}: thuế ${m0(L.k.tax)}, ${s.flat}% TNCT = ${m0(R(L.k.tnct*s.flat/100))}`), `${flat.length} dòng khấu trừ đúng`);

  // 2. Khớp tổng giữa các báo cáo
  const G2 = 'Khớp số giữa các báo cáo';
  const tMonths = ccSum([]); pers.forEach(p => { const t = ccSum(byPer[p]); CC_F.forEach(([f]) => tMonths[f] += t[f]); });
  const ag = aggregate(c, allPers);
  const tEmp = ccSum([]); ag.forEach(a => CC_F.forEach(([f]) => tEmp[f] += a[f]||0));
  const d1 = ccDiff(tMonths, tEmp);
  add(G2, 'Cộng 12 tháng bảng lương = cộng theo từng nhân viên (Thu nhập NV, QTT)', d1.length ? 'err' : 'ok', d1.length ? 'Không khớp' : `Khớp: tổng TN ${m0(tMonths.gross)}, thuế ${m0(tMonths.tax)}`, d1);
  const tQ = ccSum([]), qDet = [];
  [1,2,3,4].forEach(q => {
    const qp = periodsInRange(`${y}-${String(q*3-2).padStart(2,'0')}`, `${y}-${String(q*3).padStart(2,'0')}`);
    const qa = aggregate(c, qp), t = ccSum([]); qa.forEach(a => CC_F.forEach(([f]) => t[f] += a[f]||0));
    CC_F.forEach(([f]) => tQ[f] += t[f]);
    if(t.gross || t.tax) qDet.push(`Quý ${q}: tổng TN ${m0(t.gross)} · TNCT ${m0(t.tnct)} · thuế ${m0(t.tax)}`);
  });
  const d2 = ccDiff(tQ, tMonths);
  add(G2, 'Cộng 4 quý (báo cáo thuế quý) = cả năm', d2.length ? 'err' : 'ok', d2.length ? 'Không khớp' : 'Khớp', d2.length ? d2 : qDet);
  const grp = {}; lines.forEach(({L}) => { const g = grp[L.k.method] = grp[L.k.method] || {tnct:0, tax:0}; g.tnct += L.k.tnct; g.tax += L.k.tax; });
  const gT = Object.values(grp).reduce((a, g) => ({tnct:a.tnct+g.tnct, tax:a.tax+g.tax}), {tnct:0, tax:0});
  const d3 = ccDiff(gT, tMonths).filter(x => /TN chịu thuế|Thuế/.test(x));
  add(G2, 'Báo cáo thuế theo nhóm (lũy tiến + 10% + không cư trú + không khấu trừ) = tổng', d3.length ? 'err' : 'ok', d3.length ? 'Không khớp' : 'Khớp',
    d3.length ? d3 : Object.entries(grp).map(([m, g]) => `${TAXM[m]||m}: TNCT ${m0(g.tnct)} · thuế ${m0(g.tax)}`));
  const q1 = ag.filter(a => a.methods.has('prog')), q2 = ag.filter(a => !a.methods.has('prog'));
  const qt = [...q1, ...q2].reduce((a, x) => ({tnct:a.tnct+x.tnct, tax:a.tax+x.tax}), {tnct:0, tax:0});
  const d4 = ccDiff(qt, tMonths).filter(x => /TN chịu thuế|Thuế/.test(x));
  add(G2, 'Dữ liệu quyết toán: 05-1 (lũy tiến) + 05-2 (10%, không cư trú) = tổng năm', d4.length ? 'err' : 'ok', d4.length ? 'Không khớp' : `Khớp: ${q1.length} người lũy tiến, ${q2.length} người khấu trừ khác`, d4);
  const kq = [1,2,3,4].map(q => kk05(c, periodsInRange(`${y}-${String(q*3-2).padStart(2,'0')}`, `${y}-${String(q*3).padStart(2,'0')}`)));
  const kT = {tnct: kq.reduce((a, v) => a + v['21'], 0), tax: kq.reduce((a, v) => a + v['29'], 0)};
  const d5 = ccDiff(kT, tMonths).filter(x => /TN chịu thuế|Thuế/.test(x));
  const kBad = kq.map((v, i) => v['18'] !== v['19'] + v['20'] || v['26'] > v['21'] + CC_TOL || v['17'] > v['16'] ? `Quý ${i+1}: chỉ tiêu không hợp lệ ([18]=[19]+[20], [26] ≤ [21], [17] ≤ [16])` : '').filter(Boolean);
  add(G2, 'Tờ khai 05/KK 4 quý: [21] TNCT và [29] thuế cộng lại = cả năm', d5.length || kBad.length ? 'err' : 'ok', d5.length || kBad.length ? 'Không khớp' : 'Khớp',
    [...d5, ...kBad, ...kq.map((v, i) => v['16'] ? `Quý ${i+1}: [16] ${v['16']} người · [21] ${m0(v['21'])} · [26] ${m0(v['26'])} · [29] ${m0(v['29'])}` : '').filter(Boolean)]);
  const ids = new Set(lines.map(({L}) => L.emp.id));
  add(G2, 'Số người có thu nhập', ids.size === ag.length ? 'ok' : 'err', `${ag.length} người trong báo cáo, ${ids.size} người trên bảng lương`);

  // 3. Kỳ nhập từ bảng lương DN: số DN so với luật
  const G3 = 'Số DN so với luật (kỳ nhập file)';
  const imp = lines.filter(({L}) => L.k.law);
  if(imp.length){
    const W = L => L.k.whole || L.k;   // dòng lương đã tách bảng thưởng: so số cả tháng với luật
    const dl = imp.filter(({L}) => Math.abs(W(L).tax - L.k.law.tax) > CC_TOL || Math.abs(W(L).net - L.k.law.net) > CC_TOL);
    const dT = imp.reduce((a, {L}) => a + W(L).tax - L.k.law.tax, 0);
    add(G3, 'Thuế, thực lĩnh trên file DN so với tính theo luật', dl.length ? 'warn' : 'ok',
      dl.length ? `${dl.length}/${imp.length} dòng lệch · thuế DN ${dT>=0?'cao':'thấp'} hơn luật ${m0(Math.abs(dT))}` : `${imp.length} dòng khớp luật`,
      dl.slice(0, 30).map(({per, L}) => `${who(per, L)}: thuế DN ${m0(W(L).tax)} / luật ${m0(L.k.law.tax)}; thực lĩnh DN ${m0(W(L).net)} / luật ${m0(L.k.law.net)}${(L.k.reasons||[]).length ? ' – '+L.k.reasons.slice(0,2).join('; ') : ''}`));
  }

  // 4. Hồ sơ nhân viên và kỳ lương
  const G4 = 'Hồ sơ & kỳ lương';
  const emps = c.employees.filter(e => ids.has(e.id));
  const noId = emps.filter(e => !e.mst && String(e.code||'').replace(/\D/g,'').length < 9);
  add(G4, 'MST/CCCD của người có thu nhập (cần cho quyết toán)', noId.length ? 'warn' : 'ok', noId.length ? `${noId.length} người chưa khai` : `${emps.length} người đã khai`, noId.map(e => e.name));
  const mstMap = {}; emps.forEach(e => { const k = String(e.mst||'').replace(/\D/g,''); if(k) (mstMap[k] = mstMap[k] || []).push(e.name); });
  const dup = Object.entries(mstMap).filter(([, v]) => v.length > 1);
  add(G4, 'MST/CCCD không trùng giữa các nhân viên', dup.length ? 'err' : 'ok', dup.length ? `${dup.length} mã bị trùng` : 'Không trùng', dup.map(([k, v]) => `${k}: ${v.join(', ')}`));
  const lost = [...ids].filter(id => !c.employees.find(e => e.id === id));
  add(G4, 'Dòng bảng lương có hồ sơ nhân viên', lost.length ? 'warn' : 'ok', lost.length ? `${lost.length} người trên bảng lương đã bị xóa khỏi danh sách NV` : 'Đủ hồ sơ',
    lost.map(id => (lines.find(({L}) => L.emp.id === id).L.emp.name)));
  const last = pers[pers.length-1], gap = allPers.filter(p => p < last && !c.payrolls[p]);
  add(G4, 'Kỳ lương liên tục từ tháng 1', gap.length ? 'warn' : 'ok', gap.length ? `Thiếu ${gap.length} tháng: ${gap.map(perLabel).join(', ')}` : `Đủ ${pers.length} tháng (${perLabel(pers[0])} – ${perLabel(last)})`);
  const open = pers.filter(p => !c.payrolls[p].locked);
  add(G4, 'Kỳ đã chốt', open.length ? 'warn' : 'ok', open.length ? `${open.length} kỳ chưa chốt (số còn thay đổi khi sửa hồ sơ NV): ${open.map(perLabel).join(', ')}` : `Cả ${pers.length} kỳ đã chốt`);
  return ccOut(y, pers, items);
}
function ccOut(y, pers, items){
  const n = {ok:0, warn:0, err:0}; items.forEach(i => n[i.st]++);
  return {y, pers, items, n};
}

function openCrossCheck(){
  const c = co(); if(!c){ toast('Chưa chọn công ty'); return; }
  const r = crossCheck(c, S.per.slice(0,4));
  const ic = {ok:'<span class="tag ok">Khớp</span>', warn:'<span class="tag w">Lưu ý</span>', err:'<span class="tag red">Lệch</span>'};
  let html = '', g = '';
  r.items.forEach(i => {
    if(i.grp !== g){ g = i.grp; html += `<h4 class="ccg">${esc(g)}</h4>`; }
    html += `<details class="cci ${i.st}" ${i.st==='err'?'open':''}><summary>${ic[i.st]} <b>${esc(i.name)}</b> – ${esc(i.msg)}</summary>${i.det.length ? `<ul>${i.det.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</details>`;
  });
  openModal(`<h3>Đối chiếu số liệu năm ${r.y} – ${esc(c.name)}</h3>
    <p class="note">${r.pers.length} kỳ lương · <b>${r.n.ok}</b> mục khớp · <b>${r.n.warn}</b> mục cần lưu ý · <b>${r.n.err}</b> mục lệch. Bấm vào từng mục để xem chi tiết.</p>
    <div class="ccl">${html}</div>
    <div class="bar" style="justify-content:flex-end"><button class="btn pri" onclick="closeModal()">Đóng</button></div>`);
}
