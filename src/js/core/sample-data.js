/* core/sample-data.js
 * Công ty mẫu để dùng thử.
 * Phụ thuộc: defaults, period
 */
function sampleCompany(){
  const c = {id:uid(), name:'Công ty TNHH Mẫu ABC (dữ liệu mẫu)', mst:'0312345678', address:'TP. Hồ Chí Minh', region:'I',
    stdDays:26, stdMode:'t2t7', kpcd:true, tnld:0.5, items:defItems(),
    products:[{id:'spA', name:'Sản phẩm A', unit:'cái', price:15000},{id:'spB', name:'Sản phẩm B', unit:'cái', price:22000}],
    employees:[], payrolls:{}, timesheets:{}};
  const E = c.employees;
  E.push(newEmp({code:'079085001234', name:'Nguyễn Văn An', position:'Giám đốc', dept:'Ban GĐ', contract:'khongxdth', baseSalary:30000000, deps:2, allow:{pc_cv:3000000, an_ca:1200000, dthoai:500000}}));
  E.push(newEmp({code:'079190002345', name:'Trần Thị Bình', position:'Kế toán', dept:'Kế toán', contract:'xdth', baseSalary:12000000, deps:1, union:true, allow:{pc_tn:1000000, an_ca:1200000}}));
  E.push(newEmp({code:'079095003456', name:'Lê Văn Cường', position:'NV kinh doanh', dept:'Kinh doanh', contract:'xdth', baseSalary:8000000, kpiBase:3000000, commRate:2, allow:{an_ca:1200000, xang:800000}}));
  E.push(newEmp({code:'079198004567', name:'Phạm Thị Dung', position:'Công nhân', dept:'Sản xuất', contract:'xdth', payType:'product', baseSalary:0, bhSalary:6000000, allow:{an_ca:1200000}}));
  E.push(newEmp({code:'079200005678', name:'Hoàng Văn Em', position:'LĐ thời vụ', dept:'Sản xuất', contract:'duoi3', payType:'hour', hourRate:40000, bhSalary:5310000}));
  E.push(newEmp({code:'079088006789', name:'Đỗ Minh Phúc', position:'Cộng tác viên', dept:'Kinh doanh', contract:'ctv', payType:'khoan', joinBH:false}));
  E.push(newEmp({code:'079092007890', name:'Võ Thị Giang', position:'NV hành chính (bán thời gian)', dept:'Hành chính', contract:'xdth', baseSalary:7000000, multiPlace:true, bhyt:false, selfDeduct:false, allow:{an_ca:1200000}}));
  const per = '2026-12', rows = {};
  E.forEach(e => rows[e.id] = newRow(c, e, per));
  rows[E[0].id].vars.thuong = 5000000;
  rows[E[1].id].ot150 = 8; rows[E[1].id].advance = 2000000;
  rows[E[2].id].sales = 250000000; rows[E[2].id].kpiPct = 110;
  rows[E[3].id].prod = {spA:900, spB:120}; rows[E[3].id].night = 16;
  rows[E[4].id].hours = 180; rows[E[4].id].days = 23;
  rows[E[1].id].leave = 1; rows[E[1].id].days = 26;
  rows[E[5].id].khoan = 8000000;
  rows[E[6].id].days = 25;
  // bảng chấm công mẫu T2–T7
  const ts = {}, nd = 31; E.forEach(e => { if(e.payType==='khoan') return; let row=''; for(let d=1; d<=nd; d++){ const w = new Date(2026, 11, d).getDay(); row += w===0 ? ' ' : 'X'; } ts[e.id] = row; });
  c.timesheets[per] = ts;
  c.payrolls[per] = {rows, locked:false};
  return c;
}
