/* Unit tests for the TV licence checker.
   Run: node tv-licence.test.js
   Fees are the figures TV Licensing and GOV.UK published, checked 29 November 2026.
   Colour £180.00. Black and white £60.50. Blind concession is 50%. */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var T = require("./tv-licence.js");

function eq(actual, expected, msg) {
  assert.strictEqual(actual, expected, (msg || "") + " expected " + expected + " got " + actual);
}

function noDash(text, msg) {
  assert.ok(text.indexOf("-") === -1, (msg || "copy") + " has a hyphen: " + text);
  assert.ok(text.indexOf("\u2014") === -1, (msg || "copy") + " has an em dash");
  assert.ok(text.indexOf("\u2013") === -1, (msg || "copy") + " has an en dash");
}

function scanResult(result, msg) {
  noDash(result.headline, msg + " headline");
  noDash(result.sub, msg + " sub");
  noDash(result.share, msg + " share");
  result.reasons.forEach(function (reason, i) { noDash(reason, msg + " reason " + i); });
}

eq(T.FEES.checkedOn, "2026-11-29", "fee date");
eq(T.FEES.colourPence, 18000, "colour fee");
eq(T.FEES.blackAndWhitePence, 6050, "black and white fee");
eq(T.FEES.blindPercent, 50, "blind percent");
eq(T.FEES.arcPossiblePence, 750, "care home fee published as possible");
eq(T.FEES.proposal.checkedOn, "2026-12-16", "proposal date");
eq(T.FEES.proposal.april2027Pence, 18600, "April 2027 colour fee");
eq(T.FEES.proposal.household2028Pence, 15000, "proposed household fee");
eq(T.FEES.colourPence - T.FEES.proposal.household2028Pence, 3000, "£30 less than now");
eq(T.FEES.proposal.april2027Pence - T.FEES.proposal.household2028Pence, 3600, "£36 less than April 2027");
assert.ok(T.FEES.sources.bbc.indexOf("bbc.co.uk/news/articles/cqgklvze1lp2o") !== -1);
eq(T.formatPounds(18000), "£180.00");
eq(T.formatPounds(6050), "£60.50");
eq(T.formatPounds(9000), "£90.00");
eq(T.formatPounds(3025), "£30.25");
eq(T.formatPounds(0), "£0.00");
assert.ok(T.FEES.sources.leaflet.indexOf("tvlicensing.co.uk") !== -1);
assert.ok(T.FEES.sources.govLicence.indexOf("www.gov.uk/find-licences/tv-licence") !== -1);
assert.ok(T.FEES.sources.govFee.indexOf("cost-of-tv-licence-fee-set-for-202627") !== -1);

var missing = T.check({});
eq(missing.ok, false);
var missingPlayer = T.check({ live: "no" });
eq(missingPlayer.ok, false);

var netflixOnly = T.check({ live: "no", iplayer: "no" });
eq(netflixOnly.ok, true);
eq(netflixOnly.verdict, "dont");
eq(netflixOnly.feePence, null);
assert.ok(netflixOnly.reasons[1].indexOf("Netflix") !== -1);
assert.ok(netflixOnly.reasons[2].indexOf("No Licence Needed") !== -1);
assert.ok(netflixOnly.reasons[2].indexOf("refund") !== -1);
scanResult(netflixOnly, "on demand only");

var live = T.check({ live: "yes", iplayer: "no" });
eq(live.verdict, "need");
eq(live.feePence, 18000);
eq(live.feeText, "£180.00");
eq(live.feeCertain, true);
assert.ok(live.reasons[0].indexOf("YouTube") !== -1);
assert.ok(live.reasons[0].indexOf("NOW") !== -1);
scanResult(live, "live");

var iplayer = T.check({ live: "no", iplayer: "yes" });
eq(iplayer.verdict, "need");
eq(iplayer.feePence, 18000);
assert.ok(iplayer.reasons[0].indexOf("BBC iPlayer") !== -1);
scanResult(iplayer, "iplayer");

var both = T.check({ live: "yes", iplayer: "yes" });
eq(both.verdict, "need");
eq(both.reasons.length, 2);

var bw = T.check({ live: "yes", iplayer: "no", set: "blackAndWhite" });
eq(bw.feePence, 6050);
eq(bw.feeText, "£60.50");
scanResult(bw, "black and white");

var unsureLive = T.check({ live: "unsure", iplayer: "no" });
eq(unsureLive.verdict, "check");
eq(unsureLive.feePence, null);
scanResult(unsureLive, "unsure live");

