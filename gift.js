// 증여세 계산 — 기준: 상속세 및 증여세법 [시행 2026-01-02, 법률 제21065호] 국가법령정보센터 원문 (확인일 2026-12-07)
// 세율 제26조(제56조 준용) · 10년 합산 제47조② · 증여재산공제 제53조 · 혼인·출산 공제 제53조의2
// 과세최저한 50만원 제55조② · 세대생략 할증 30%/40% 제57조① · 납부세액공제 제58조 · 신고세액공제 3% 제69조②
var EOK = 100000000, MAN = 10000;
// 관계별 10년 공제 한도(제53조). 'other'는 친족 아닌 타인 = 공제 없음
var LIMIT = { spouse: 6 * EOK, parent: 5000 * MAN, parentMinor: 2000 * MAN, child: 5000 * MAN, relative: 1000 * MAN, other: 0 };
function giftRate(b) {  // 과세표준 → 산출세액(제26조)
  if (b <= 0) return 0;
  if (b <= 1 * EOK) return b * 0.1;
  if (b <= 5 * EOK) return 1000 * MAN + (b - 1 * EOK) * 0.2;
  if (b <= 10 * EOK) return 9000 * MAN + (b - 5 * EOK) * 0.3;
  if (b <= 30 * EOK) return 24000 * MAN + (b - 10 * EOK) * 0.4;
  return 104000 * MAN + (b - 30 * EOK) * 0.5;
}
// o: {rel, amount(이번 증여액), prior(10년 내 같은 증여자에게 받은 금액, 부모는 양쪽 합산), marriage(혼인·출산 공제로 뺄 금액, 최대 1억),
//     skip(손주 등 세대생략), minor, report(기한 내 신고)}
// shortcut: 이전 증여 때도 같은 관계 공제를 먼저 썼다고 보고 그때 세액을 다시 계산한다. 다른 증여자(예: 조부모)와 나눠 쓴 공제는 반영 못 함
function giftTax(o) {
  var r = {}, lim = LIMIT[o.rel] || 0, prior = o.prior >= 1000 * MAN ? o.prior : 0;  // 제47조②: 합계 1천만원 이상일 때만 합산
  var parentRel = o.rel === 'parent' || o.rel === 'parentMinor';
  var mar = parentRel ? Math.min(o.marriage || 0, 1 * EOK) : 0;
  var surRate = parentRel && o.skip ? (o.minor && o.amount > 20 * EOK ? 0.4 : 0.3) : 0;
  r.total = o.amount + prior;
  r.deduct = Math.min(lim, r.total);
  r.marriage = Math.min(mar, o.amount, r.total - r.deduct);  // 혼인·출산 공제는 이번 증여분에서만(가정)
  r.base = r.total - r.deduct - r.marriage;
  if (r.base < 50 * MAN) r.base = 0;                          // 과세최저한
  r.calc = Math.floor(giftRate(r.base));
  r.surcharge = Math.floor(r.calc * surRate);
  var pBase = Math.max(0, prior - Math.min(lim, prior));
  if (pBase < 50 * MAN) pBase = 0;
  var pTax = Math.floor(giftRate(pBase) * (1 + surRate));
  r.paidCredit = r.base ? Math.min(pTax, Math.floor((r.calc + r.surcharge) * pBase / r.base)) : 0;  // 제58조② 한도
  r.reportCredit = o.report ? Math.floor((r.calc + r.surcharge - r.paidCredit) * 0.03) : 0;
  r.pay = r.calc + r.surcharge - r.paidCredit - r.reportCredit;
  return r;
}

// 검증: node gift.js (예시는 output/research/2026-12-07-증여세계산기.md)
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert'), G = function (x) { if (x.report === undefined) x.report = true; return giftTax(x); };
  a.strictEqual(G({ rel: 'parent', amount: 1 * EOK }).pay, 4850000);                    // 공개 예시: 과표 5천 → 500만 − 15만
  a.strictEqual(G({ rel: 'parent', amount: 5000 * MAN }).pay, 0);                        // 공제 한도 안
  a.strictEqual(G({ rel: 'parent', amount: 3 * EOK }).pay, 38800000);                    // 과표 2.5억 → 4천만 − 120만
  a.strictEqual(G({ rel: 'parent', amount: 1.5 * EOK, marriage: 1 * EOK }).pay, 0);      // 혼인 1억 + 5천
  a.strictEqual(G({ rel: 'parent', amount: 2 * EOK, marriage: 1 * EOK }).pay, 4850000);  // 과표 5천
  a.strictEqual(G({ rel: 'parentMinor', amount: 5000 * MAN }).pay, 2910000);             // 미성년 2천 공제 → 300만 − 9만
  a.strictEqual(G({ rel: 'spouse', amount: 10 * EOK }).pay, 67900000);                   // 과표 4억 → 7천만 − 210만
  a.strictEqual(G({ rel: 'parent', amount: 1 * EOK, skip: true }).pay, 6305000);         // 손주 할증 30%: 650만 − 19.5만
  var t = G({ rel: 'parent', amount: 30 * EOK, skip: true, minor: true });                // 미성년 손주 20억 초과 40%
  a.strictEqual(t.surcharge, Math.floor(t.calc * 0.4));
  t = G({ rel: 'parent', amount: 1 * EOK, prior: 1 * EOK });                             // 10년 합산: 과표 1.5억 → 2천만, 이전 500만 공제
  a.deepStrictEqual([t.base, t.calc, t.paidCredit, t.pay], [150000000, 20000000, 5000000, 14550000]);
  a.strictEqual(G({ rel: 'parent', amount: 5000 * MAN, prior: 900 * MAN }).pay, 0);      // 이전 900만은 합산 안 함
  a.strictEqual(G({ rel: 'parent', amount: 5000 * MAN, prior: 1000 * MAN }).pay, 970000);// 합산 6천 → 과표 1천 → 100만 − 3만
  a.strictEqual(G({ rel: 'relative', amount: 1040 * MAN }).base, 0);                     // 과표 40만 < 50만 과세최저한
  a.strictEqual(G({ rel: 'other', amount: 1 * EOK, report: false }).pay, 10000000);      // 타인·무신고: 공제·신고공제 없음
  a.strictEqual(giftRate(30 * EOK), 1040000000); a.strictEqual(giftRate(31 * EOK), 1090000000);
  console.log('ok 증여세 검증 통과');
}
