/* Unit tests for the childcare compensation checker.
   Run: node childcare.test.js
   The £50 on a £250 bill is the GOV.UK Tax Free Childcare example.
   The cap is £500 every 3 months, or £1,000 if the child is disabled. */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var C = require("./childcare.js");

function eq(actual, expected, msg) {
  assert.strictEqual(actual, expected, (msg || "") + " expected " + expected + " got " + actual);
}

var K = C.CONSTANTS;
eq(K.checked, "2026-11-30");
eq(K.topUp.governmentPercentOfBill, 20);
eq(K.topUp.parentPounds, 8);
eq(K.topUp.governmentPounds, 2);
eq(K.topUp.capPencePerChildPerQuarter, 50000, "£500");
eq(K.topUp.disabledCapPencePerChildPerQuarter, 100000, "£1,000");
eq(K.topUp.capPencePerChildPerYear, 200000, "£2,000");
eq(K.topUp.disabledCapPencePerChildPerYear, 400000, "£4,000");
eq(K.sources.compensation.url, "https://www.gov.uk/guidance/apply-to-claim-compensation-for-childcare-service-issues");
eq(K.sources.compensation.published, "2026-11-30");
eq(K.sources.taxFreeChildcare.url, "https://www.gov.uk/tax-free-childcare");
eq(K.sources.taxFreeChildcare.checked, "2026-11-30");
eq(K.sources.whenToApply.url, "https://www.gov.uk/free-childcare-if-working/when-to-apply");
eq(K.sources.whenToApply.checked, "2026-11-30");
eq(K.sources.genuineTexts.updated, "2026-10-05");
eq(K.termStarts.join("|"), "1 September|1 January|1 April");
eq(K.codeDeadlines[0].applyBy, "31 December");
eq(K.codeDeadlines[1].applyBy, "31 March");
eq(K.codeDeadlines[2].applyBy, "31 August");
eq(K.responseWorkingDays, 28);
assert.ok(K.quotes.reasonableCosts.indexOf("consider refunding") !== -1);
assert.ok(K.quotes.universalCredit.indexOf("change of circumstances") !== -1);
assert.ok(K.quotes.reasonableCosts.indexOf("-") === -1, "reasonable costs quote has a hyphen");
assert.ok(K.quotes.universalCredit.indexOf("-") === -1, "universal credit quote has a hyphen");

eq(C.divRoundHalfUp(150, 100), 2, "half up");
eq(C.divRoundHalfUp(149, 100), 1, "just under half");
eq(C.divRoundHalfUp(50, 100), 1);
eq(C.divRoundHalfUp(49, 100), 0);

eq(C.formatPounds(5000), "£50.00");
eq(C.formatPounds(50000), "£500.00");
eq(C.formatPounds(100000), "£1,000.00");
eq(C.formatPounds(200000), "£2,000.00");
eq(C.formatPounds(1), "£0.01");

eq(C.parseMoney("").empty, true);
eq(C.parseMoney("  ").empty, true);
eq(C.parseMoney("abc").error, true);
eq(C.parseMoney("-5").error, true);
eq(C.parseMoney("10.001").error, true);
eq(C.parseMoney("250").pence, 25000);
eq(C.parseMoney("£250").pence, 25000);
eq(C.parseMoney("2,500.00").pence, 250000);
eq(C.parseMoney("10.5").pence, 1050);
eq(C.parseMoney("10.03").pence, 1003);

// GOV.UK example: £250 bill, government adds £50. Not a quarter (£62.50).
var bill = C.estimateTopUp(25000, false);
eq(bill.rawPence, 5000, "20% of £250");
eq(bill.topUpPence, 5000);
eq(bill.capped, false);
assert.ok(bill.rawPence !== 6250, "do not divide the bill by 4");

// £8 paid as the full bill is £1.60. £2 would be the top up on an £8 deposit.
eq(C.estimateTopUp(800, false).topUpPence, 160);
eq(C.estimateTopUp(20000, false).topUpPence, 4000, "20% of a £200 deposit is £40, not the £50 in the example");

