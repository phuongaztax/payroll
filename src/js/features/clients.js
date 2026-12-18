/* features/clients.js
 * Màn "Chọn công ty để làm việc": danh sách khách hàng (DN), tìm theo tên/MST,
 * tình trạng bảng lương kỳ đang chọn, nút Mở / Sửa / Xóa từng khách hàng.
 * Không nằm trong TABS: là màn riêng, ẩn thanh tab và thanh công ty/kỳ lương khi đang mở.
 * Phụ thuộc: ui/session (isAdmin), core/state, core/utils, engine/period (activeIn), engine/payroll-store, ui/shell,
 *            features/company (addCompany, delCompany), features/data (addSample)
 */

const CLI_COLORS = ['#6d5bd0','#e8832a','#0b8f6a','#2f6fd6','#c0392b','#8e44ad','#16a085','#d35400'];
function cliColor(s){ let h = 0; for(const ch of String(s)) h = (h*31 + ch.charCodeAt(0)) >>> 0; return CLI_COLORS[h % CLI_COLORS.length]; }
function cliInitial(name){ const w = String(name||'?').replace(/^(công ty|cty|cong ty)\s+(tnhh|cổ phần|cp)?\s*/i,'').trim(); return (w[0]||'?').toUpperCase(); }

/* Tình trạng bảng lương của một công ty ở kỳ per (chỉ đọc, không tạo kỳ) */
function cliStatus(c, per){
  const pr = c.payrolls && c.payrolls[per];
  const emps = c.employees.filter(e => activeIn(e, per)).length;
  const locked = Object.values(c.payrolls||{}).filter(p => p && p.locked).length;
  if(!pr) return {emps, locked, st:'none', net:0, n:0};
  const lines = payrollLines(c, per);
  return {emps, locked, st: pr.locked ? 'locked' : 'open', net: sumLines(lines).net, n: lines.length};
}

function vClients(v){
  const per = S.per, cs = S.companies;
  const stTag = {none:'<span class="tag gr">Chưa lập kỳ</span>', open:'<span class="tag w">Đang lập</span>', locked:'<span class="tag ok">Đã chốt</span>'};
  const rows = cs.map(c => {
    const s = cliStatus(c, per), on = c.id === S.cur;
    return `<tr data-q="${esc(nz(c.name+' '+(c.mst||'')))}" class="${on?'cur':''}">
      <td><div class="cli"><span class="av" style="background:${cliColor(c.id+c.name)}">${esc(cliInitial(c.name))}</span>
        <div><b>${esc(c.name)}</b><div class="mu">MST: ${esc(c.mst||'—')} · Vùng ${esc(c.region||'I')}${on?' <span class="tag ok">đang mở</span>':''}</div>
        <div class="mu">${stTag[s.st]} Kỳ ${per.slice(5)}/${per.slice(0,4)}${s.n?` · ${s.n} dòng`:''} · ${s.locked} kỳ đã chốt</div></div></div></td>
      <td class="n">${s.emps}</td>
      <td class="n">${s.st==='none' ? '–' : money(s.net)}</td>
      <td class="c nw"><button class="btn pri" onclick="openClient('${c.id}')">Mở</button> <button class="btn" onclick="editClient('${c.id}')">Sửa</button>${isAdmin()?` <button class="btn red" onclick="delCompany('${c.id}')">Xóa</button>`:''}</td></tr>`;
  }).join('');
  v.innerHTML = `<div class="card clients">
    <h2>Chọn công ty để làm việc</h2>
    <p class="note">Bấm <b>Mở</b> ở công ty muốn làm việc. Thêm công ty mới bằng nút <b>+ Thêm khách hàng</b>. Tra cứu theo tên hoặc mã số thuế. Muốn đổi khách hàng khi đang làm việc, bấm <b>☰ Danh sách khách hàng</b> trên đầu trang.</p>
    <div class="bar"><button class="btn pri" onclick="addCompany()">+ Thêm khách hàng</button><button class="btn" onclick="addSample()">+ Công ty mẫu dùng thử</button><button class="btn" onclick="S.tab='data';render()">Sao lưu &amp; khôi phục</button></div>
    <div class="bar"><input id="cliQ" type="search" placeholder="Tìm kiếm tên, mã số thuế" class="cliq">
      <label class="ck">Kỳ lương <input id="cliPer" type="month" value="${per}"></label><span class="mu" id="cliN">${cs.length}/${cs.length} khách hàng</span></div>
    ${cs.length ? `<div class="tw"><table class="clist"><thead><tr><th>Khách hàng · tình trạng bảng lương</th><th>NV đang làm</th><th>Tổng thực lĩnh kỳ</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<p>Chưa có khách hàng nào. Bấm <b>+ Thêm khách hàng</b> hoặc dùng công ty mẫu để thử.</p>`}
  </div>`;
  const q = v.querySelector('#cliQ');
  if(q) q.addEventListener('input', () => {
    const k = nz(q.value); let n = 0;
    v.querySelectorAll('tr[data-q]').forEach(tr => { const ok = !k || tr.dataset.q.includes(k); tr.style.display = ok ? '' : 'none'; if(ok) n++; });
    v.querySelector('#cliN').textContent = `${n}/${cs.length} khách hàng`;
  });
  const p = v.querySelector('#cliPer');
  if(p) p.addEventListener('change', () => { if(p.value){ S.per = p.value; render(); } });
}
function openClient(id){ S.cur = id; S.tab = 'payroll'; render(); }
function editClient(id){ S.cur = id; S.tab = 'company'; render(); }
