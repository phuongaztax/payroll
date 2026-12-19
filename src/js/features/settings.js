/* features/settings.js
 * Tab Tham số luật: giảm trừ, biểu thuế, mốc tham số, tỷ lệ BH.
 * Phụ thuộc: core/defaults, ui/shell
 */
/* ================= TAB THAM SỐ LUẬT ================= */
function vSettings(v){
  const s = S.settings;
  v.innerHTML = `<div class="card"><h3>Giảm trừ gia cảnh & biểu thuế lũy tiến (tháng)</h3><div class="grid">
    <label class="f">Giảm trừ bản thân<input data-s="selfDed" value="${m0(s.selfDed)}"></label>
    <label class="f">Giảm trừ mỗi người phụ thuộc<input data-s="depDed" value="${m0(s.depDed)}"></label>
    <label class="f">Thuế suất khấu trừ vãng lai (%)<input data-s="flat" value="${s.flat}"></label>
    <label class="f">Thuế suất cá nhân không cư trú (%)<input data-s="nonres" value="${s.nonres}"></label></div>
    <table style="margin-top:10px;width:auto"><thead><tr><th>Bậc</th><th>Thu nhập tính thuế/tháng đến (0 = không giới hạn)</th><th>Thuế suất %</th></tr></thead><tbody>
    ${s.brackets.map((b,i)=>`<tr><td class="c">${i+1}</td><td><input data-b="${i}" data-j="0" value="${m0(b[0])}"></td><td><input data-b="${i}" data-j="1" value="${b[1]}"></td></tr>`).join('')}</tbody></table>
    <label class="ck" style="margin-top:10px"><input type="checkbox" data-s="otFull" ${s.otFull?'checked':''}> Miễn thuế toàn bộ tiền lương làm thêm giờ, làm đêm (Luật Thuế TNCN 2025 – cá nhân cư trú từ kỳ tính thuế 2026, không cư trú từ 01/7/2026). Bỏ tick = chỉ miễn phần trả cao hơn.</label></div>
  <div class="card"><h3>Tham số theo thời điểm áp dụng</h3>
    <p class="note">Kỳ lương dùng dòng có "Từ kỳ" gần nhất ≤ kỳ lương. Thêm dòng mới khi Nhà nước điều chỉnh (ví dụ lương tối thiểu vùng năm 2027).</p>
    <div class="tw"><table><thead><tr><th>Từ kỳ</th><th>Mức tham chiếu / lương cơ sở</th><th>Ăn ca miễn thuế tối đa</th><th>Ngưỡng khấu trừ 10%/lần</th><th>LTT vùng I</th><th>Vùng II</th><th>Vùng III</th><th>Vùng IV</th><th></th></tr></thead><tbody>
    ${s.params.map((p,i)=>`<tr data-pi="${i}"><td><select data-k="from" style="min-width:130px">${perOpts(p.from)}</select></td><td><input data-k="ref" value="${m0(p.ref)}"></td><td><input data-k="anCa" value="${m0(p.anCa)}"></td><td><input data-k="vangLai" value="${m0(p.vangLai)}"></td>
      ${['I','II','III','IV'].map(r=>`<td><input data-k="min.${r}" value="${m0(p.min[r])}"></td>`).join('')}<td><button class="btn sm red" onclick="delParam(${i})">Xóa</button></td></tr>`).join('')}
    </tbody></table></div><button class="btn" style="margin-top:8px" onclick="addParam()">+ Thêm mốc mới</button></div>
  <div class="card"><h3>Tỷ lệ trích bảo hiểm (%)</h3><div class="grid">
    <label class="f">NLĐ – BHXH<input data-r="nld.bhxh" value="${s.nld.bhxh}"></label><label class="f">NLĐ – BHYT<input data-r="nld.bhyt" value="${s.nld.bhyt}"></label><label class="f">NLĐ – BHTN<input data-r="nld.bhtn" value="${s.nld.bhtn}"></label>
    <label class="f">DN – BHXH hưu trí, tử tuất<input data-r="dn.bhxh" value="${s.dn.bhxh}"></label><label class="f">DN – Ốm đau, thai sản<input data-r="dn.om" value="${s.dn.om}"></label>
    <label class="f">DN – BHYT<input data-r="dn.bhyt" value="${s.dn.bhyt}"></label><label class="f">DN – BHTN<input data-r="dn.bhtn" value="${s.dn.bhtn}"></label><label class="f">DN – KPCĐ<input data-r="dn.kpcd" value="${s.dn.kpcd}"></label>
    <label class="f">Đoàn phí NLĐ (% lương đóng BH)<input data-s="unionRate" value="${s.unionRate}"></label></div>
    <label class="ck" style="margin-top:8px"><input type="checkbox" data-s="floorMin" ${s.floorMin?'checked':''}> Lương đóng BH không thấp hơn lương tối thiểu vùng</label>
    <p class="note">TNLĐ-BNN (0,5% hoặc 0,3%) khai riêng từng công ty ở "Thiết lập công ty".</p>
    <button class="btn red" onclick="resetSettings()">Khôi phục tham số mặc định 2026</button></div>`;
  v.querySelectorAll('[data-s]').forEach(el => el.addEventListener('change', () => {
    const k = el.dataset.s; s[k] = el.type==='checkbox' ? el.checked : (['selfDed','depDed'].includes(k) ? pm(el.value) : pq(el.value)); save(); toast('Đã lưu tham số');
  }));
  v.querySelectorAll('[data-b]').forEach(el => el.addEventListener('change', () => { s.brackets[+el.dataset.b][+el.dataset.j] = +el.dataset.j ? pq(el.value) : pm(el.value); save(); toast('Đã lưu'); }));
  v.querySelectorAll('[data-r]').forEach(el => el.addEventListener('change', () => { const [a,b] = el.dataset.r.split('.'); s[a][b] = pq(el.value); save(); toast('Đã lưu'); }));
  v.querySelectorAll('tr[data-pi] input, tr[data-pi] select').forEach(el => el.addEventListener('change', () => {
    const p = s.params[+el.closest('tr').dataset.pi], k = el.dataset.k;
    if(k==='from') p.from = el.value; else if(k.startsWith('min.')) p.min[k.slice(4)] = pm(el.value); else p[k] = pm(el.value);
    save(); toast('Đã lưu');
  }));
}
function addParam(){ const s = S.settings; const last = JSON.parse(JSON.stringify(s.params[s.params.length-1])); last.from = (+last.from.slice(0,4)+1)+'-01'; s.params.push(last); render(); }
function delParam(i){ if(S.settings.params.length<2){ alert('Cần ít nhất 1 mốc'); return; } S.settings.params.splice(i,1); render(); }
function resetSettings(){ if(confirm('Khôi phục toàn bộ tham số luật về mặc định năm 2026?')){ S.settings = defSettings(); render(); } }
