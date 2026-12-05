/* Unit tests for the miners' pension rise estimator.
   Run: node mps.test.js
   The £18, £29 and 32% figures are from the GOV.UK release of 4 December 2026.
   £90.625, £119.625 and 48/319 are the working from those averages.
   Tax bands are the 2026/27 bands in the take home pay calculator. */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Pay = require("../take-home-pay-calculator/pay.js");
var M = require("./mps.js");

function eq(actual, expected, msg) {
  assert.strictEqual(actual, expected, (msg || "") + " expected " + expected + " got " + actual);
}

eq(18000 * 319, 119625 * 48, "18 / 119.625 = 48 / 319");
eq(29 * 100 / 32, 90.625, "£29 is 32% of £90.625");
eq(90.625 + 29, 119.625, "average after the 2024 rise");
eq(M.RULES.averageWeeklyPence, 1800, "£18");
eq(M.RULES.priorWeeklyPence, 2900, "£29");
eq(M.RULES.priorPercent, 32);
eq(M.RULES.upliftNum, 48);
eq(M.RULES.upliftDen, 319);
eq(M.RULES.defaultStart, "2024-11-01");
eq(M.RULES.defaultEnd, "2027-04-01");
eq(M.RULES.taxYear, "2026/27");
eq(M.daysBetween("2024-11-01", "2027-04-01"), 881, "default span");
eq(M.weekLabel(881), "125 weeks and 6 days");
eq(M.weekLabel(14), "2 weeks");
eq(M.weekLabel(7), "1 week");
eq(M.weekLabel(8), "1 week and 1 day");
eq(M.weekLabel(1), "1 day");
eq(M.formatDate("2024-11-01"), "1 November 2024");
eq(M.formatDate("2027-04-01"), "1 April 2027");
eq(M.formatPounds(0), "£0.00");
eq(M.formatPounds(1806), "£18.06");
eq(M.formatPounds(227298), "£2,272.98");
eq(M.formatPounds(100000050), "£1,000,000.50");
eq(M.daysBetween("2024-02-31", "2027-04-01"), null, "31 February is not a date");

var cfg = Pay.CONFIGS[0];
eq(cfg.personalAllowance, 12570);
eq(cfg.taperStart, 100000);
eq(cfg.incomeTax.ruk[0].name, "Basic rate");
eq(cfg.incomeTax.ruk[0].rate, 0.2);
eq(cfg.incomeTax.ruk[0].to, 37700);
eq(cfg.incomeTax.ruk[1].rate, 0.4);
eq(cfg.incomeTax.ruk[1].to, 125140);
eq(cfg.incomeTax.ruk[2].rate, 0.45);
eq(cfg.incomeTax.ruk[2].to, null);
var scot = cfg.incomeTax.scotland;
eq(scot[0].rate, 0.19); eq(scot[0].to, 3967);
eq(scot[1].rate, 0.2); eq(scot[1].to, 16956);
eq(scot[2].rate, 0.21); eq(scot[2].to, 31092);
eq(scot[3].rate, 0.42); eq(scot[3].to, 62430);
eq(scot[4].rate, 0.45); eq(scot[4].to, 125140);
eq(scot[5].rate, 0.48); eq(scot[5].to, null);

[0, 10000, 12570, 12571, 18240, 20000, 50270, 50271, 60000, 100000, 100002, 110000, 125140, 130000].forEach(function (pounds) {
  ["ruk", "scotland"].forEach(function (region) {
    var mine = M.taxOnIncome(pounds * 100, region === "scotland");
    var theirs = Pay.incomeTax(cfg, region, pounds, 0);
    eq(mine.personalAllowancePence, Math.round(theirs.personalAllowance * 100), "PA " + region + " " + pounds);
    eq(mine.taxPence, Math.round(theirs.tax * 100), "tax " + region + " " + pounds);
  });
});

