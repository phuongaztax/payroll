/* features/payroll/actions.js
 * Tab Bảng lương: lập kỳ, chép kỳ trước, chốt/mở chốt, xóa kỳ.
 * Phụ thuộc: engine/payroll-store, ui/shell
 */
function createPayroll(copy){
  const c = co(); const pr = getPayroll(c, S.per, true);
  if(copy){
    const prev = c.payrolls[prevPer(S.per)];
    Object.keys(pr.rows).forEach(id => { if(prev.rows[id]) pr.rows[id] = JSON.parse(JSON.stringify(prev.rows[id])); });
  }
  render(); toast('Đã lập bảng lương '+perLabel(S.per));
}
function addMissing(){ getPayroll(co(), S.per); render(); toast('Đã cập nhật danh sách nhân viên đang làm việc'); }
function lockPayroll(){
  const c = co(), pr = c.payrolls[S.per];
  pr.snap = payrollLines(c, S.per); pr.locked = true; render(); toast('Đã chốt – số liệu kỳ này được giữ nguyên');
}
function unlockPayroll(){ if(co().payrolls[S.per].src==='import'){ alert('Kỳ này nhập từ file của doanh nghiệp (giữ số DN). Muốn sửa: sửa file rồi nhập lại, hoặc xóa kỳ để lập bảng lương mới.'); return; } if(!confirm('Mở chốt sẽ tính lại theo hồ sơ NV và tham số hiện tại. Tiếp tục?')) return; const pr = co().payrolls[S.per]; pr.locked=false; delete pr.snap; render(); }
function deletePayroll(){ if(!confirm('Xóa toàn bộ bảng lương tháng '+perLabel(S.per)+'?')) return; delete co().payrolls[S.per]; render(); }
