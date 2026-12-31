/* Unit tests for the 2025/26 Self Assessment whole bill estimator.
   Run: node bill.test.js
   Each scenario shows the working from the GOV.UK rates checked on 31 December 2026. */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var B = require("./bill.js");
var P = require("../self-assessment-late-penalty-calculator/penalties.js");
var H = require("../hmrc-late-payment-interest-calculator/hmrc-interest.js");

function eq(actual, expected, msg) {
  assert.strictEqual(actual, expected, (msg || "") + " expected " + expected + " got " + actual);
}

eq(B.YEAR.pa, 12570, "Personal Allowance");
eq(B.YEAR.scotland[0].to, 2827, "Scottish starter band");
eq(B.YEAR.class2.spt, 6845, "Class 2 small profits threshold");
eq(B.YEAR.dividendRates[0], 0.0875, "2025/26 dividend basic rate");
eq(B.YEAR.studentLoan.plan2, 28470, "Plan 2 2025/26");
eq(B.YEAR.studentLoan.plan5, null, "Plan 5 not due in 2025/26");
eq(H.RATES[H.RATES.length - 1].late, 8, "late payment interest 8%");
eq(H.RATES[H.RATES.length - 1].from, "2026-11-24");

var src = fs.readFileSync(path.join(__dirname, "bill.js"), "utf8");
assert.ok(src.indexOf("31 December 2026") !== -1 || B.CHECKED === "2026-12-31");

/* 1. Scottish taxpayer, self employed profit £30,000.
   Personal Allowance £12,570. Taxable £17,430.
   Starter £2,827 at 19% = £537.13
   Basic £12,094 at 20% = £2,418.80
   Intermediate £2,509 at 21% = £526.89
   Income Tax £3,482.82
   Class 4: (£30,000 minus £12,570) at 6% = £1,045.80
   Class 2 treated as paid, £0
   Bill £4,528.62
   Each payment on account £2,264.31
   31 January £6,792.93, 31 July £2,264.31 */
var scotland = B.calculate({ scottish: true, selfEmployed: 30000 });
eq(scotland.incomeTax.nonSavingsParts[0].tax, 537.13, "Scottish starter");
eq(scotland.incomeTax.nonSavingsParts[1].tax, 2418.8, "Scottish basic");
eq(scotland.incomeTax.nonSavingsParts[2].tax, 526.89, "Scottish intermediate");
eq(scotland.incomeTax.total, 3482.82, "Scottish Income Tax");
eq(scotland.class4.total, 1045.8, "Scottish Class 4");
eq(scotland.class2.due, 0, "Class 2 treated as paid");
eq(scotland.class2.treatedAsPaid, true);
eq(scotland.saBill, 4528.62, "Scottish bill");
eq(scotland.poaNeeded, true);
eq(scotland.poaEach, 2264.31);
eq(scotland.janTotal, 6792.93);
eq(scotland.julTotal, 2264.31);

/* 2. Under £1,000, no payments on account.
   Self employed profit £16,000.
   Taxable £3,430 at 20% = £686.00
   Class 4: (£16,000 minus £12,570) at 6% = £205.80
   Bill £891.80, which is under £1,000, so no payments on account.
   31 January £891.80, 31 July £0. */
var under = B.calculate({ selfEmployed: 16000 });
eq(under.incomeTax.total, 686);
eq(under.class4.total, 205.8);
eq(under.saBill, 891.8);
eq(under.under, true);
eq(under.poaNeeded, false);
eq(under.poaEach, 0);
eq(under.janTotal, 891.8);
eq(under.julTotal, 0);

/* 3. More than 80% collected at source.
   Salary £60,000. Taxable £47,430.
   £37,700 at 20% = £7,540. £9,730 at 40% = £3,892. PAYE £11,432.
   Add self employed profit £3,000. Total income £63,000. Taxable £50,430.
   £37,700 at 20% = £7,540. £12,730 at 40% = £5,092. Income Tax £12,632.
   Profit £3,000 is under the Class 4 limit, and under the Class 2 threshold,
   so Class 4 is £0 and Class 2 is not treated as paid.
   Self Assessment bill £1,200, which is over £1,000.
   PAYE £11,432 is 90.50% of £12,632, more than 80%, so no payments on account. */
var source = B.calculate({ employment: 60000, paye: 11432, selfEmployed: 3000 });
eq(source.incomeTax.total, 12632);
eq(source.class4.total, 0);
eq(source.class2.treatedAsPaid, false);
eq(source.saBill, 1200);
eq(source.sourceShare, 90.5);
eq(source.mostlySource, true);
eq(source.poaNeeded, false);
eq(source.janTotal, 1200);

/* 4. Mixed employed plus self employed.
   Salary £30,000, PAYE £3,486. Self employed profit £20,000.
   Total income £50,000. Taxable £37,430 at 20% = £7,486.00
   Class 4 on £20,000: (£20,000 minus £12,570) at 6% = £445.80
   Total tax and Class 4 £7,931.80. After PAYE the Self Assessment bill is £4,445.80
   Each payment on account £2,222.90
   31 January £6,668.70, 31 July £2,222.90 */