eq(M.taxOnIncome(10000200, false).personalAllowancePence, 1256900, "£1 off the allowance at £100,002");
eq(M.taxOnIncome(12514000, false).personalAllowancePence, 0, "allowance is zero at £125,140");
eq(M.taxOnIncome(10200000, false).taxPence - M.taxOnIncome(9900000, false).taxPence, 160000, "£3,000 through the £100,000 taper");

/* £120 a week and £12,000 other income. England. 1 Nov 2024 to 1 Apr 2027. */
var worked = M.calculate({
  pension: "120",
  pensionPeriod: "week",
  other: "12000",
  otherPeriod: "year",
  scotland: false,
  start: "2024-11-01",
  end: "2027-04-01"
});
eq(worked.ok, true);
eq(worked.weeklyPence, 12000);
eq(worked.upliftPence, 1806, "£18.06");
eq(worked.newWeeklyPence, 13806, "£138.06");
eq(worked.flatUpliftPence, 1800);
eq(worked.flatNewWeeklyPence, 13800, "£138.00");
eq(worked.days, 881);
eq(worked.weekLabel, "125 weeks and 6 days");
eq(worked.backPayPence, 227298, "£2,272.98");
eq(worked.flatBackPayPence, 226543, "£2,265.43");
eq(worked.annualPensionPence, 624000, "£6,240");
eq(worked.otherAnnualPence, 1200000);
eq(worked.baseIncomePence, 1824000, "£18,240");
eq(worked.taxBeforePence, 113400, "£1,134");
eq(worked.taxAfterPence, 158860, "£1,588.60");
eq(worked.taxOnBackPayPence, 45460, "£454.60");
eq(worked.paChanged, false);
eq(worked.flags.length, 0);
eq(worked.sliceSentence, "The back pay all falls in the basic rate band (20%).");
eq(worked.weeklySentence, "Your weekly MPS pension is £120.00. I multiply by 18 divided by 119.625, which is the same as 48 divided by 319, and round to the nearest penny, which adds £18.06. The estimated new weekly pension is £138.06.");
eq(worked.backPaySentence.indexOf("881 days") !== -1, true);
eq(worked.taxSentence.indexOf("£454.60") !== -1, true);
eq(worked.derivation, M.DERIVATION);

var scotland = M.calculate({
  pension: "120.00",
  pensionPeriod: "week",
  other: "12,000",
  otherPeriod: "year",
  scotland: true,
  start: "2024-11-01",
  end: "2027-04-01"
});
eq(scotland.taxOnBackPayPence, 45460, "same lump stays in the Scottish 20% band");
eq(scotland.sliceSentence, "The back pay all falls in the basic rate band (20%).");
eq(scotland.taxSentence.indexOf("Scottish Income Tax") !== -1, true);

/* £520 a month and £6,240 a year are the same pension as £120 a week. */
["month", "year"].forEach(function (period) {
  var amount = period === "month" ? "520" : "6240";
  var same = M.calculate({
    pension: amount,
    pensionPeriod: period,
    other: "12000",
    otherPeriod: "year",
    start: "2024-11-01",
    end: "2027-04-01"
  });
  eq(same.weeklyPence, worked.weeklyPence, period);
  eq(same.upliftPence, worked.upliftPence, period);
  eq(same.backPayPence, worked.backPayPence, period);
  eq(same.annualPensionPence, worked.annualPensionPence, period);
  eq(same.taxOnBackPayPence, worked.taxOnBackPayPence, period);
});

/* £119.63 is the rounded £119.625 average, so the proportional rise is £18.00. */
var average = M.calculate({
  pension: "119.63",
  pensionPeriod: "week",
  other: "0",
  otherPeriod: "year",
  start: "2024-11-01",
  end: "2027-04-01"
});
eq(average.upliftPence, 1800, "rounded average pension gives the published £18");
eq(average.newWeeklyPence, 13763);