var unsurePlayer = T.check({ live: "no", iplayer: "unsure" });
eq(unsurePlayer.verdict, "check");

var bothUnsure = T.check({ live: "unsure", iplayer: "unsure" });
eq(bothUnsure.verdict, "check");

var yesAndUnsure = T.check({ live: "yes", iplayer: "unsure" });
eq(yesAndUnsure.verdict, "need");
eq(yesAndUnsure.feePence, 18000);

var free = T.check({ live: "yes", iplayer: "no", age: "75" });
eq(free.verdict, "need");
eq(free.feePence, 0);
eq(free.feeText, "£0.00");
assert.ok(free.reasons.join(" ").indexOf("Pension Credit") !== -1);
scanResult(free, "free");

var freeBeatsBlind = T.check({ live: "yes", iplayer: "yes", age: "75", blind: "yes", arc: "yes" });
eq(freeBeatsBlind.feePence, 0);
assert.ok(freeBeatsBlind.reasons.join(" ").indexOf("not also applying") !== -1);

var age74 = T.check({ live: "yes", iplayer: "no", age: "74" });
eq(age74.verdict, "need");
eq(age74.feePence, null);
assert.ok(age74.sub.indexOf("short term") !== -1);
assert.ok(age74.reasons.join(" ").indexOf("Channel Islands") !== -1);
scanResult(age74, "age 74");

var blindColour = T.check({ live: "no", iplayer: "yes", blind: "yes" });
eq(blindColour.verdict, "need");
eq(blindColour.feePence, 9000);
eq(blindColour.feeText, "£90.00");
assert.ok(blindColour.reasons.join(" ").indexOf("50%") !== -1);
scanResult(blindColour, "blind colour");

var blindBw = T.check({ live: "yes", iplayer: "no", set: "blackAndWhite", blind: "yes" });
eq(blindBw.feePence, 3025);
eq(blindBw.feeText, "£30.25");
scanResult(blindBw, "blind black and white");

var arc = T.check({ live: "yes", iplayer: "no", arc: "yes" });
eq(arc.verdict, "need");
eq(arc.feePence, null, "care home fee is not applied as a certain charge");
assert.ok(arc.reasons.join(" ").indexOf("£7.50") !== -1);
assert.ok(arc.reasons.join(" ").indexOf("£180.00") !== -1);
assert.ok(arc.share.indexOf("not automatic") !== -1);
scanResult(arc, "care home");

var arcBlind = T.check({ live: "yes", iplayer: "no", arc: "yes", blind: "yes" });
eq(arcBlind.feePence, null);
assert.ok(arcBlind.sub.indexOf("not combining") !== -1);
scanResult(arcBlind, "care home and blind");

var studentCovered = T.check({ live: "yes", iplayer: "yes", student: "yes" });
eq(studentCovered.verdict, "dont");
eq(studentCovered.feePence, null);
assert.ok(studentCovered.reasons.join(" ").indexOf("battery powered") !== -1);
assert.ok(studentCovered.reasons.join(" ").indexOf("not plugged into the mains") !== -1);
assert.ok(studentCovered.reasons.join(" ").indexOf("aerial") !== -1);
scanResult(studentCovered, "student");

var studentUnsure = T.check({ live: "yes", iplayer: "no", student: "unsure" });
eq(studentUnsure.verdict, "check");
scanResult(studentUnsure, "student unsure");

var studentButNoViewing = T.check({ live: "no", iplayer: "no", student: "yes" });
eq(studentButNoViewing.verdict, "dont");
assert.ok(studentButNoViewing.reasons.join(" ").indexOf("does not change") !== -1);

var ageUnsure = T.check({ live: "yes", iplayer: "no", age: "unsure" });
eq(ageUnsure.verdict, "need");
eq(ageUnsure.feePence, 18000);
eq(ageUnsure.feeCertain, false);
scanResult(ageUnsure, "age unsure");

function scanChange(change, msg) {
  noDash(change.banner, msg + " banner");
  noDash(change.share, msg + " share");
  change.paragraphs.forEach(function (p, i) { noDash(p, msg + " paragraph " + i); });
}

var less = T.householdChange(live, "colour");
eq(less.outcome, "less");
eq(less.lessThanNowPence, 3000);
eq(less.lessThanNextPence, 3600);
eq(less.banner, "A proposal. Parliament still has to pass it.");
assert.ok(less.paragraphs.join(" ").indexOf("£30 less") !== -1);
assert.ok(less.paragraphs.join(" ").indexOf("£36 less") !== -1);
assert.ok(less.share.indexOf("£30 less") !== -1);
assert.ok(less.share.indexOf("£36 less") !== -1);
assert.ok(less.paragraphs.join(" ").indexOf("£100") !== -1);
assert.ok(less.paragraphs.join(" ").indexOf("existing concessions") !== -1);
assert.ok(less.paragraphs.join(" ").indexOf("1 January 2028") !== -1);
scanChange(less, "full colour");

