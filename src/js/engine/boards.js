/* engine/boards.js
 * Tách bảng Lương / Thưởng cho kỳ nhập từ file DN (pr.src==='import', giữ số DN).
 * pr.split = [nhãn cột thu nhập chuyển sang Bảng thưởng]; pr.snap giữ nguyên dòng gốc → bỏ tách là gộp lại ngay.
 * Mỗi dòng gốc có khoản thuộc bảng thưởng → 2 dòng:
 *   Lương: thu nhập trừ phần thưởng, BH/giảm trừ/tạm ứng/khấu trừ giữ nguyên, thuế = thuế tính trên riêng phần lương (không quá thuế DN)
 *   Thưởng (board:'bonus'): thuế = thuế DN cả tháng − thuế phần lương (lũy tiến phần tăng thêm), thực lĩnh = thưởng − thuế thưởng
 *   Cộng 2 dòng = đúng số DN (tổng thu nhập, TNCT, TN tính thuế, thuế, thực lĩnh).
 * Dòng lương giữ k.whole = {tax, net} của cả tháng để so với số tính theo luật (k.law).
 * Phụ thuộc: law (progTax), utils (R)
 */
const BOARDS = {salary:'Bảng lương', bonus:'Bảng thưởng'};
function boardOf(L){ return L.board || 'salary'; }

function boardSplitLine(L, labels){
  const k = L.k, inc = k.inc || [];
  const bi = inc.filter(([lb, a]) => labels.includes(lb) && a);
  const B = R(bi.reduce((a, [, x]) => a + x, 0));
  if(!B) return [L];
  const s = S.settings;
  const tnctB = Math.min(B, k.tnct), tnctS = k.tnct - tnctB, grossS = k.gross - B;
  let tnttS = 0, taxS = 0;
  if(k.method === 'prog'){ tnttS = Math.max(0, tnctS - k.bhNLD - k.giamTru - (k.charity||0)); taxS = Math.min(k.tax, R(progTax(tnttS))); }
  else if((k.method === 'flat' || k.method === 'nonres') && k.tax > 0){ const rate = k.method === 'flat' ? s.flat : s.nonres; taxS = Math.min(k.tax, R(tnctS*rate/100)); tnttS = taxS > 0 ? tnctS : 0; }
  const taxB = k.tax - taxS, netB = B - taxB;
  const ks = Object.assign({}, k, {inc: inc.filter(([lb]) => !labels.includes(lb)), allow: k.allow - B, gross: grossS, tnct: tnctS, exempt: Math.max(0, grossS - tnctS),
    tntt: Math.min(k.tntt, tnttS), tax: taxS, net: k.net - netB, whole: {tax: k.tax, net: k.net}});
  const kb = {days:0, leave:0, paid:0, main:0, prodAmt:0, ot:0, night:0, otTotal:0, items:{}, allow:B, kpi:0, comm:0, gross:B, exempt:B - tnctB, otEx:0, tnct:tnctB,
    bhBase:0, baseXH:0, baseTN:0, nBHXH:0, nBHYT:0, nBHTN:0, bhNLD:0, dBHXH:0, dBHYT:0, dBHTN:0, bhDN:0, kpcd:0, union:0, method:k.method, giamTru:0, charity:0,
    tntt: Math.max(0, k.tntt - ks.tntt), tax: taxB, note: 'Thuế thưởng = thuế cả tháng − thuế phần lương', advance:0, ded:0, net: netB, deps:k.deps, src:k.src, inc: bi};
  return [Object.assign({}, L, {k: ks}), {emp: L.emp, r: {}, k: kb, board: 'bonus'}];
}
function boardSplit(lines, labels){ return lines.flatMap(L => boardSplitLine(L, labels)); }
