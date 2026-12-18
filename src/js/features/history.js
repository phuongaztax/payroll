/* features/history.js
 * "Quá trình HĐ & lương" của một nhân viên (nút Lịch sử ở tab Nhân viên): dòng thời gian các mốc
 * (ký HĐ / gia hạn, phụ lục, quyết định tăng lương, thay đổi phụ cấp), thêm mốc mới, xóa mốc.
 * Mốc đầu tiên tự tạo "Hồ sơ ban đầu" = giá trị trước khi ghi lịch sử, để các kỳ trước không bị tính lại theo mức mới.
 * Mốc hiệu lực giữa tháng → bảng lương tháng đó tách 2 dòng (engine/history.js, payroll-store).
 * Phụ thuộc: engine/history, core/constants (CONTRACTS, PAYTYPES), core/defaults (uid), ui/shell
 */
function histRowVals(c, v, prev){
  const fixed = c.items.filter(i => i.fixed && i.kind !== 'ded');
  const ch = (f, t, fmt) => { const a = v[f], b = prev ? prev[f] : undefined; const changed = prev && JSON.stringify(a) !== JSON.stringify(b);
    return a || a === 0 && changed ? `<div class="${changed ? 'hch' : 'mu'}">${t}: ${fmt ? fmt(a) : esc(a)}${changed && b !== undefined ? ` <small>(trước: ${fmt ? fmt(b) : esc(b||'')})</small>` : ''}</div>` : ''; };
  return ch('contract', 'Loại HĐ', x => esc((CONTRACTS[x] || {}).t || x)) + ch('position', 'Chức vụ') + ch('baseSalary', 'Lương CB', money) + ch('hourRate', 'Đơn giá giờ', money)
    + ch('bhSalary', 'Lương đóng BH', x => pm(x) ? money(x) : 'tự tính')
    + fixed.map(it => { const a = pm((v.allow||{})[it.id]), b = prev ? pm((prev.allow||{})[it.id]) : a;
        return a || a !== b ? `<div class="${prev && a !== b ? 'hch' : 'mu'}">${esc(it.name)}: ${money(a)}${prev && a !== b ? ` <small>(trước: ${money(b)})</small>` : ''}</div>` : ''; }).join('');
}