var fromZero = T.householdChange(netflixOnly, "colour");
eq(fromZero.outcome, "more");
eq(fromZero.moreFromZeroPence, 15000);
assert.ok(fromZero.paragraphs.join(" ").indexOf("from £0 to £150") !== -1);
assert.ok(fromZero.share.indexOf("£150 more") !== -1);
scanChange(fromZero, "no licence today");

var unsureChange = T.householdChange(unsureLive, "colour");
eq(unsureChange.outcome, "check");
assert.ok(unsureChange.paragraphs.join(" ").indexOf("£30 less") !== -1);
assert.ok(unsureChange.paragraphs.join(" ").indexOf("from £0 to £150") !== -1);
scanChange(unsureChange, "need to check");

var blindChange = T.householdChange(blindColour, "colour");
eq(blindChange.outcome, "lessWithCaveat");
assert.ok(blindChange.paragraphs.join(" ").indexOf("existing concessions remain") !== -1);
assert.ok(blindChange.share.indexOf("existing concessions remain") !== -1);
scanChange(blindChange, "blind concession");

var bwChange = T.householdChange(bw, "blackAndWhite");
eq(bwChange.outcome, "lessWithCaveat");
assert.ok(bwChange.paragraphs.join(" ").indexOf("£60.50") !== -1);
assert.ok(bwChange.paragraphs.join(" ").indexOf("£30 less") !== -1);
scanChange(bwChange, "black and white");

var freeChange = T.householdChange(free, "colour");
eq(freeChange.outcome, "lessWithCaveat");
assert.ok(freeChange.paragraphs.join(" ").indexOf("not replacing that free licence") !== -1);
scanChange(freeChange, "free licence");

var waiting = T.householdChange({ ok: false }, "colour");
eq(waiting.ok, false);
eq(waiting.outcome, "waiting");
scanChange(waiting, "waiting");

var noPrices = T.auditSpend([]);
eq(noPrices.ok, true);
eq(noPrices.monthlyPence, 0);
eq(noPrices.yearlyPence, 0);
noDash(noPrices.share, "empty spend");

var missingPrice = T.auditSpend([{ id: "netflix", monthly: "" }, { id: "prime", monthly: "   " }]);
eq(missingPrice.monthlyPence, 0);
eq(missingPrice.counted.length, 0);
eq(missingPrice.missing.length, 2);
noDash(missingPrice.share, "missing prices");

var totals = T.auditSpend([
  { id: "netflix", monthly: "10.99" },
  { id: "prime", monthly: "8.99" }
]);
eq(totals.ok, true);
eq(totals.monthlyPence, 1998, "10.99 + 8.99");
eq(totals.yearlyPence, 23976, "monthly times 12");
eq(totals.monthlyText, "£19.98");
eq(totals.yearlyText, "£239.76");
eq(totals.share, "I pay £19.98 a month (£239.76 a year) for Netflix and Prime Video.");
noDash(totals.share, "two service total");

var three = T.auditSpend([
  { id: "netflix", monthly: "9.99" },
  { id: "disney", monthly: "4.99" },
  { id: "now", monthly: "9.99" },
  { id: "hbo", monthly: "" }
]);
eq(three.monthlyPence, 2497);
eq(three.yearlyPence, 29964);
assert.ok(three.share.indexOf("HBO Max") !== -1);
assert.ok(three.share.indexOf("no price yet") !== -1);
noDash(three.share, "partial total");

var zeroTyped = T.auditSpend([{ id: "youtube", monthly: "0" }, { id: "tiktok", monthly: "£4.99" }]);
eq(zeroTyped.monthlyPence, 499);
eq(zeroTyped.yearlyPence, 5988);
eq(zeroTyped.counted.length, 2);

var commaPrice = T.auditSpend([{ id: "discovery", monthly: "1,299.50" }]);
eq(commaPrice.monthlyPence, 129950);
eq(commaPrice.yearlyPence, 1559400);

eq(T.parseMonthly("12.999").error !== undefined, true);
eq(T.parseMonthly("-1").error !== undefined, true);
eq(T.parseMonthly("abc").error !== undefined, true);
eq(T.auditSpend([{ id: "netflix", monthly: "12.999" }]).ok, false);
eq(T.auditSpend([{ id: "made-up", monthly: "1" }]).ok, false);

