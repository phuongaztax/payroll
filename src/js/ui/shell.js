/* ui/shell.js
 * Khung giao diện: header, tab, render() điều phối, modal, toast.
 * Phụ thuộc: state, tất cả vXxx() của features
 */
/* ================= GIAO DIỆN CHUNG ================= */
const TABS = [['payroll','Bảng lương'],['import','Nhập & kiểm tra mẫu DN'],['timesheet','Chấm công'],['emps','Nhân viên'],['slips','Phiếu lương'],['reports','Báo cáo & Quyết toán'],['company','Thiết lập công ty'],['settings','Tham số luật'],['data','Dữ liệu']];
function renderHeader(){
  $('#selCo').innerHTML = S.companies.map(c=>`<option value="${c.id}" ${c.id===S.cur?'selected':''}>${esc(c.name)}</option>`).join('') + '<option value="__new">+ Thêm công ty mới…</option>';
  $('#selPer').value = S.per;
  $('#tabs').innerHTML = TABS.map(([k,t])=>`<button class="${S.tab===k?'on':''}" data-t="${k}">${t}</button>`).join('');
}
function render(){
  renderHeader();
  const c = co(); const v = $('#view');
  if(!c && !['settings','data'].includes(S.tab)){ v.innerHTML = `<div class="card"><h3>Chưa có công ty</h3><button class="btn pri" onclick="addCompany()">+ Thêm công ty</button></div>`; return; }
  ({import:vImport, payroll:vPayroll, timesheet:vTimesheet, emps:vEmps, slips:vSlips, reports:vReports, company:vCompany, settings:vSettings, data:vData})[S.tab](v, c);
  save();
}
function openModal(html){ $('#mbox').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal(){ $('#modal').classList.add('hidden'); }
function toast(t){ const el=$('#toast'); el.textContent=t; el.classList.add('on'); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('on'),2200); }
function initShell(){
  $('#tabs').addEventListener('click', e => { const t = e.target.dataset.t; if(t){ S.tab = t; render(); } });
  $('#selCo').addEventListener('change', e => { if(e.target.value==='__new'){ addCompany(); } else { S.cur = e.target.value; render(); } });
  $('#selPer').addEventListener('change', e => { if(e.target.value){ S.per = e.target.value; render(); } });
  $('#modal').addEventListener('mousedown', e => { if(e.target.id==='modal') closeModal(); });
}
