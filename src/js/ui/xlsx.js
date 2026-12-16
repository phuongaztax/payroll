/* ui/xlsx.js
 * Hỗ trợ thư viện SheetJS (XLSX): kiểm tra đã tải, định dạng số.
 * Phụ thuộc: XLSX (CDN)
 */
function needX(){ if(!window.XLSX){ alert('Chưa tải được thư viện Excel (cần kết nối mạng). Hãy thử lại.'); return false; } return true; }
function numFmt(ws, r0, r1, c0, c1){
  for(let r=r0; r<=r1; r++) for(let cc=c0; cc<=c1; cc++){ const a = XLSX.utils.encode_cell({r, c:cc}); if(ws[a] && typeof ws[a].v==='number') ws[a].z = '#,##0'; }
}
