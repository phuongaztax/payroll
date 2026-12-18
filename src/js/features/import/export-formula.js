/* features/import/export-formula.js
 * Kiểm tra mẫu DN – ghi công thức Excel chuẩn vào file của DN.
 * Phụ thuộc: reader, parser, ui/xlsx
 */
/* ---- Ghi công thức chuẩn vào file của doanh nghiệp ---- */
function impExportFormula(){
  if(!needX()) return; const c = co(), R0 = IMP.result, s = S.settings, p = P(R0.per), minW = p.min[c.region||'I'];
  const byFile = {};
  R0.sheetsUsed.forEach(u => (byFile[u.fi] = byFile[u.fi]||[]).push(u));
  Object.entries(byFile).forEach(([fi, us]) => {
    const f = IMP.files[fi]; const wb = XLSX.read(f.buf, {type:'array', cellStyles:true});
    us.forEach(({si, t}) => {
      const ws = wb.Sheets[f.sheets[si].name]; const ps = parseSheet(ws, t.h);
      const one = r => t.cols.find(x=>x.role===r);
      const A = (x, r) => colL(x.c+ps.offC) + (r+1);
      const people = R0.list;
      readRows(+fi, si, t).forEach(o => {
        const k = keyOf(o.code, o.name); const X = people.find(z=>z.key===k); if(!X) return;
        const r = o.r; const ref = role => { const x = one(role); return x ? A(x, r) : null; };
        const put = (role, f, v) => { const x = one(role); if(!x) return; const a = A(x, r); ws[a] = {t:'n', f, v: Math.round(v||0)}; };
        if(t.kind==='bonus'){
          const b = X.bonus.find(z=>z.r===r && z.sheet===f.sheets[si].name); if(!b) return;
          const incs = t.cols.filter(x=>x.role==='income').map(x=>A(x,r));
          if(one('o_gross') && incs.length) put('o_gross', incs.join('+'), b.pm.gross);
          if(one('o_tax')){ const a = A(one('o_tax'), r); ws[a] = {t:'n', v:b.pm.tax}; }
          if(one('o_net')) put('o_net', `${ref('o_gross')||'('+incs.join('+')+')'}-${ref('o_tax')||0}`, b.pm.net);
          return;
        }
        const e = X.emp ? c.employees.find(z=>z.id===X.emp) : null;
        const base = ref('base'), days = ref('days'), leave = ref('leave'), std = ref('stdDays') || (o.sal_std || (pq(t.std) || stdOf(c, R0.per)));
        const incC = t.cols.filter(x=>x.role==='income');
        const otRefs = t.cols.filter(x=>x.role==='otAmt').map(x=>A(x,r));
        const MAIN = base && days ? `ROUND(${base}/${std}*(${days}${leave?'+'+leave:''}),0)` : null;
        if(MAIN && one('mainAmt')) put('mainAmt', MAIN, X.pm.main);
        const mainU = ref('mainAmt') || (MAIN ? MAIN : '0');
        const GROSS = [mainU, ...incC.map(x=>A(x,r)), ...otRefs].join('+');
        put('o_gross', GROSS, X.pm.gross); const grossU = ref('o_gross') || `(${GROSS})`;
        const join = X.pm.bhxh>0 || X.pm.bhtn>0;
        const bhRef = ref('bhSalary') || `(${[base||mainU, ...incC.filter(x=>x.bh).map(x=>A(x,r))].join('+')})`;
        const BX = s.floorMin ? `MIN(MAX(${bhRef},${minW}),${20*p.ref})` : `MIN(${bhRef},${20*p.ref})`;
        const BT = s.floorMin ? `MIN(MAX(${bhRef},${minW}),${20*minW})` : `MIN(${bhRef},${20*minW})`;
        const fBHXH = join ? `ROUND(${BX}*${s.nld.bhxh/100},0)` : '0';
        const fBHYT = join && (!e || e.bhyt!==false) ? `ROUND(${BX}*${s.nld.bhyt/100},0)` : '0';
        const fBHTN = join ? `ROUND(${BT}*${s.nld.bhtn/100},0)` : '0';
        put('o_bhxh', fBHXH, X.pm.bhxh); put('o_bhyt', fBHYT, X.pm.bhyt); put('o_bhtn', fBHTN, X.pm.bhtn);
        const BHT = `${ref('o_bhxh')||fBHXH}+${ref('o_bhyt')||fBHYT}+${ref('o_bhtn')||fBHTN}`;
        put('o_bhTotal', BHT, X.pm.bhTotal); const bhU = ref('o_bhTotal') || `(${BHT})`;
        const fUnion = X.pm.union ? `MIN(ROUND(${BX}*${s.unionRate/100},0),${0.1*p.ref})` : '0';
        put('o_union', fUnion, X.pm.union);
        const depsRef = ref('deps') || pq(X.deps);
        const fGT = X.method==='prog' ? `${(!e||e.selfDeduct!==false)?s.selfDed:0}+${depsRef}*${s.depDed}` : '0';
        put('o_giamTru', fGT, X.pm.giamTru); const gtU = ref('o_giamTru') || `(${fGT})`;
        const ex = [...(s.otFull?otRefs:[]), ...incC.filter(x=>x.tax!=='full').map(x=> x.tax==='exempt' ? A(x,r) : x.tax==='anca' ? `MIN(${A(x,r)},${p.anCa})` : `MIN(${A(x,r)},${x.cap||0})`)];
        const fTNCT = ex.length ? `MAX(0,${grossU}-(${ex.join('+')}))` : `MAX(0,${grossU})`;
        put('o_tnct', fTNCT, X.pm.tnct); const tnctU = ref('o_tnct') || `(${fTNCT})`;
        const chU = t.cols.filter(x=>x.role==='charity').map(x=>A(x,r));
        const fTNTT = X.method==='prog' ? `MAX(0,${tnctU}-${bhU}-${gtU}${chU.length?'-'+chU.join('-'):''})` : tnctU;
        put('o_tntt', fTNTT, X.pm.tntt); const tnttU = ref('o_tntt') || `(${fTNTT})`;
        let fTax;
        if(X.method==='prog'){
          const lims = [0], rates = []; let prevR = 0;
          s.brackets.forEach(([lim, rate], i) => { rates.push((rate - prevR)/100); prevR = rate; if(lim>0 && i<s.brackets.length-1) lims.push(lim); });
          fTax = `ROUND(SUMPRODUCT((${tnttU}>{${lims.join(';')}})*(${tnttU}-{${lims.join(';')}})*{${rates.slice(0,lims.length).join(';')}}),0)`;
        } else if(X.method==='flat') fTax = (e && e.commit08) ? '0' : `IF(${grossU}>=${flatMin(e, p)},ROUND(${tnctU}*${s.flat/100},0),0)`;
        else if(X.method==='nonres') fTax = `ROUND(${tnctU}*${s.nonres/100},0)`; else fTax = '0';
        put('o_tax', fTax, X.pm.tax);
        const minus = [bhU, ref('o_union')||(X.pm.union?fUnion:null), ref('o_tax')||`(${fTax})`, ...t.cols.filter(x=>['advance','dedOther'].includes(x.role)).map(x=>A(x,r))].filter(Boolean);
        put('o_net', `${grossU}-${minus.join('-')}`, X.pm.net);
      });
    });
    XLSX.writeFile(wb, f.name.replace(/\.(xlsx|xls|xlsm)$/i,'') + '_cong_thuc_chuan.xlsx');
  });
  toast('Đã xuất file kèm công thức – màu sắc, định dạng gốc có thể bị giản lược');
}
