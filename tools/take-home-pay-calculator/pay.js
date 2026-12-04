/* Take-home pay calculator. Pure logic, no DOM. Browser: window.Pay. Node: require.
   ALL rates and thresholds live in CONFIGS. Do not edit the 2026/27 object once it is verified.
   2027/28 is a second object. Scotland's bands are the 3 December 2026 proposal.
   Rest of UK Income Tax and employee National Insurance are the confirmed Budget 2026 figures.
   The page keeps 2026/27 selected until 6 April 2027. */
(function (root) {
  "use strict";
  var CONFIGS = [
    {
      id: "2026-27",
      label: "2026/27 rates",
      period: "6 April 2026 to 5 April 2027",
      checked: "2026-10-20",
      sources: {
        incomeTax: "https://www.gov.uk/income-tax-rates",
        payroll: "https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027",
        scotland: "https://www.gov.uk/scottish-income-tax",
        pensionRelief: "https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief"
      },
      personalAllowance: 12570,
      taperStart: 100000,          // allowance falls by £1 for every £2 of adjusted net income above this
      // bands on taxable income (pay above the Personal Allowance in use); "to" is the top of each band, null for no top
      incomeTax: {
        ruk: [ { name: "Basic rate", rate: 0.20, to: 37700 }, { name: "Higher rate", rate: 0.40, to: 125140 }, { name: "Additional rate", rate: 0.45, to: null } ],
        scotland: [ { name: "Starter rate", rate: 0.19, to: 3967 }, { name: "Basic rate", rate: 0.20, to: 16956 }, { name: "Intermediate rate", rate: 0.21, to: 31092 },
          { name: "Higher rate", rate: 0.42, to: 62430 }, { name: "Advanced rate", rate: 0.45, to: 125140 }, { name: "Top rate", rate: 0.48, to: null } ]
      },
      ni: { primaryThreshold: 12570, upperEarningsLimit: 50270, mainRate: 0.08, upperRate: 0.02 },
      studentLoan: {
        plan1: { threshold: 26900, rate: 0.09 }, plan2: { threshold: 29385, rate: 0.09 },
        plan4: { threshold: 33795, rate: 0.09 }, plan5: { threshold: 25000, rate: 0.09 },
        postgrad: { threshold: 21000, rate: 0.06 }
      },
      reliefAtSourceRate: 0.20
    },
    {
      id: "2027-28",
      label: "2027/28 (proposed)",
      period: "6 April 2027 to 5 April 2028",
      proposed: true,
      checked: "2026-12-04",
      sources: {
        incomeTax: "https://www.gov.uk/government/publications/budget-2026-overview-of-tax-legislation-and-rates-ootlar/annex-a-rates-and-allowances",
        nationalInsurance: "https://www.gov.uk/government/publications/budget-2026-overview-of-tax-legislation-and-rates-ootlar/annex-a-rates-and-allowances",
        scotland: "https://www.gov.scot/publications/scottish-income-tax-2027-to-2028-technical-factsheet/",
        scotlandNews: "https://www.gov.scot/news/income-tax-plans-for-2027-28/",
        pensionRelief: "https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief",
        studentLoans: "Carried from 2026/27. Budget 2026 Annex A does not publish 2027/28 student loan thresholds."
      },
      personalAllowance: 12570,
      taperStart: 100000,
      incomeTax: {
        ruk: [ { name: "Basic rate", rate: 0.20, to: 37700 }, { name: "Higher rate", rate: 0.40, to: 125140 }, { name: "Additional rate", rate: 0.45, to: null } ],
        scotland: [ { name: "Starter rate", rate: 0.19, to: 4106 }, { name: "Basic rate", rate: 0.20, to: 17547 }, { name: "Intermediate rate", rate: 0.21, to: 31092 },
          { name: "Higher rate", rate: 0.42, to: 62430 }, { name: "Advanced rate", rate: 0.45, to: 125140 }, { name: "Top rate", rate: 0.48, to: null } ]
      },
      ni: { primaryThreshold: 12570, upperEarningsLimit: 50270, mainRate: 0.08, upperRate: 0.02 },
      studentLoan: {
        plan1: { threshold: 26900, rate: 0.09 }, plan2: { threshold: 29385, rate: 0.09 },
        plan4: { threshold: 33795, rate: 0.09 }, plan5: { threshold: 25000, rate: 0.09 },
        postgrad: { threshold: 21000, rate: 0.06 }
      },
      reliefAtSourceRate: 0.20
    }
  ];
  var PLANS = ["none", "plan1", "plan2", "plan4", "plan5"];

  function bandTax(taxable, bands) {
    var tax = 0, lo = 0, parts = [];
    bands.forEach(function (b) {
      var hi = b.to === null ? Infinity : b.to, amt = Math.max(0, Math.min(taxable, hi) - lo);
      tax += amt * b.rate; parts.push({ name: b.name, rate: b.rate, amount: amt, tax: amt * b.rate }); lo = hi;
    });
    return { tax: tax, parts: parts };
  }
  function allowance(cfg, ani) {
    var over = Math.max(0, ani - cfg.taperStart);
    return Math.max(0, cfg.personalAllowance - Math.floor(over / 2));
  }
  // pay: pay after any salary sacrifice. less: an amount taken off for adjusted net income and taxable income (used to price a relief at source claim)
  function incomeTax(cfg, region, pay, less) {
    less = less || 0;
    var pa = allowance(cfg, pay - less), taxable = Math.max(0, pay - less - pa);
    var r = bandTax(taxable, cfg.incomeTax[region]);
    return { tax: r.tax, parts: r.parts, personalAllowance: pa, taxable: taxable };
  }
  function ni(cfg, gross) {
    var n = cfg.ni;
    return Math.max(0, Math.min(gross, n.upperEarningsLimit) - n.primaryThreshold) * n.mainRate + Math.max(0, gross - n.upperEarningsLimit) * n.upperRate;
  }
  function loan(p, gross) { return Math.max(0, gross - p.threshold) * p.rate; }

  function num(v) { if (v === "" || v === null || v === undefined) return null; var n = Number(String(v).replace(/[£,\s]/g, "")); return isFinite(n) ? n : NaN; }

  // input: { salary, region: 'ruk'|'scotland', plan: 'none'|'plan1'.., postgrad: bool, pensionPct, pensionType: 'sacrifice'|'ras' }
  function calculate(input, cfg) {
    cfg = cfg || CONFIGS[0];
    var errors = {};
    var salary = num(input.salary), pct = num(input.pensionPct);
    if (salary === null) errors.salary = "Enter your yearly pay before tax.";
    else if (isNaN(salary) || salary < 0 || salary > 10000000) errors.salary = "Enter an amount between £0 and £10,000,000.";
    if (pct === null) pct = 0;
    if (isNaN(pct) || pct < 0 || pct > 100) errors.pensionPct = "Enter a percentage between 0 and 100.";
    var region = input.region === "scotland" ? "scotland" : "ruk";
    var plan = PLANS.indexOf(input.plan) >= 0 ? input.plan : "none";
    var type = input.pensionType === "ras" ? "ras" : "sacrifice";
    if (Object.keys(errors).length) return { error: true, errors: errors };

    var pension = salary * pct / 100;           // the gross pension contribution
    var sacrifice = type === "sacrifice" ? pension : 0;
    var rasGross = type === "ras" ? pension : 0;
    var rasNet = rasGross * (1 - cfg.reliefAtSourceRate);
    var pay = salary - sacrifice;               // pay that tax, NI and student loans are worked on

    var it = incomeTax(cfg, region, pay, 0);    // PAYE does not know about relief at source
    var itClaim = rasGross > 0 ? incomeTax(cfg, region, pay, rasGross) : it;
    // relief above the 20% added at source, claimed through Self Assessment or by asking HMRC: widening the bands by the gross
    // contribution gives the same answer as tax on pay less the contribution, minus the 20% already added
    var extraRelief = rasGross > 0 ? Math.max(0, it.tax - itClaim.tax - (rasGross - rasNet)) : 0;
    var nic = ni(cfg, pay);
    var sl = plan === "none" ? 0 : loan(cfg.studentLoan[plan], pay);
    var pg = input.postgrad ? loan(cfg.studentLoan.postgrad, pay) : 0;
    var takeHome = pay - it.tax - nic - sl - pg - rasNet;
    function per(x) { return { year: x, month: x / 12, week: x / 52 }; }
    return {
      error: false, config: cfg.id, label: cfg.label, region: region,
      salary: salary, pension: pension, sacrifice: sacrifice, rasNet: rasNet, rasGross: rasGross, pay: pay,
      personalAllowance: it.personalAllowance, taxable: it.taxable, bands: it.parts,
      incomeTax: it.tax, ni: nic, studentLoan: sl, postgrad: pg, extraRelief: extraRelief,
      takeHome: takeHome, takeHomeAfterClaim: takeHome + extraRelief,
      perPeriod: per(takeHome)
    };
  }
  function calculateAll(input) { return CONFIGS.map(function (c) { return calculate(input, c); }); }
  function configById(id) {
    for (var i = 0; i < CONFIGS.length; i++) if (CONFIGS[i].id === id) return CONFIGS[i];
    return CONFIGS[0];
  }
  // 2026/27 stays selected before 6 April 2027. On that date the proposed year becomes the default.
  function defaultYearId(date) {
    var y, m, d;
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date)) {
      var p = date.slice(0, 10).split("-");
      y = +p[0]; m = +p[1]; d = +p[2];
    } else {
      var dt = date instanceof Date ? date : new Date();
      if (isNaN(dt.getTime())) dt = new Date();
      y = dt.getFullYear(); m = dt.getMonth() + 1; d = dt.getDate();
    }
    if (y > 2027 || (y === 2027 && (m > 4 || (m === 4 && d >= 6)))) return "2027-28";
    return "2026-27";
  }
  function pounds(n) {
    var sign = n < -0.004 ? "minus " : "";
    var v = Math.abs(Math.round(Number(n) * 100) / 100);
    var bits = v.toFixed(2).split(".");
    bits[0] = bits[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + "£" + bits.join(".");
  }
  // Same pay, pension and student loan, Scotland against the rest of the UK, using the 2027/28 config.
  function compareScotland(input) {
    var cfg = configById("2027-28");
    var base = {
      salary: input.salary, plan: input.plan, postgrad: input.postgrad,
      pensionPct: input.pensionPct, pensionType: input.pensionType
    };
    var scotland = calculate(Object.assign({ region: "scotland" }, base), cfg);
    var ruk = calculate(Object.assign({ region: "ruk" }, base), cfg);
    if (scotland.error) return scotland;
    return {
      error: false,
      scotland: scotland,
      ruk: ruk,
      incomeTaxGap: scotland.incomeTax - ruk.incomeTax,
      takeHomeGap: scotland.takeHome - ruk.takeHome
    };
  }
  function scotlandCompareSentence(cmp) {
    if (!cmp || cmp.error) return "";
    var gap = cmp.takeHomeGap;
    var direction = gap > 0.004 ? "higher" : gap < -0.004 ? "lower" : "the same";
    var gapBit = direction === "the same"
      ? "Take home is the same in Scotland and the rest of the UK."
      : "Take home is " + pounds(cmp.scotland.takeHome) + " in Scotland and " + pounds(cmp.ruk.takeHome) + " in the rest of the UK, so Scotland is " + pounds(Math.abs(gap)) + " " + direction + " over the year.";
    return "Scotland vs rest of UK 2027/28: Income Tax is " + pounds(cmp.scotland.incomeTax) + " in Scotland and " + pounds(cmp.ruk.incomeTax) + " in the rest of the UK. " + gapBit + " Rest of UK Income Tax and employee National Insurance for 2027/28 are the confirmed Budget 2026 figures, and they match 2026/27. Scottish bands for 2027/28 are proposed. Student loan thresholds in this line stay at the 2026/27 figures, because Budget 2026 Annex A does not publish new ones.";
  }
  var api = { CONFIGS: CONFIGS, PLANS: PLANS, calculate: calculate, calculateAll: calculateAll, incomeTax: incomeTax, ni: ni, allowance: allowance,
    configById: configById, defaultYearId: defaultYearId, compareScotland: compareScotland, scotlandCompareSentence: scotlandCompareSentence, pounds: pounds,
    ctaHref: function (url, ref) {
      url = String(url || "").trim();
      if (!/^https:\/\/[^\s]+$/i.test(url)) return "";
      var hash = "", i = url.indexOf("#");
      if (i >= 0) { hash = url.slice(i); url = url.slice(0, i); }
      if (/[?&]ref=/.test(url)) return url + hash;
      return url + (url.indexOf("?") >= 0 ? "&" : "?") + "ref=" + encodeURIComponent(ref) + hash;
    } };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Pay = api;
})(typeof window !== "undefined" ? window : this);
