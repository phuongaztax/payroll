/* features/import/demo.js
 * Kiểm tra mẫu DN – sinh file thử nghiệm có lỗi cố ý.
 * Phụ thuộc: parser, view, engine/law
 */
/* ---- File thử nghiệm có lỗi cố ý ---- */
function impDemoWB(){
  const p = P(S.per), per = perLabel(S.per);
  const emps = [
    {n:'Nguyễn Thị Hoa', id:'001190012345', cv:'Kế toán', base:20000000, d:26, tn:2000000, an:1200000, xx:1000000, ot:0, deps:1, adv:0, f:{}},
    {n:'Trần Văn Hùng', id:'001088023456', cv:'Trưởng phòng KD', base:25000000, d:26, tn:3000000, an:1200000, xx:1500000, ot:0, deps:2, adv:3000000, f:{oldGT:1}},
    {n:'Lê Thị Mai', id:'001195034567', cv:'NV kinh doanh', base:12000000, d:25, tn:0, an:1200000, xx:800000, ot:2000000, deps:0, adv:0, f:{taxOT:1}},
    {n:'Phạm Quốc Bảo', id:'001199045678', cv:'NV kho', base:4500000, d:26, tn:500000, an:1200000, xx:0, ot:600000, deps:0, adv:0, f:{lowBH:1}},
    {n:'Võ Thanh Tâm', id:'001192056789', cv:'NV hành chính', base:15000000, d:26, tn:0, an:1200000, xx:0, ot:0, deps:0, adv:0, f:{ancaOld:1}},
    {n:'Đặng Minh Khoa', id:'001085067890', cv:'Giám đốc', base:60000000, d:26, tn:5000000, an:1200000, xx:2000000, ot:0, deps:0, adv:0, f:{old7:1}}
  ];
  const rows = emps.map((e,i) => {
    const main = Math.round(e.base/26*e.d), gross = main + e.tn + e.an + e.xx + e.ot;
    const bhb = e.f.lowBH ? e.base+e.tn : Math.max(e.base+e.tn, p.min.I), bx = Math.min(bhb, 20*p.ref);
    const bh = [Math.round(bx*.08), Math.round(bx*.015), Math.round(Math.min(bhb,20*p.min.I)*.01)];
    const gt = e.f.oldGT ? 11000000 + e.deps*4400000 : 15500000 + e.deps*6200000;
    const ex = (e.f.taxOT?0:e.ot) + Math.min(e.an, e.f.ancaOld?730000:p.anCa);
    const tnct = gross - ex, tntt = Math.max(0, tnct - bh[0]-bh[1]-bh[2] - gt);
    const tax = Math.round(e.f.old7 ? progTaxWith(tntt, OLD7) : progTaxWith(tntt, S.settings.brackets));
    return [i+1, e.n, e.id, e.cv, e.base, 26, e.d, main, e.tn, e.an, e.xx, e.ot, gross, bhb, ...bh, e.deps, gt, tnct, tntt, tax, e.adv, gross-bh[0]-bh[1]-bh[2]-tax-e.adv, ''];
  });
  const H1 = ['STT','Họ và tên','Số CCCD','Chức vụ','Lương cơ bản','Ngày công chuẩn','Ngày công thực tế','Lương thực tế','Phụ cấp','Phụ cấp','Phụ cấp','Tiền tăng ca','Tổng thu nhập','Các khoản trích theo lương','Các khoản trích theo lương','Các khoản trích theo lương','Các khoản trích theo lương','Số người phụ thuộc','Giảm trừ gia cảnh','Thu nhập chịu thuế','Thu nhập tính thuế','Thuế TNCN','Tạm ứng','Thực lĩnh','Ký nhận'];
  const H2 = ['','','','','','','','','Trách nhiệm','Ăn ca','Xăng xe','','','Lương đóng BH','BHXH 8%','BHYT 1,5%','BHTN 1%','','','','','','','',''];
  const ws1 = XLSX.utils.aoa_to_sheet([['CÔNG TY TNHH THƯƠNG MẠI XYZ (file thử nghiệm)'],['BẢNG THANH TOÁN TIỀN LƯƠNG THÁNG '+per],[], H1.map((x,i)=> (i>=8&&i<=10)||(i>=13&&i<=16) ? x : x), H2, ...rows]);
  const merges = [{s:{r:3,c:8},e:{r:3,c:10}},{s:{r:3,c:13},e:{r:3,c:16}}];
  H1.forEach((x,i)=>{ if(!H2[i]) merges.push({s:{r:3,c:i},e:{r:4,c:i}}); });
  ws1['!merges'] = merges; ws1['!cols'] = H1.map((x,i)=>({wch:i===1?20:13}));
  // chỉ giữ chữ ở ô đầu của vùng gộp như Excel thật
  [9,10,14,15,16].forEach(ci=>{ const a = XLSX.utils.encode_cell({r:3,c:ci}); if(ws1[a]) ws1[a] = {t:'s', v:''}; });
  H1.forEach((x,i)=>{ if(!H2[i]){ const a = XLSX.utils.encode_cell({r:4,c:i}); ws1[a] = {t:'s', v:''}; } });
  const kp = [[emps[0], 3000000, 0],[emps[2], 0, 5000000],[emps[5], 10000000, 0]];
  const ws2 = XLSX.utils.aoa_to_sheet([['CÔNG TY TNHH THƯƠNG MẠI XYZ'],['BẢNG THƯỞNG KPI & DOANH SỐ THÁNG '+per],[],['STT','Họ tên','CCCD','Thưởng KPI','Thưởng doanh số','Tổng thưởng','Thuế TNCN','Thực nhận'],
    ...kp.map(([e,a,b],i)=>{ const tax = i===2 ? Math.round((a+b)*0.1) : 0; return [i+1, e.n, e.id, a, b, a+b, tax, a+b-tax]; })]);
  ws2['!cols'] = [{wch:5},{wch:20},{wch:15},{wch:14},{wch:16},{wch:14},{wch:12},{wch:14}];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws1, 'Luong T'+S.per.slice(5)); XLSX.utils.book_append_sheet(wb, ws2, 'Thuong KPI T'+S.per.slice(5));
  return wb;
}
function impDemo(download){
  if(!needX()) return; const wb = impDemoWB(); const name = 'File_thu_XYZ_'+S.per+'.xlsx';
  if(download){ XLSX.writeFile(wb, name); return; }
  const buf = XLSX.write(wb, {type:'array', bookType:'xlsx'}); impAddBuf(name, buf);
  const c = co(); const f = IMP.files.find(x=>x.name===name);
  f.sheets.forEach((sh, si) => { if(!sh.tpl){ const ps = parseSheet(impSheet(IMP.files.indexOf(f), si)); const kind = /thuong/i.test(nz(sh.name)) ? 'bonus' : 'salary';
    const t = {id:uid(), name:(kind==='bonus'?'Bảng thưởng KPI – XYZ':'Bảng lương – XYZ'), kind, h:ps.h, std:'', cols:autoCols(ps), sig:sigOf(ps.labels)}; c.templates.push(t); sh.tpl = t.id; } });
  render(); toast('Đã nạp file thử và tự thiết lập mẫu – bấm "Tính lại & đối chiếu"');
}