/* £10 a week and £12,000 other income. The lump crosses the Personal Allowance. */
var crosses = M.calculate({
  pension: "10",
  pensionPeriod: "week",
  other: "12000",
  otherPeriod: "year",
  start: "2024-11-01",
  end: "2027-04-01"
});
eq(crosses.upliftPence, 150, "£1.50");
eq(crosses.backPayPence, 18879, "£188.79");
eq(crosses.taxOnBackPayPence, 2776, "£27.76");
eq(crosses.flags.length, 1);
eq(crosses.flags[0], "This back pay uses up the rest of your Personal Allowance and part of it is taxed.");
eq(crosses.sliceSentence, "Of this back pay, £50.00 sits inside your Personal Allowance and £138.79 falls in the basic rate band (20%).");

/* £120 a week and £43,960 other income. The lump crosses into higher rate. */
var higher = M.calculate({
  pension: "120",
  pensionPeriod: "week",
  other: "43960",
  otherPeriod: "year",
  start: "2024-11-01",
  end: "2027-04-01"
});
eq(higher.baseIncomePence, 5020000, "£50,200");
eq(higher.taxOnBackPayPence, 89519, "£895.19");
eq(higher.flags.length, 1);
eq(higher.flags[0].indexOf("another tax band") !== -1, true);
eq(higher.slices[0].amountPence, 7000, "£70 still in basic rate");
eq(higher.slices[0].ratePct, 20);
eq(higher.slices[1].amountPence, 220298, "the rest at 40%");
eq(higher.slices[1].ratePct, 40);

/* £50 a week, £10,000 other income, Scotland. The lump stays in the 19% starter band. */
var starter = M.calculate({
  pension: "50",
  pensionPeriod: "week",
  other: "10000",
  otherPeriod: "year",
  scotland: true,
  start: "2024-11-01",
  end: "2027-04-01"
});
eq(starter.upliftPence, 752, "£7.52");
eq(starter.backPayPence, 94645, "£946.45");
eq(starter.taxOnBackPayPence, 17983, "£179.83");
eq(starter.flags.length, 0);
eq(starter.sliceSentence, "The back pay all falls in the starter rate band (19%).");

var blank = M.calculate({ pensionPeriod: "week", otherPeriod: "year", start: "2024-11-01", end: "2027-04-01" });
eq(blank.ok, false);
eq(blank.error.indexOf("Enter your MPS pension") === 0, true);

var bad = M.calculate({ pension: "12.345", pensionPeriod: "week", otherPeriod: "year", start: "2024-11-01", end: "2027-04-01" });
eq(bad.ok, false);

var flipped = M.calculate({ pension: "120", pensionPeriod: "week", otherPeriod: "year", start: "2027-04-01", end: "2024-11-01" });
eq(flipped.ok, false);
eq(flipped.error, "Enter an end date after the start date.");

var tooLong = M.calculate({ pension: "120", pensionPeriod: "week", otherPeriod: "year", start: "2014-01-01", end: "2025-01-01" });
eq(tooLong.ok, false);
eq(tooLong.error.indexOf("10 years") !== -1, true);

function assertNoDash(value, msg) {
  if (typeof value === "string") {
    assert.ok(value.indexOf("-") === -1, (msg || "") + " hyphen in " + value);
    assert.ok(value.indexOf("\u2013") === -1, msg || "");
    assert.ok(value.indexOf("\u2014") === -1, msg || "");
    return;
  }
  if (Array.isArray(value)) {
    value.forEach(function (item, i) { assertNoDash(item, msg + "[" + i + "]"); });
    return;
  }
  if (value && typeof value === "object") {
    Object.keys(value).forEach(function (key) { assertNoDash(value[key], msg + "." + key); });
  }
}
assertNoDash(worked, "worked");
assertNoDash(crosses, "crosses");
assertNoDash(higher, "higher");
assertNoDash(starter, "starter");
assertNoDash(M.DERIVATION, "derivation");