function openHist(empId){
  const c = co(), e = c.employees.find(x => x.id === empId); if(!e) return;
  const h = histSorted(e), fixed = c.items.filter(i => i.fixed && i.kind !== 'ded'), cur = histVals(e);
  const dt = d => d ? d.split('-').reverse().join('/') : '';
  const rows = h.map((x, i) => `<tr><td class="nw"><b>${dt(x.from)}</b>${x.to ? `<br><small>đến ${dt(x.to)}</small>` : ''}</td>
    <td>${esc(HIST_KINDS[x.kind] || x.kind)}${x.no ? `<br><small>Số ${esc(x.no)}${x.signed ? ' ngày '+dt(x.signed) : ''}</small>` : ''}${x.note ? `<br><small class="mu">${esc(x.note)}</small>` : ''}</td>
    <td>${histRowVals(c, x.v || {}, i ? h[i-1].v : null)}</td>
    <td>${i ? `<button class="btn sm red" onclick="delHist('${e.id}','${x.id}')">Xóa</button>` : ''}</td></tr>`).join('');
  const sel = (n, obj, val) => `<select name="${n}">${Object.entries(obj).map(([k, t]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${esc(typeof t === 'string' ? t : t.t)}</option>`).join('')}</select>`;
  const inp = (n, l, val, type) => `<label class="f">${l}<input name="${n}" type="${type||'text'}" value="${esc(type ? (val||'') : (typeof val === 'number' ? (val ? m0(val) : '') : (val||'')))}"></label>`;
  const kinds = Object.fromEntries(Object.entries(HIST_KINDS).filter(([k]) => k !== 'goc'));
  openModal(`<h2>Quá trình HĐ & lương – ${esc(e.name)}</h2>
    <p class="note">Mỗi lần ký HĐ, gia hạn, ký phụ lục, tăng lương hay đổi phụ cấp: thêm một mốc kèm ngày hiệu lực. Bảng lương tự lấy đúng mức của từng kỳ (kỳ đã chốt giữ nguyên).
    Mốc hiệu lực <b>giữa tháng</b> → bảng lương tháng đó tách 2 dòng theo ngày (BH và phụ cấp cố định không theo công tính 1 lần ở dòng mức mới; thuế lũy tiến gộp cả tháng, giảm trừ gia cảnh 1 lần).</p>
    ${h.length ? `<div class="tw"><table class="hist"><thead><tr><th>Hiệu lực</th><th>Loại mốc / văn bản</th><th>Giá trị áp dụng</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<p class="note">Chưa có mốc nào. Khi lưu mốc đầu tiên, hồ sơ hiện tại được ghi thành mốc <b>Hồ sơ ban đầu</b>${e.start ? ' (từ ngày vào làm '+dt(e.start)+')' : ''}.</p>`}
    <h3 style="margin-top:14px">+ Thêm mốc thay đổi</h3>
    <form id="hf"><div class="grid">
      <label class="f">Loại mốc${sel('kind', kinds, 'qd')}</label>${inp('from', 'Ngày hiệu lực', '', 'date')}
      ${inp('no', 'Số HĐ / phụ lục / quyết định', '')}${inp('signed', 'Ngày ký', '', 'date')}${inp('to', 'HĐ đến ngày (nếu có thời hạn)', '', 'date')}${inp('note', 'Ghi chú', '')}
    </div><h3 class="note" style="margin-top:10px">Giá trị áp dụng từ ngày hiệu lực (đã điền sẵn mức hiện tại, chỉ sửa phần thay đổi)</h3><div class="grid">
      <label class="f">Loại hợp đồng${sel('contract', CONTRACTS, cur.contract)}</label>${inp('position', 'Chức vụ', cur.position)}
      ${inp('baseSalary', 'Lương cơ bản', cur.baseSalary)}${inp('hourRate', 'Đơn giá giờ', cur.hourRate)}${inp('bhSalary', 'Lương đóng BH (trống = tự tính)', cur.bhSalary)}
      ${fixed.map(it => inp('allow.'+it.id, it.name, (cur.allow||{})[it.id]||0)).join('')}
    </div><div class="bar" style="margin-top:12px"><button type="submit" class="btn pri">Lưu mốc</button><button type="button" class="btn" onclick="closeModal()">Đóng</button></div></form>`);
  const f = $('#hf');
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const g = n => f.elements[n].value.trim();
    if(!g('from')){ alert('Nhập ngày hiệu lực'); return; }
    const v = {contract: g('contract'), payType: cur.payType, position: g('position'), baseSalary: pm(g('baseSalary')), hourRate: pm(g('hourRate')), bhSalary: pm(g('bhSalary')), allow: Object.assign({}, cur.allow)};
    fixed.forEach(it => v.allow[it.id] = pm(g('allow.'+it.id)));
    e.hist = e.hist || [];
    if(!e.hist.length){
      const f0 = e.start && e.start < g('from') ? e.start : '2000-01-01';
      e.hist.push({id: uid(), from: f0, kind: 'goc', no: '', signed: '', to: '', note: 'Ghi tự động khi bắt đầu ghi lịch sử', v: cur});
    }
    if(e.hist.some(x => x.from === g('from'))){ if(!confirm('Đã có mốc cùng ngày hiệu lực. Thay bằng mốc này?')) return; e.hist = e.hist.filter(x => x.from !== g('from')); }
    e.hist.push({id: uid(), from: g('from'), kind: g('kind'), no: g('no'), signed: g('signed'), to: g('to'), note: g('note'), v});
    histApplyLatest(e);
    const mid = g('from').slice(8) !== '01';
    render(); openHist(e.id); toast(mid ? 'Đã lưu mốc – tháng '+perLabel(g('from').slice(0,7))+' sẽ tách 2 dòng (bảng lương chưa chốt: bấm "Cập nhật danh sách NV")' : 'Đã lưu mốc');
  });
}
function delHist(empId, hid){
  const c = co(), e = c.employees.find(x => x.id === empId); if(!e || !confirm('Xóa mốc này? Các kỳ chưa chốt sẽ tính lại theo các mốc còn lại.')) return;
  e.hist = (e.hist||[]).filter(x => x.id !== hid);
  if(e.hist.length === 1 && e.hist[0].kind === 'goc') e.hist = [];   // chỉ còn hồ sơ ban đầu → bỏ lịch sử
  histApplyLatest(e); render(); openHist(e.id);
}
