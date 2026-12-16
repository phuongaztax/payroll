/* core/defaults.js
 * Giá trị mặc định: tham số luật, danh mục khoản, nhân viên mới.
 * Phụ thuộc: constants
 */
function defSettings(){
  const min = {I:5310000, II:4730000, III:4140000, IV:3700000};
  return {
    selfDed:15500000, depDed:6200000,
    brackets:[[10000000,5],[30000000,10],[60000000,20],[100000000,30],[0,35]],
    params:[
      {from:'2026-01', ref:2340000, anCa:730000, vangLai:2000000, min:{...min}},
      {from:'2026-07', ref:2530000, anCa:1200000, vangLai:5000000, min:{...min}}
    ],
    nld:{bhxh:8, bhyt:1.5, bhtn:1},
    dn:{bhxh:14, om:3, bhyt:3, bhtn:1, kpcd:2},
    otFull:true, flat:10, nonres:20, floorMin:true, unionRate:1
  };
}
function defItems(){
  return [
    {id:'pc_cv', name:'Phụ cấp chức vụ', kind:'allow', fixed:true, prorate:true, bh:true, tax:'full'},
    {id:'pc_tn', name:'Phụ cấp trách nhiệm', kind:'allow', fixed:true, prorate:true, bh:true, tax:'full'},
    {id:'an_ca', name:'Phụ cấp ăn ca', kind:'allow', fixed:true, prorate:true, bh:false, tax:'anca'},
    {id:'xang', name:'Hỗ trợ xăng xe', kind:'allow', fixed:true, prorate:false, bh:false, tax:'full'},
    {id:'dthoai', name:'Hỗ trợ điện thoại', kind:'allow', fixed:true, prorate:false, bh:false, tax:'full'},
    {id:'thuong', name:'Thưởng', kind:'allow', fixed:false, bh:false, tax:'full'},
    {id:'trocap', name:'Trợ cấp khác', kind:'allow', fixed:false, bh:false, tax:'full'},
    {id:'mienthue', name:'Khoản miễn thuế khác', kind:'allow', fixed:false, bh:false, tax:'exempt'},
    {id:'kt_khac', name:'Khấu trừ khác', kind:'ded', fixed:false}
  ];
}
function uid(){ return Math.random().toString(36).slice(2,9); }
function newEmp(o){
  return Object.assign({id:uid(), code:'', name:'', mst:'', dept:'', position:'', contract:'xdth', payType:'month',
    baseSalary:0, hourRate:0, bhSalary:0, joinBH:true, bhyt:true, deps:0, selfDeduct:true, multiPlace:false,
    commit08:false, union:false, taxMethod:'auto', kpiBase:0, commRate:0, allow:{}, start:'', end:'', active:true, bank:''}, o||{});
}