var files = ["mps.js", "mps.test.js", "app.js", "index.html"];
files.forEach(function (name) {
  var src = fs.readFileSync(path.join(__dirname, name), "utf8");
  assert.ok(src.indexOf("\u2014") === -1, name + " has an em dash");
  assert.ok(src.indexOf("\u2013") === -1, name + " has an en dash");
});
["mps.js", "app.js", "index.html"].forEach(function (name) {
  var src = fs.readFileSync(path.join(__dirname, name), "utf8");
  ["F" + "1", "+" + "44", "78" + "51", "Cho" + "pin", "LAUNCH" + "25", "Jor" + "ja", "gum" + "road"].forEach(function (banned) {
    assert.ok(src.indexOf(banned) === -1, name + " contains a banned token");
  });
});

var page = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(page.indexOf(M.DERIVATION) !== -1, "page shows the derivation");
assert.ok(page.indexOf("Estimate only, not financial or tax advice. The scheme trustees haven't published individual figures yet.") !== -1);
assert.ok(page.indexOf("FAQPage") !== -1);
assert.ok(page.indexOf("WebApplication") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/government/news/chancellor-ends-decades-long-injustice-for-former-miners-with-12bn-pension-scheme-transfer") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/income-tax-rates") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/scottish-income-tax") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/tax-on-pension") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/pension-credit") !== -1);
assert.ok(page.indexOf("https://www.mps-pension.org.uk/") !== -1);
assert.ok(page.indexOf("https://www.citizensadvice.org.uk/") !== -1);
assert.ok(page.indexOf("../take-home-pay-calculator/pay.js") !== -1);
assert.ok(page.indexOf("../take-home-pay-calculator/") !== -1);
assert.ok(page.indexOf("../state-pension-tax-calculator/") !== -1);
assert.ok(page.indexOf("../state-pension-benefits-increase-april-2027/") !== -1);
assert.ok(page.indexOf("static.cloudflareinsights.com/beacon.min.js") !== -1);
assert.ok(page.indexOf("50becbbfccc84869ae6ea32a24a32453") !== -1);
assert.ok(page.indexOf("£138.06") !== -1);
assert.ok(page.indexOf("£2,272.98") !== -1);
assert.ok(page.indexOf("£454.60") !== -1);
assert.ok(page.indexOf("£2,265.43") !== -1);
assert.ok(page.indexOf('rel="canonical"') !== -1);
assert.ok(page.indexOf('property="og:title"') !== -1);
assert.ok(page.indexOf('property="og:image"') !== -1);

function visibleCopy(html) {
  var parts = [];
  var re = /<meta[^>]*(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"[^>]*content="([^"]*)"/gi;
  var m;
  while ((m = re.exec(html))) parts.push(m[1]);
  re = /<title>([^<]*)<\/title>/gi;
  while ((m = re.exec(html))) parts.push(m[1]);
  var jsonBlocks = html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi) || [];
  jsonBlocks.forEach(function (block) {
    var data = JSON.parse(block.replace(/<\/?script[^>]*>/gi, ""));
    (data["@graph"] || []).forEach(function (node) {
      if (node.description) parts.push(node.description);
      (node.mainEntity || []).forEach(function (q) {
        parts.push(q.name);
        parts.push(q.acceptedAnswer.text);
      });
    });
  });
  var body = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
  parts.push(body);
  return parts.join("\n").replace(/https?:\/\/\S+/g, " ").replace(/en-GB/g, " ");
}
var copy = visibleCopy(page);
var dashAt = copy.indexOf("-");
assert.ok(dashAt === -1, "visible hyphen: " + copy.slice(Math.max(0, dashAt - 50), dashAt + 50));
assert.ok(copy.indexOf("\u2014") === -1, "visible em dash");
assert.ok(copy.indexOf("\u2013") === -1, "visible en dash");

console.log("mps.test.js: all assertions passed");