eq(C.percent20(1003), 201, "£10.03 rounds to £2.01");
eq(C.percent20(1002), 200, "£10.02 rounds to £2.00");
eq(C.percent20(3), 1, "£0.03 rounds to £0.01");
eq(C.percent20(2), 0, "£0.02 rounds to £0.00");

var atCap = C.estimateTopUp(250000, false);
eq(atCap.rawPence, 50000);
eq(atCap.topUpPence, 50000);
eq(atCap.capped, false, "£2,500 is exactly the £500 cap");

var justOver = C.estimateTopUp(250003, false);
eq(justOver.rawPence, 50001, "£2,500.03 rounds to £500.01 before the cap");
eq(justOver.topUpPence, 50000);
eq(justOver.capped, true);

var over = C.estimateTopUp(300000, false);
eq(over.rawPence, 60000);
eq(over.capPence, 50000);
eq(over.topUpPence, 50000);
eq(over.capped, true);

var disabledUnder = C.estimateTopUp(400000, true);
eq(disabledUnder.rawPence, 80000);
eq(disabledUnder.capPence, 100000);
eq(disabledUnder.topUpPence, 80000);
eq(disabledUnder.capped, false);

var disabledAt = C.estimateTopUp(500000, true);
eq(disabledAt.rawPence, 100000);
eq(disabledAt.capped, false);

var disabledOver = C.estimateTopUp(600000, true);
eq(disabledOver.rawPence, 120000);
eq(disabledOver.topUpPence, 100000);
eq(disabledOver.capped, true);

var zero = C.estimateTopUp(0, false);
eq(zero.topUpPence, 0);
eq(zero.capped, false);

assert.ok(C.estimateSentence(bill).indexOf("This is an estimate") === 0);
assert.ok(C.estimateSentence(bill).indexOf("£50.00") !== -1);
assert.ok(C.estimateSentence(bill).indexOf("£500") !== -1);
assert.ok(C.estimateSentence(over).indexOf("£600.00") !== -1);
assert.ok(C.estimateSentence(over).indexOf("£500.00") !== -1);
assert.ok(C.estimateSentence(disabledOver).indexOf("£1,000") !== -1);
assert.ok(C.estimateSentence(bill).indexOf("£2 for every £8") !== -1);

function noDash(text, label) {
  assert.ok(String(text).indexOf("-") === -1, label + " has a hyphen: " + text);
  assert.ok(String(text).indexOf("\u2013") === -1, label + " has an en dash");
  assert.ok(String(text).indexOf("\u2014") === -1, label + " has an em dash");
}

var yn = ["yes", "no", "unsure"];
var tfcCauses = ["application", "account", "other", "unsure"];
yn.forEach(function (paid) {
  tfcCauses.forEach(function (cause) {
    [false, true].forEach(function (disabled) {
      ["", "250", "3000"].forEach(function (amount) {
        var r = C.check({ scheme: "tfc", paidWithoutTopUp: paid, cause: cause, amount: amount, disabled: disabled });
        eq(r.ok, true, paid + " " + cause);
        assert.ok(r.outcome === "likely" || r.outcome === "unlikely" || r.outcome === "check");
        r.reasons.forEach(function (line) { noDash(line, "tfc reason"); });
        noDash(r.reasonableCosts, "reasonable costs");
        if (r.estimateText) noDash(r.estimateText, "estimate");
      });
    });
  });
});

var freeCauses = ["technical", "late", "appeal", "other", "unsure"];
yn.forEach(function (before) {
  yn.forEach(function (paid) {
    freeCauses.forEach(function (cause) {
      var r = C.check({ scheme: "free", beforeDeadline: before, paidForFree: paid, cause: cause });
      eq(r.ok, true);
      assert.ok(r.outcome === "likely" || r.outcome === "unlikely" || r.outcome === "check");
      r.reasons.forEach(function (line) { noDash(line, "free reason"); });
      eq(r.reasonableCosts, undefined, "reasonable costs stay on the Tax Free Childcare part");
    });
  });
});

