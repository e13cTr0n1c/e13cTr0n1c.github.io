/* Scottish landlord tax calculator.
   Run: node landlord-tax.test.js
   Worked examples use the bands on the gov.scot factsheet of 3 December 2026. */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var T = require("./landlord-tax.js");
var Pay = require("../take-home-pay-calculator/pay.js");

function eq(actual, expected, msg) {
  assert.strictEqual(actual, expected, (msg || "") + " expected " + expected + " got " + actual);
}
function near(actual, expected, msg) {
  assert.ok(Math.abs(actual - expected) < 0.001, (msg || "") + " expected " + expected + " got " + actual);
}

// Band identity: published gross tops, minus the £12,570 allowance, except advanced.
["2026-27", "2027-28"].forEach(function (id) {
  T.RATES.years[id].bands.forEach(function (b) {
    if (b.name === "Top") return;
    if (b.name === "Advanced") eq(b.taxableTo, 125140, id + " advanced taxable top");
    else eq(b.taxableTo, b.grossTo - T.RATES.personalAllowance, id + " " + b.name + " taxable top");
  });
});

eq(T.RATES.financeCreditRate, 0.20, "finance credit stays at 20%");
eq(T.RATES.financeCreditScotlandChanged, false);
eq(T.RATES.checked, "2026-12-04");
eq(T.RATES.starts, "2027-04-06");
assert.ok(T.RATES.sources.factsheet.indexOf("gov.scot/publications/scottish-income-tax-2027-to-2028-technical-factsheet") !== -1);
assert.ok(T.RATES.sources.finance.indexOf("changes-to-tax-relief-for-residential-landlords") !== -1);

// £30,000 salary, £10,000 profit, £3,000 interest.
var basic = T.calculate({ salary: 30000, profit: 10000, finance: 3000 });
eq(basic.error, false);
eq(basic.years["2026-27"].taxOnRentalProfit, 1500, "2026/27 basic case");
eq(basic.years["2027-28"].taxOnRentalProfit, 2098.83, "2027/28 basic case");
eq(basic.years["2026-27"].financeCredit, 600, "£3,000 at 20%");
eq(basic.years["2027-28"].financeCredit, 600, "2027/28 credit still 20%");
eq(basic.extraYear, 598.83);
eq(basic.extraMonth, 49.90);
eq(basic.years["2027-28"].propertyParts.length, 2, "profit crosses basic into intermediate");
eq(basic.years["2027-28"].propertyParts[0].name, "Basic");
eq(basic.years["2027-28"].propertyParts[0].amount, 117);
eq(basic.years["2027-28"].propertyParts[0].rate, 0.26);
eq(basic.years["2027-28"].propertyParts[1].name, "Intermediate");
eq(basic.years["2027-28"].propertyParts[1].amount, 9883);
eq(basic.years["2027-28"].propertyParts[1].rate, 0.27);

// Higher rate. £50,000 salary, £10,000 profit, £2,000 interest. All of the profit is in the higher band.
var higher = T.calculate({ salary: 50000, profit: 10000, finance: 2000 });
eq(higher.years["2026-27"].taxOnRentalProfit, 3800, "2026/27 higher case");
eq(higher.years["2027-28"].taxOnRentalProfit, 4400, "2027/28 higher case");
eq(higher.years["2026-27"].financeCredit, 400);
eq(higher.extraYear, 600);
eq(higher.extraMonth, 50);
eq(higher.years["2027-28"].propertyParts.length, 1);
eq(higher.years["2027-28"].propertyParts[0].rate, 0.48);

// Over £100,000. £95,000 salary, £20,000 profit, £4,000 interest. Allowance tapers.
var taper = T.calculate({ salary: 95000, profit: 20000, finance: 4000 });
eq(taper.years["2026-27"].personalAllowance, 5070, "£7,500 of allowance withdrawn");
eq(taper.years["2026-27"].taxOnRentalProfit, 11575, "2026/27 taper case");
eq(taper.years["2027-28"].taxOnRentalProfit, 12775, "2027/28 taper case");
eq(taper.years["2026-27"].financeCredit, 800);
eq(taper.years["2027-28"].propertyParts[0].rate, 0.51, "advanced property rate");
eq(taper.extraYear, 1200);
eq(taper.extraMonth, 100);

// Finance credit limited by income above the allowance, then by the tax, so it cannot create a refund.
var capped = T.calculate({ salary: 0, profit: 20000, finance: 30000 });
eq(capped.years["2026-27"].propertyTaxable, 7430);
eq(capped.years["2026-27"].financeRelievable, 7430);
eq(capped.years["2026-27"].financeCapped, true);
eq(capped.years["2026-27"].financeCredit, capped.years["2026-27"].gross);
eq(capped.years["2026-27"].taxOnRentalProfit, 0, "credit cannot create a refund");

// No taxable profit when the allowance covers it.
var covered = T.calculate({ salary: 0, profit: 10000, finance: 3000 });
eq(covered.years["2026-27"].taxOnRentalProfit, 0);
eq(covered.years["2027-28"].taxOnRentalProfit, 0);
eq(covered.extraYear, 0);

// Factsheet cross check: a £50,000 earner with no property income pays £7.30 less tax in 2027/28.
var earnOnly26 = T.incomeTax("2026-27", 50000, 0);
var earnOnly27 = T.incomeTax("2027-28", 50000, 0);
near(earnOnly26.gross - earnOnly27.gross, 7.30, "factsheet £7 take home change at £50,000");

