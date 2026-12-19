/* ui/shell.js
 * Khung giao diện: header, tab, render() điều phối, modal, toast.
 * Phụ thuộc: state, tất cả vXxx() của features
 */
/* ================= GIAO DIỆN CHUNG ================= */
const TABS = [['payroll','Bảng lương'],['import','Nhập & kiểm tra mẫu DN'],['timesheet','Chấm công'],['emps','Nhân viên'],['income','Thu nhập NV'],['slips','Phiếu lương'],['reports','Báo cáo & Quyết toán'],['acct','Hạch toán & chi trả'],['company','Thiết lập công ty'],['settings','Tham số luật'],['data','Dữ liệu']];
function renderHeader(){
  // Dưới menu: công ty đang làm việc + bộ lọc kỳ lương (đổi công ty qua nút ☰ Danh sách khách hàng)
  const c = co();
  $('#ctxName').textContent = c ? c.name : 'Chưa chọn công ty';
  $('#ctxMst').textContent = c && c.mst ? '· MST ' + c.mst : '';
  $('#selPer').innerHTML = perOpts(S.per);
  $('#tabs').innerHTML = TABS.filter(([k]) => isAdmin() || !ADMIN_TABS.includes(k)).map(([k,t])=>`<button class="${S.tab===k?'on':''}" data-t="${k}">${t}</button>`).join('');
}
function render(){
  renderHeader();
  if(shellBoot){ shellBoot = false; S.tab = 'clients'; }   // mở app luôn vào màn chọn khách hàng
  const c = co(); const v = $('#view');
  if(!c && !['settings','data'].includes(S.tab)) S.tab = 'clients';
  if(!isAdmin() && ADMIN_TABS.includes(S.tab)) S.tab = 'clients';
  if(S.tab==='clients'){ $('body').classList.add('pick'); vClients(v); save(); return; }
  $('body').classList.remove('pick');
  ({import:vImport, payroll:vPayroll, timesheet:vTimesheet, emps:vEmps, income:vIncome, slips:vSlips, reports:vReports, acct:vAcct, company:vCompany, settings:vSettings, data:vData})[S.tab](v, c);
  save();
}
function openModal(html){ $('#mbox').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal(){ $('#modal').classList.add('hidden'); }
function toast(t){ const el=$('#toast'); el.textContent=t; el.classList.add('on'); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('on'),2200); }
let shellBoot = false;
function initShell(){
  shellBoot = true;
  renderUserBar();
  $('#bClients').addEventListener('click', () => { S.tab = 'clients'; render(); });
  $('#tabs').addEventListener('click', e => { const t = e.target.dataset.t; if(t){ S.tab = t; render(); } });
  $('#bCheck').addEventListener('click', () => openCrossCheck());
  $('#selPer').addEventListener('change', e => { if(e.target.value){ S.per = e.target.value; render(); } });
  $('#modal').addEventListener('mousedown', e => { if(e.target.id==='modal') closeModal(); });
}