var likelyApp = C.check({ scheme: "tfc", paidWithoutTopUp: "yes", cause: "application", amount: "250" });
eq(likelyApp.outcome, "likely");
eq(likelyApp.headline, "Likely");
eq(likelyApp.estimate.topUpPence, 5000);
assert.ok(likelyApp.reasons[1].indexOf("complete your application") !== -1);

var likelyAccount = C.check({ scheme: "tfc", paidWithoutTopUp: "yes", cause: "account", amount: "3000", disabled: true });
eq(likelyAccount.outcome, "likely");
eq(likelyAccount.estimate.topUpPence, 60000, "£3,000 is under the disabled cap");
eq(likelyAccount.estimate.capped, false);

var cappedLikely = C.check({ scheme: "tfc", paidWithoutTopUp: "yes", cause: "account", amount: "6000", disabled: true });
eq(cappedLikely.estimate.topUpPence, 100000);
eq(cappedLikely.estimate.capped, true);

eq(C.check({ scheme: "tfc", paidWithoutTopUp: "no", cause: "application" }).outcome, "unlikely");
eq(C.check({ scheme: "tfc", paidWithoutTopUp: "no", cause: "other" }).outcome, "unlikely");
eq(C.check({ scheme: "tfc", paidWithoutTopUp: "yes", cause: "unsure" }).outcome, "check");
eq(C.check({ scheme: "tfc", paidWithoutTopUp: "unsure", cause: "application" }).outcome, "check");
eq(C.check({ scheme: "tfc", paidWithoutTopUp: "yes", cause: "other" }).outcome, "check");
eq(C.check({ scheme: "tfc", paidWithoutTopUp: "unsure", cause: "other" }).outcome, "check");

var blankAmount = C.check({ scheme: "tfc", paidWithoutTopUp: "yes", cause: "application", amount: "" });
eq(blankAmount.outcome, "likely");
eq(blankAmount.estimate, null);

eq(C.check({ scheme: "tfc", paidWithoutTopUp: "yes", cause: "application", amount: "nope" }).ok, false);
eq(C.check({ scheme: "tfc", paidWithoutTopUp: "", cause: "application" }).ok, false);
eq(C.check({}).ok, false);
eq(C.check({ scheme: "tfc" }).error, "Answer each Tax Free Childcare question.");

["technical", "late", "appeal"].forEach(function (cause) {
  var r = C.check({ scheme: "free", beforeDeadline: "yes", paidForFree: "yes", cause: cause });
  eq(r.outcome, "likely", cause);
  eq(r.headline, "Likely");
});
eq(C.check({ scheme: "free", beforeDeadline: "no", paidForFree: "yes", cause: "technical" }).outcome, "unlikely");
eq(C.check({ scheme: "free", beforeDeadline: "yes", paidForFree: "no", cause: "late" }).outcome, "unlikely");
eq(C.check({ scheme: "free", beforeDeadline: "yes", paidForFree: "yes", cause: "other" }).outcome, "unlikely");
eq(C.check({ scheme: "free", beforeDeadline: "unsure", paidForFree: "yes", cause: "appeal" }).outcome, "check");
eq(C.check({ scheme: "free", beforeDeadline: "no", paidForFree: "unsure", cause: "technical" }).outcome, "unlikely");
eq(C.check({ scheme: "free", beforeDeadline: "yes", paidForFree: "yes", cause: "" }).ok, false);

var late = C.check({ scheme: "free", beforeDeadline: "yes", paidForFree: "yes", cause: "late" });
assert.ok(late.reasons.join(" ").indexOf("standard processing times") !== -1);
assert.ok(late.reasons.join(" ").indexOf("1 September") !== -1);
var appeal = C.check({ scheme: "free", beforeDeadline: "yes", paidForFree: "yes", cause: "appeal" });
assert.ok(appeal.reasons.join(" ").indexOf("appealed a decision") !== -1);

