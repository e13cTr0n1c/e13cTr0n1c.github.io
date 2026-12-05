/* Miners' pension rise estimator. Pure logic, no DOM.
   Browser: window.Mps. Node: require.
   Checked 5 December 2026.

   The pension figures come from the HM Treasury release of 4 December 2026:
   https://www.gov.uk/government/news/chancellor-ends-decades-long-injustice-for-former-miners-with-12bn-pension-scheme-transfer
   £1.2 billion Guarantor's Fund. Weekly pensions rise by around £18 from
   April 2027. The notes say this is worth £18 more a week to the average
   member. The extra payments are backdated to November 2024. Over 100,000
   former mineworkers and their families. Autumn 2024: £1.5 billion Investment
   Reserve, a 32% increase, average £29 a week, around 110,000 members.
   British Coal Staff Superannuation Scheme: £2.3 billion in 2025, around
   40,000 former British Coal staff. That staff scheme is not estimated here.

   The 32% and £29 imply an average pension after the 2024 rise of
   £29 / 0.32 + £29 = £119.625 a week. £18 / £119.625 = 48/319.
   I multiply the weekly pension by 48/319 and round to the nearest penny.
   The £18 line is the published average, kept separate.

   Income tax bands are read from the take home pay calculator, which stores
   the 2026/27 UK and Scottish bands checked against:
   https://www.gov.uk/income-tax-rates
   https://www.gov.uk/scottish-income-tax
   Pension income is usually taxable:
   https://www.gov.uk/tax-on-pension
   Personal Allowance £12,570. It falls by £1 for every £2 of income above
   £100,000. Tax is rounded to the nearest penny, half up.
*/
(function (root) {
  "use strict";

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  var RULES = {
    checked: "2026-12-05",
    releaseUrl: "https://www.gov.uk/government/news/chancellor-ends-decades-long-injustice-for-former-miners-with-12bn-pension-scheme-transfer",
    incomeTaxUrl: "https://www.gov.uk/income-tax-rates",
    scotlandUrl: "https://www.gov.uk/scottish-income-tax",
    pensionTaxUrl: "https://www.gov.uk/tax-on-pension",
    pensionCreditUrl: "https://www.gov.uk/pension-credit",
    mpsUrl: "https://www.mps-pension.org.uk/",
    citizensAdviceUrl: "https://www.citizensadvice.org.uk/",
    averageWeeklyPence: 1800,
    priorWeeklyPence: 2900,
    priorPercent: 32,
    impliedBeforePounds: "90.625",
    impliedAfterPounds: "119.625",
    upliftNum: 48,
    upliftDen: 319,
    defaultStart: "2024-11-01",
    defaultEnd: "2027-04-01",
    taxYear: "2026/27",
    maxPence: 1000000000,
    maxDays: 3660
  };

  var DERIVATION = "In Autumn 2024 the government transferred the scheme's £1.5 billion Investment Reserve. HM Treasury says that was a 32% increase, worth an average of £29 a week, for around 110,000 members. If £29 is 32% of the average pension before that rise, the average before the rise was £29 divided by 0.32, which is £90.625 a week. Add the £29 and the average after that rise is £119.625 a week. The 4 December 2026 transfer is worth £18 more a week to the average member. The opening line of the announcement says around £18. £18 divided by £119.625 is 15.05% when rounded to two decimal places. I multiply your weekly pension by 18 divided by 119.625, which is the same as 48 divided by 319. I show 15.05% so you can see the size of that fraction. This estimate uses the published averages. The trustees have not published a percentage for each member.";

  function taxCfg() {
    var pay = null;
    if (typeof require === "function") {
      try { pay = require("../take-home-pay-calculator/pay.js"); } catch (e) { pay = null; }
    }
    if (!pay && root && root.Pay) pay = root.Pay;
    if (!pay || !pay.CONFIGS || !pay.CONFIGS[0] || !pay.CONFIGS[0].incomeTax) return null;
    return pay.CONFIGS[0];
  }

  function parseISO(iso) {
    var p = String(iso || "").split("-");
    if (p.length !== 3) return NaN;
    if (!/^\d{4}$/.test(p[0]) || !/^\d{2}$/.test(p[1]) || !/^\d{2}$/.test(p[2])) return NaN;
    var y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
    if (m < 1 || m > 12 || d < 1 || d > 31) return NaN;
    var t = Date.UTC(y, m - 1, d);
    var dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return NaN;
    return t;
  }

  function daysBetween(start, end) {
    var a = parseISO(start), b = parseISO(end);
    if (!isFinite(a) || !isFinite(b)) return null;
    return Math.round((b - a) / 86400000);
  }

  function formatDate(iso) {
    var p = String(iso).split("-");
    return Number(p[2]) + " " + MONTHS[Number(p[1]) - 1] + " " + p[0];
  }

  function formatPounds(pence) {
    var n = Math.abs(Math.round(Number(pence)));
    var pounds = Math.floor(n / 100);
    var frac = n % 100;
    var s = String(pounds);
    var out = "";
    while (s.length > 3) {
      out = "," + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    return "£" + s + out + "." + (frac < 10 ? "0" : "") + frac;
  }

  /* Round half up for a non negative integer numerator and a positive denominator. */
  function divRound(numerator, denominator) {
    return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
  }

  function weekLabel(days) {
    var weeks = Math.floor(days / 7);
    var rem = days % 7;
    var weekPart = weeks === 1 ? "1 week" : weeks + " weeks";
    if (rem === 0) return weekPart;
    var dayPart = rem === 1 ? "1 day" : rem + " days";
    if (weeks === 0) return dayPart;
    return weekPart + " and " + dayPart;
  }

  function moneyToPence(value) {
    if (value === "" || value === null || value === undefined) return null;
    var s = String(value).trim().replace(/£/g, "").replace(/,/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    var parts = s.split(".");
    var frac = parts[1] ? parts[1] : "";
    while (frac.length < 2) frac += "0";
    var pence = Number(parts[0]) * 100 + Number(frac);
    if (!isFinite(pence) || pence > RULES.maxPence) return null;
    return pence;
  }

  function allowancePence(incomePence, cfg) {
    var start = Math.round(cfg.taperStart * 100);
    var pa = Math.round(cfg.personalAllowance * 100);
    if (incomePence <= start) return pa;
    var overPounds = Math.floor((incomePence - start) / 100);
    var reductionPence = Math.floor(overPounds / 2) * 100;
    return Math.max(0, pa - reductionPence);
  }

  function taxOnIncome(incomePence, scotland) {
    var cfg = taxCfg();
    if (!cfg) return null;
    var region = scotland ? "scotland" : "ruk";
    var bands = cfg.incomeTax[region];
    if (!bands) return null;
    var pa = allowancePence(incomePence, cfg);
    var taxable = Math.max(0, incomePence - pa);
    var acc = 0;
    var parts = [];
    var lo = 0;
    for (var i = 0; i < bands.length; i++) {
      var b = bands[i];
      var hi = b.to === null || b.to === undefined ? null : Math.round(b.to * 100);
      var top = hi === null ? taxable : hi;
      var amt = Math.max(0, Math.min(taxable, top) - lo);
      var ratePct = Math.round(b.rate * 100);
      acc += amt * ratePct;
      parts.push({ name: b.name, ratePct: ratePct, amountPence: amt });
      if (hi === null) break;
      lo = hi;
    }
    return {
      taxPence: divRound(acc, 100),
      personalAllowancePence: pa,
      taxablePence: taxable,
      parts: parts
    };
  }

  function toWeeklyPence(pence, period) {
    if (period === "week") return pence;
    if (period === "month") return divRound(pence * 12, 52);
    return divRound(pence, 52);
  }

  function toAnnualPence(pence, period) {
    if (period === "week") return pence * 52;
    if (period === "month") return pence * 12;
    return pence;
  }

  function upliftPence(weeklyPence) {
    return divRound(weeklyPence * RULES.upliftNum, RULES.upliftDen);
  }

  function lumpSlices(basePence, lumpPence, scotland) {
    var before = taxOnIncome(basePence, scotland);
    var after = taxOnIncome(basePence + lumpPence, scotland);
    if (!before || !after) return null;
    if (before.personalAllowancePence !== after.personalAllowancePence) {
      return { slices: null, paChanged: true, before: before, after: after };
    }
    var pa = before.personalAllowancePence;
    var slices = [];
    var unused = Math.max(0, pa - basePence);
    var inPa = Math.min(lumpPence, unused);
    if (inPa > 0) slices.push({ name: "Personal Allowance", ratePct: 0, amountPence: inPa });
    var cfg = taxCfg();
    var bands = cfg.incomeTax[scotland ? "scotland" : "ruk"];
    var cursor = Math.max(0, basePence - pa);
    var taxedEnd = Math.max(0, basePence + lumpPence - pa);
    for (var i = 0; i < bands.length && cursor < taxedEnd; i++) {
      var b = bands[i];
      var hi = b.to === null || b.to === undefined ? Infinity : Math.round(b.to * 100);
      if (hi <= cursor) continue;
      var amt = Math.min(taxedEnd, hi) - cursor;
      if (amt > 0) slices.push({ name: b.name, ratePct: Math.round(b.rate * 100), amountPence: amt });
      cursor += amt;
    }
    return { slices: slices, paChanged: false, before: before, after: after };
  }

  function joinAnd(bits) {
    if (bits.length === 1) return bits[0];
    if (bits.length === 2) return bits[0] + " and " + bits[1];
    return bits.slice(0, -1).join(", ") + " and " + bits[bits.length - 1];
  }

  function describeSlices(slices) {
    if (!slices || !slices.length) return "";
    if (slices.length === 1) {
      if (slices[0].ratePct === 0) return "The back pay all sits inside your Personal Allowance.";
      return "The back pay all falls in the " + slices[0].name.toLowerCase() + " band (" + slices[0].ratePct + "%).";
    }
    var bits = slices.map(function (s) {
      if (s.ratePct === 0) return formatPounds(s.amountPence) + " sits inside your Personal Allowance";
      return formatPounds(s.amountPence) + " falls in the " + s.name.toLowerCase() + " band (" + s.ratePct + "%)";
    });
    return "Of this back pay, " + joinAnd(bits) + ".";
  }

  function buildFlags(pack) {
    var flags = [];
    if (!pack) return flags;
    if (pack.paChanged) {
      flags.push("Your Personal Allowance changes across this back pay. It goes down by £1 for every £2 that your income is above £100,000. That can pull more of your income into tax. The tax figure includes that.");
      return flags;
    }
    var slices = pack.slices || [];
    var hasPa = false;
    var taxedRates = [];
    slices.forEach(function (s) {
      if (s.ratePct === 0 && s.amountPence > 0) hasPa = true;
      if (s.ratePct > 0) taxedRates.push(s.ratePct);
    });
    if (hasPa && taxedRates.length) {
      flags.push("This back pay uses up the rest of your Personal Allowance and part of it is taxed.");
    }
    if (taxedRates.length > 1) {
      flags.push("This back pay crosses into another tax band, so it is taxed at more than one rate.");
    }
    return flags;
  }

  function periodOk(period) {
    return period === "week" || period === "month" || period === "year";
  }

  function calculate(input) {
    input = input || {};
    var cfg = taxCfg();
    if (!cfg) return { ok: false, error: "I could not load the Income Tax bands." };

    if (input.pension === "" || input.pension === null || input.pension === undefined) {
      return { ok: false, error: "Enter your MPS pension in pounds." };
    }
    var pensionPence = moneyToPence(input.pension);
    if (pensionPence === null) return { ok: false, error: "Enter your MPS pension from £0 to £10,000,000, in pounds and pence." };
    if (!periodOk(input.pensionPeriod)) return { ok: false, error: "Choose weekly, monthly or yearly for your MPS pension." };

    var otherRaw = input.other;
    if (otherRaw === "" || otherRaw === null || otherRaw === undefined) otherRaw = "0";
    var otherPence = moneyToPence(otherRaw);
    if (otherPence === null) return { ok: false, error: "Enter your other taxable income from £0 to £10,000,000, or leave it blank." };
    if (!periodOk(input.otherPeriod)) return { ok: false, error: "Choose weekly, monthly or yearly for your other income." };

    var days = daysBetween(input.start, input.end);
    if (days === null) return { ok: false, error: "Enter a start date and an end date." };
    if (days <= 0) return { ok: false, error: "Enter an end date after the start date." };
    if (days > RULES.maxDays) return { ok: false, error: "Those dates are more than 10 years apart. Check the start and end." };

    var scotland = !!input.scotland;
    var weekly = toWeeklyPence(pensionPence, input.pensionPeriod);
    var rise = upliftPence(weekly);
    var flatRise = RULES.averageWeeklyPence;
    var backPay = divRound(rise * days, 7);
    var flatBackPay = divRound(flatRise * days, 7);
    var annualPension = toAnnualPence(pensionPence, input.pensionPeriod);
    var otherAnnual = toAnnualPence(otherPence, input.otherPeriod);
    var base = annualPension + otherAnnual;
    var pack = lumpSlices(base, backPay, scotland);
    if (!pack) return { ok: false, error: "I could not load the Income Tax bands." };
    var taxOnBackPay = pack.after.taxPence - pack.before.taxPence;
    var sliceSentence = pack.paChanged ? "" : describeSlices(pack.slices);
    var where = scotland
      ? "I use the 2026/27 Scottish Income Tax bands."
      : "I use the 2026/27 Income Tax bands for England, Wales and Northern Ireland.";

    var weeklySentence = "Your weekly MPS pension is " + formatPounds(weekly) + ". I multiply by 18 divided by 119.625, which is the same as 48 divided by 319, and round to the nearest penny, which adds " + formatPounds(rise) + ". The estimated new weekly pension is " + formatPounds(weekly + rise) + ".";
    var flatSentence = "The published average is £18.00 more a week, so that line is " + formatPounds(weekly + flatRise) + " a week. Over the same dates, £18.00 a week of back pay is " + formatPounds(flatBackPay) + ". That line is the average member in the announcement.";
    var backPaySentence = "I count " + days + " days from " + formatDate(input.start) + " up to " + formatDate(input.end) + ", which is " + weekLabel(days) + ". The end date is the day the higher weekly pension starts in this estimate, so I leave that day out of the lump. The back pay is " + formatPounds(rise) + " times " + days + " divided by 7, which is " + formatPounds(backPay) + ".";
    var taxSentence = "Income tax on the back pay is " + formatPounds(taxOnBackPay) + ". I add a year of your current MPS pension (" + formatPounds(annualPension) + ") to your other taxable income (" + formatPounds(otherAnnual) + "). That comes to " + formatPounds(base) + " before the back pay. I add the back pay and take the extra income tax. " + (sliceSentence ? sliceSentence + " " : "") + "The real tax depends on how the scheme pays it and on your tax code. " + where;

    return {
      ok: true,
      scotland: scotland,
      weeklyPence: weekly,
      upliftPence: rise,
      newWeeklyPence: weekly + rise,
      flatUpliftPence: flatRise,
      flatNewWeeklyPence: weekly + flatRise,
      days: days,
      weekLabel: weekLabel(days),
      backPayPence: backPay,
      flatBackPayPence: flatBackPay,
      annualPensionPence: annualPension,
      otherAnnualPence: otherAnnual,
      baseIncomePence: base,
      incomeWithLumpPence: base + backPay,
      taxBeforePence: pack.before.taxPence,
      taxAfterPence: pack.after.taxPence,
      taxOnBackPayPence: taxOnBackPay,
      personalAllowancePence: pack.before.personalAllowancePence,
      slices: pack.slices,
      paChanged: pack.paChanged,
      sliceSentence: sliceSentence,
      flags: buildFlags(pack),
      derivation: DERIVATION,
      weeklySentence: weeklySentence,
      flatSentence: flatSentence,
      backPaySentence: backPaySentence,
      taxSentence: taxSentence,
      startLabel: formatDate(input.start),
      endLabel: formatDate(input.end)
    };
  }

  var api = {
    RULES: RULES,
    DERIVATION: DERIVATION,
    daysBetween: daysBetween,
    formatDate: formatDate,
    formatPounds: formatPounds,
    weekLabel: weekLabel,
    moneyToPence: moneyToPence,
    taxOnIncome: taxOnIncome,
    calculate: calculate
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Mps = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