var line = T.resultLine(netflixOnly, totals);
assert.ok(line.indexOf("likely do not need a TV Licence") !== -1);
assert.ok(line.indexOf("£19.98 a month") !== -1);
assert.ok(line.indexOf("£150 more") !== -1);
assert.ok(line.indexOf("from £0 to £150") !== -1);
noDash(line, "shareable result");

var lineNoSpend = T.resultLine(live, noPrices, "colour");
assert.ok(lineNoSpend.indexOf("£180.00") !== -1);
assert.ok(lineNoSpend.indexOf("I do not keep a price list") === -1);
assert.ok(lineNoSpend.indexOf("£30 less") !== -1);
assert.ok(lineNoSpend.indexOf("£36 less") !== -1);
noDash(lineNoSpend, "result without prices");

var page = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(page.indexOf("\u2014") === -1, "page has an em dash");
assert.ok(page.indexOf("\u2013") === -1, "page has an en dash");
assert.ok(page.indexOf("https://e13ctr0n1c.github.io/tools/do-i-need-a-tv-licence/") !== -1);
assert.ok(page.indexOf('property="og:title"') !== -1);
assert.ok(page.indexOf('rel="canonical"') !== -1);
assert.ok(page.indexOf("FAQPage") !== -1);
assert.ok(page.indexOf("WebApplication") !== -1);
assert.ok(page.indexOf("£180.00") !== -1);
assert.ok(page.indexOf("£60.50") !== -1);
assert.ok(page.indexOf("£186") !== -1);
assert.ok(page.indexOf("£150") !== -1);
assert.ok(page.indexOf("£30 less") !== -1);
assert.ok(page.indexOf("£36 less") !== -1);
assert.ok(page.indexOf("What changes in 2028?") !== -1);
assert.ok(page.indexOf("A proposal. Parliament still has to pass it.") !== -1);
assert.ok(page.indexOf("BBC £150 household fee: will you pay more or less? (2028 checker)") !== -1);
assert.ok(page.indexOf("An estimate, not advice") !== -1);
assert.ok(page.indexOf('"dateModified": "2026-12-18"') !== -1);
assert.ok(page.indexOf("<!-- GOV.UK white paper link goes here -->") === -1);
assert.ok(page.indexOf(T.FEES.sources.whitePaper) !== -1);
assert.ok(page.indexOf(T.FEES.sources.pressRelease) !== -1);
assert.ok(page.indexOf("£100") !== -1);
assert.ok(page.indexOf("static.cloudflareinsights.com") === -1, "no analytics");
assert.ok(page.indexOf("gumroad.com") === -1, "no ads");
assert.ok(page.indexOf(T.FEES.sources.govLicence) !== -1);
assert.ok(page.indexOf(T.FEES.sources.forYourHome) !== -1);
assert.ok(page.indexOf(T.FEES.sources.leaflet) !== -1);
assert.ok(page.indexOf(T.FEES.sources.noLicence) !== -1);
assert.ok(page.indexOf(T.FEES.sources.bbc) !== -1);
assert.ok(page.indexOf("class=\"ps-top\"") !== -1);
assert.ok(page.indexOf("class=\"ps-foot\"") !== -1);

var visible = page
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&pound;/g, "£")
  .replace(/&amp;/g, "&")
  .replace(/\s+/g, " ");
assert.ok(visible.indexOf("-") === -1, "visible copy has a hyphen: " + visible.slice(Math.max(0, visible.indexOf("-") - 40), visible.indexOf("-") + 40));
assert.ok(visible.indexOf("£180.00") !== -1);
assert.ok(visible.indexOf("not legal advice") !== -1);
assert.ok(visible.indexOf("An estimate, not advice") !== -1);
assert.ok(visible.indexOf("£60.50") !== -1);
var llms = fs.readFileSync(path.join(__dirname, "../../llms.txt"), "utf8");
assert.ok(llms.indexOf("https://e13ctr0n1c.github.io/tools/do-i-need-a-tv-licence/") !== -1, "llms.txt");

var toolsIndex = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert.ok(toolsIndex.indexOf("do-i-need-a-tv-licence/") !== -1, "tools index link");
var sitemap = fs.readFileSync(path.join(__dirname, "../../sitemap.xml"), "utf8");
assert.ok(sitemap.indexOf("https://e13ctr0n1c.github.io/tools/do-i-need-a-tv-licence/</loc><lastmod>2026-12-18</lastmod>") !== -1, "sitemap date");

console.log("tv-licence.test.js: all assertions passed");