var mixed = B.calculate({ employment: 30000, paye: 3486, selfEmployed: 20000 });
eq(mixed.incomeTax.total, 7486);
eq(mixed.class4.total, 445.8);
eq(mixed.saTaxNic, 4445.8);
eq(mixed.poaNeeded, true);
eq(mixed.poaEach, 2222.9);
eq(mixed.balancing, 4445.8);
eq(mixed.janTotal, 6668.7);
eq(mixed.julTotal, 2222.9);

/* 5. Dividends and savings.
   Salary £30,000, PAYE £3,486. Dividends £12,000. Savings interest £3,000.
   Total income £45,000. Personal Allowance used on the salary.
   Salary tax £17,430 at 20% = £3,486.00
   Savings: starting rate is gone because salary taxable income is over £5,000.
   Personal Savings Allowance £1,000. Remaining £2,000 at 20% = £400.00
   Dividends: £500 allowance at 0%. Remaining £11,500 at 8.75% = £1,006.25
   Income Tax £4,892.25. After PAYE the bill is £1,406.25
   Each payment on account £703.12
   31 January £2,109.37, 31 July £703.12 */
var invest = B.calculate({ employment: 30000, paye: 3486, dividends: 12000, savings: 3000 });
eq(invest.incomeTax.nonSavingsTax, 3486);
eq(invest.incomeTax.psaUsed, 1000);
eq(invest.incomeTax.savingsTax, 400);
eq(invest.incomeTax.dividendAllowanceUsed, 500);
eq(invest.incomeTax.dividendTax, 1006.25);
eq(invest.incomeTax.total, 4892.25);
eq(invest.saBill, 1406.25);
eq(invest.poaEach, 703.12);
eq(invest.janTotal, 2109.37);
eq(invest.julTotal, 703.12);

/* Extra: Personal Allowance taper.
   Profit £110,000. Over £100,000 by £10,000, so allowance falls by £5,000 to £7,570.
   Taxable £102,430. £37,700 at 20% = £7,540. £64,730 at 40% = £25,892. Tax £33,432.
   Class 4: £37,700 at 6% = £2,262. £59,730 at 2% = £1,194.60. Class 4 £3,456.60. */
var taper = B.calculate({ selfEmployed: 110000 });
eq(taper.personalAllowance, 7570);
eq(taper.incomeTax.total, 33432);
eq(taper.class4.total, 3456.6);

/* Extra: starting rate for savings.
   Wages £16,000, PAYE £686, interest £200.
   Taxable wages £3,430, so starting rate left is £1,570. The £200 is taxed at 0%. */
var start = B.calculate({ employment: 16000, paye: 686, savings: 200 });
eq(start.incomeTax.startingRateUsed, 200);
eq(start.incomeTax.savingsTax, 0);
eq(start.saBill, 0);

/* Extra: Plan 2 student loan on the mixed case.
   Income £50,000. Threshold £28,470. £21,530 at 9% = £1,937.70, rounded down to £1,937.
   Student loan is in the balancing payment and not in payments on account. */
var loan = B.calculate({ employment: 30000, paye: 3486, selfEmployed: 20000, plan: "plan2" });
eq(loan.studentLoan.total, 1937);
eq(loan.saBill, 6382.8);
eq(loan.poaEach, 2222.9, "POA ignores the student loan");
eq(loan.janTotal, 8605.7);

/* Extra: Gift Aid extends the basic rate band.
   Profit £60,000, Gift Aid £8,000, gross £10,000.
   Without Gift Aid, tax would be £11,432. With the band extended by £10,000,
   taxable £47,430 all sits in the basic band: £9,486. */
var gift = B.calculate({ selfEmployed: 60000, giftAid: 8000 });
eq(gift.giftAidGross, 10000);
eq(gift.incomeTax.total, 9486);

/* Late tab uses the shared penalty engine.
   Balancing payment plus first payment on account from the mixed case is £6,668.70.
   Paid on 3 March 2027: 5% of £6,668.70 is £333.44, plus interest. */
var late = P.calculate({
  taxYear: "2025-26", method: "online", amount: mixed.janTotal,
  filedDate: "2027-01-31", paidDate: "2027-03-03", today: "2027-03-03"
});
eq(late.filing.total, 0);
eq(late.payment.first, 333.44);
assert.ok(late.interest > 0, "interest runs after 31 January");
eq(late.payment.dates.first, "2027-03-02");

var page = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(page.indexOf("General information, not tax advice. Not connected to HMRC.") !== -1);
assert.ok(page.indexOf("/tools/cis-refund-estimator/") !== -1);
assert.ok(page.indexOf("<!-- CHECKLIST_URL_PLACEHOLDER:") !== -1, "checklist HTML comment");
assert.ok(page.indexOf("is not linked yet") === -1, "no visible missing checklist line");
assert.ok(page.indexOf("A product URL will go here") === -1, "no visible missing product URL line");
assert.ok(page.indexOf("31 December 2026") !== -1);
assert.ok(!/[—–]/.test(page), "no em or en dashes in the page");

console.log("bill.test.js: all checks passed");