eq(T.calculate({ salary: "bad", profit: 1, finance: 0 }).error, "Enter your salary or pension as a number, or leave it blank.");
eq(T.calculate({ salary: 1, profit: "bad", finance: 0 }).error, "Enter your rental profit as a number.");
eq(T.calculate({ salary: 1, profit: 1, finance: -5 }).error, "Enter your mortgage interest as a number, or leave it blank.");

var sentence = T.bandSentence(basic.years["2027-28"].propertyParts, "2027/28");
assert.ok(sentence.indexOf("-") === -1, "band sentence has a hyphen: " + sentence);
assert.ok(sentence.indexOf("26%") !== -1);
assert.ok(sentence.indexOf("27%") !== -1);

// Take home pay: 2026/27 stays the default before 6 April 2027.
eq(Pay.CONFIGS[0].id, "2026-27");
eq(Pay.defaultYearId("2026-12-04"), "2026-27");
eq(Pay.defaultYearId("2027-04-05"), "2026-27");
eq(Pay.defaultYearId("2027-04-06"), "2027-28");
eq(Pay.defaultYearId("2028-01-01"), "2027-28");
eq(Pay.calculate({ salary: 30000, region: "scotland", plan: "none", pensionPct: 0 }).config, "2026-27", "calculate() with no year uses 2026/27");

// 2026/27 Scottish tax on £30,000 is unchanged.
near(Pay.incomeTax(Pay.CONFIGS[0], "scotland", 30000, 0).tax, 3451.07, "2026/27 Scotland £30,000");
// 2027/28 Scottish tax on £50,000 matches the factsheet rounding of £7 less than 2026/27.
var scot26 = Pay.incomeTax(Pay.configById("2026-27"), "scotland", 50000, 0).tax;
var scot27 = Pay.incomeTax(Pay.configById("2027-28"), "scotland", 50000, 0).tax;
var ruk27 = Pay.incomeTax(Pay.configById("2027-28"), "ruk", 50000, 0).tax;
near(scot26, 8982.05, "2026/27 Scotland £50,000");
near(scot27, 8974.75, "2027/28 Scotland £50,000");
near(ruk27, 7486, "2027/28 rest of UK £50,000");
near(scot26 - scot27, 7.30, "£7.30 less Scottish tax");
near(scot27 - ruk27, 1488.75, "Scotland pays £1,488.75 more than the rest of the UK");

var cmp = Pay.compareScotland({ salary: 50000, region: "ruk", plan: "none", pensionPct: 0 });
eq(cmp.error, false);
near(cmp.incomeTaxGap, 1488.75);
var line = Pay.scotlandCompareSentence(cmp);
assert.ok(line.indexOf("Scotland vs rest of UK 2027/28") === 0, line);
assert.ok(line.indexOf("-") === -1, "comparison line has a hyphen: " + line);
assert.ok(line.indexOf("\u2013") === -1 && line.indexOf("\u2014") === -1);
assert.ok(line.indexOf("Annex A") !== -1);
assert.ok(line.indexOf("proposed") !== -1);

// Visible copy on the new page has no hyphen, en dash or em dash.
function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ");
}
var page = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
var text = visibleText(page);
["-", "\u2013", "\u2014"].forEach(function (ch) {
  var at = text.indexOf(ch);
  if (at !== -1) {
    assert.fail("visible copy has a dash near: " + JSON.stringify(text.slice(Math.max(0, at - 40), at + 40)));
  }
});
assert.ok(page.indexOf("Proposed rates, not law until the Scottish rate resolution passes") !== -1);
assert.ok(page.indexOf("FAQPage") !== -1);
assert.ok(page.indexOf("WebApplication") !== -1);
assert.ok(page.indexOf("https://www.gov.scot/publications/scottish-income-tax-2027-to-2028-technical-factsheet/") !== -1);
assert.ok(page.indexOf("https://www.gov.scot/news/income-tax-plans-for-2027-28/") !== -1);
assert.ok(page.indexOf("not tax advice") !== -1);
assert.ok(page.indexOf("£35 a month") !== -1);
assert.ok(page.indexOf("£1,500.00") !== -1);
assert.ok(page.indexOf("£2,098.83") !== -1);
assert.ok(page.indexOf("£49.90") !== -1);
assert.ok(text.indexOf("Scottish Landlord Tax Calculator 2027/28 (new property income rates)") !== -1);

var payPage = fs.readFileSync(path.join(__dirname, "../take-home-pay-calculator/index.html"), "utf8");
assert.ok(payPage.indexOf('value="2026-27" selected') !== -1, "2026/27 is the markup default");
assert.ok(payPage.indexOf("2027/28 (proposed)") !== -1);
assert.ok(payPage.indexOf("scottish-landlord-tax-calculator/") !== -1);
assert.ok(payPage.indexOf("Scotland vs rest of UK") === -1, "the comparison line is built in script, not hard coded empty");
assert.ok(fs.readFileSync(path.join(__dirname, "../take-home-pay-calculator/app.js"), "utf8").indexOf("scotlandCompareSentence") !== -1);

console.log("landlord-tax.test.js: all assertions passed");
