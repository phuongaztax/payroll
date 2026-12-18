/* engine/calc.js
 * LÕI TÍNH LƯƠNG: calc() = thu nhập, BH, thuế TNCN, thực lĩnh cho 1 NV / 1 kỳ.
 * Phụ thuộc: law, period, utils
 */
/* ================= TÍNH LƯƠNG ================= */
function calc(c, e, r, per){
  const s = S.settings, p = P(per), std = stdOf(c, per);
  const days = pq(r.days), leave = pq(r.leave), paid = days + leave;
  const ratio = std ? paid/std : 0;
  const base = pm(e.baseSalary);
  let main = 0, prodAmt = 0;
  if(e.payType==='month') main = base*ratio;
  else if(e.payType==='hour') main = pm(e.hourRate)*pq(r.hours);
  else if(e.payType==='product'){
    (c.products||[]).forEach(pr => prodAmt += pq((r.prod||{})[pr.id]) * pm(pr.price));
    main = prodAmt + (base ? base*ratio : 0);
  } else main = (r.khoan!=='' && r.khoan!=null) ? pm(r.khoan) : base;
  const hr = e.payType==='hour' ? pm(e.hourRate) : (base>0 ? base : pm(e.bhSalary))/std/8;
  const otH = pq(r.ot150)+pq(r.ot200)+pq(r.ot300);
  const ot = hr*(1.5*pq(r.ot150) + 2*pq(r.ot200) + 3*pq(r.ot300));
  const nightH = pq(r.night);
  const night = hr*0.3*nightH;
  let allow = 0, exempt = 0, ded = 0, bhAllow = 0;
  const items = {};
  (c.items||[]).forEach(it => {
    let a = it.fixed ? pm((e.allow||{})[it.id]) * (it.prorate ? ratio : 1) : pm((r.vars||{})[it.id]);
    if(it.fixed && it.bh) bhAllow += pm((e.allow||{})[it.id]);
    a = R(a); items[it.id] = a;
    if(it.kind==='ded'){ ded += a; return; }
    allow += a;
    if(it.tax==='exempt') exempt += a;
    else if(it.tax==='cap') exempt += Math.min(a, pm(it.cap));
    else if(it.tax==='anca') exempt += Math.min(a, p.anCa);
  });
  const kpi = pm(e.kpiBase) * pq(r.kpiPct)/100;
  const comm = pm(r.sales) * pq(e.commRate)/100;
  const gross = R(main)+R(ot)+R(night)+allow+R(kpi)+R(comm);
  // Miễn thuế làm thêm giờ, làm đêm
  const yr = +per.slice(0,4);
  const resident = contractTax(e)!=='nonres';
  const fullOT = s.otFull && (resident ? yr>=2026 : per>='2026-07');
  const otEx = fullOT ? ot + night + hr*nightH : (ot - hr*otH) + night;
  exempt += R(otEx);
  const tnct = Math.max(0, gross - exempt);
  // Bảo hiểm
  let bhBase=0, baseXH=0, baseTN=0, nBHXH=0, nBHYT=0, nBHTN=0, dBHXH=0, dBHYT=0, dBHTN=0, kpcd=0, union=0;
  const minW = p.min[c.region||'I'];
  if(e.joinBH && !r.noBH){
    bhBase = pm(e.bhSalary) > 0 ? pm(e.bhSalary)
      : (e.payType==='hour' ? pm(e.hourRate)*8*std : base + bhAllow);
    if(s.floorMin) bhBase = Math.max(bhBase, minW);
    baseXH = Math.min(bhBase, 20*p.ref);
    baseTN = Math.min(bhBase, 20*minW);
    nBHXH = baseXH*s.nld.bhxh/100;
    nBHYT = e.bhyt!==false ? baseXH*s.nld.bhyt/100 : 0;
    nBHTN = baseTN*s.nld.bhtn/100;
    dBHXH = baseXH*(s.dn.bhxh + s.dn.om + (+c.tnld||0))/100;
    dBHYT = e.bhyt!==false ? baseXH*s.dn.bhyt/100 : 0;
    dBHTN = baseTN*s.dn.bhtn/100;
    if(c.kpcd) kpcd = baseXH*s.dn.kpcd/100;
    if(e.union) union = Math.min(baseXH*s.unionRate/100, 0.1*p.ref);
  } else if(CONTRACTS[e.contract] && CONTRACTS[e.contract].tnldOnly && !r.noBH){
    // Làm nhiều nơi: NLĐ đã đóng BH nơi khác, DN chỉ đóng quỹ TNLĐ-BNN
    bhBase = pm(e.bhSalary) > 0 ? pm(e.bhSalary) : base;
    baseXH = Math.min(bhBase, 20*p.ref);
    dBHXH = baseXH*(+c.tnld||0)/100;
  }
  [nBHXH,nBHYT,nBHTN,dBHXH,dBHYT,dBHTN,kpcd,union] = [nBHXH,nBHYT,nBHTN,dBHXH,dBHYT,dBHTN,kpcd,union].map(R);
  const bhNLD = nBHXH+nBHYT+nBHTN, bhDN = dBHXH+dBHYT+dBHTN;
  // Thuế TNCN
  const method = contractTax(e);
  let giamTru = 0, tntt = 0, tax = 0, note = '';
  const charity = pm(r.charity);
  if(method==='prog'){
    giamTru = (e.selfDeduct!==false ? s.selfDed : 0) + pq(e.deps)*s.depDed;
    tntt = Math.max(0, tnct - bhNLD - giamTru - charity);
    tax = progTax(tntt);
  } else if(method==='flat'){
    if(e.commit08) note = 'Có cam kết 08';
    else if(gross >= flatMin(e, p)){ tntt = tnct; tax = tnct*s.flat/100; }
    else note = 'Dưới ngưỡng '+m0(p.vangLai);
  } else if(method==='nonres'){ tntt = tnct; tax = tnct*s.nonres/100; }
  tax = R(tax);
  const advance = pm(r.advance);
  const net = gross - bhNLD - union - tax - advance - ded;
  return {days, leave, paid, main:R(main), prodAmt:R(prodAmt), ot:R(ot), night:R(night), otTotal:R(ot)+R(night), items, allow, kpi:R(kpi), comm:R(comm),
    gross, exempt:R(exempt), otEx:R(otEx), tnct:R(tnct), bhBase:R(bhBase), baseXH:R(baseXH), baseTN:R(baseTN),
    nBHXH,nBHYT,nBHTN,bhNLD, dBHXH,dBHYT,dBHTN,bhDN,kpcd, union, method, giamTru, charity, tntt:R(tntt), tax, note,
    advance, ded, net:R(net), deps:pq(e.deps)};
}