function visibleCopy(html) {
  var without = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  function attr(key) {
    var re = new RegExp("(?:name|property)=\"" + key + "\"[^>]*content=\"([^\"]*)\"|content=\"([^\"]*)\"[^>]*(?:name|property)=\"" + key + "\"", "i");
    var m = without.match(re);
    return m ? (m[1] || m[2] || "") : "";
  }
  var title = (without.match(/<title>([\s\S]*?)<\/title>/i) || ["", ""])[1];
  var bits = [
    title,
    attr("description"),
    attr("og:title"),
    attr("og:description"),
    attr("twitter:title"),
    attr("twitter:description")
  ];
  var body = without.match(/<body[\s\S]*<\/body>/i);
  var chunk = body ? body[0] : without;
  chunk = chunk.replace(/<[^>]+>/g, " ");
  chunk = chunk.replace(/&amp;/g, "&").replace(/&pound;/g, "£").replace(/&#39;/g, "'").replace(/&copy;/g, " ").replace(/&[^;]+;/g, " ");
  return bits.join(" ") + " " + chunk;
}

var page = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
var app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
noDash(visibleCopy(page), "page");
var shown = app.match(/textContent = "([^"]*)"/g) || [];
eq(shown.length > 0, true, "app sets visible sentences");
shown.forEach(function (line) { noDash(line, "app sentence"); });

assert.ok(page.indexOf("https://www.gov.uk/guidance/apply-to-claim-compensation-for-childcare-service-issues") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/tax-free-childcare") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/free-childcare-if-working/when-to-apply") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/universal-credit/changes-of-circumstances") !== -1);
assert.ok(page.indexOf("https://www.gov.uk/guidance/check-if-a-text-message-youve-received-from-hmrc-is-genuine") !== -1);
assert.ok(page.indexOf("https://www.tax.service.gov.uk/submissions/new-form/claim-compensation-from-the-childcare-service") !== -1);
assert.ok(page.indexOf("../is-this-hmrc-message-real/") !== -1);
assert.ok(page.indexOf("£500") !== -1);
assert.ok(page.indexOf("£1,000") !== -1);
assert.ok(page.indexOf("£2,000") !== -1);
assert.ok(page.indexOf("£4,000") !== -1);
assert.ok(page.indexOf("1 September") !== -1);
assert.ok(page.indexOf("1 January") !== -1);
assert.ok(page.indexOf("1 April") !== -1);
assert.ok(page.indexOf("31 August") !== -1);
assert.ok(page.indexOf("31 December") !== -1);
assert.ok(page.indexOf("31 March") !== -1);
assert.ok(page.indexOf("standard processing times") !== -1);
assert.ok(page.indexOf("successfully appealed a decision") !== -1);
assert.ok(page.indexOf("technical difficulties") !== -1);
assert.ok(page.indexOf("National Insurance number") !== -1);
assert.ok(page.indexOf("change of circumstances") !== -1);
assert.ok(page.indexOf("This is an estimate") !== -1);
assert.ok(page.indexOf("not an official HMRC tool") !== -1);
assert.ok(page.indexOf("Guidance, not advice") !== -1);
assert.ok(page.indexOf("FAQPage") !== -1);
assert.ok(page.indexOf("WebApplication") !== -1);
assert.ok(page.indexOf("canonical") !== -1);
assert.ok(page.indexOf("cloudflareinsights") === -1, "no tracking");
assert.ok(page.indexOf("gumroad") === -1, "no ads");
assert.ok(page.indexOf("class=\"ps-top\"") !== -1);
assert.ok(page.indexOf("class=\"ps-foot\"") !== -1);

var index = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert.ok(index.indexOf("../tools/childcare-service-compensation-checker/") !== -1);
var sitemap = fs.readFileSync(path.join(__dirname, "../../sitemap.xml"), "utf8");
assert.ok(sitemap.indexOf("https://e13ctr0n1c.github.io/tools/childcare-service-compensation-checker/") !== -1);
var hmrc = fs.readFileSync(path.join(__dirname, "../is-this-hmrc-message-real/index.html"), "utf8");
assert.ok(hmrc.indexOf("../childcare-service-compensation-checker/") !== -1);
assert.ok(hmrc.indexOf("childcare compensation") !== -1);

console.log("childcare.test.js: all assertions passed");
