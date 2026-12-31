/* Self Assessment 2025/26 whole bill and payments on account estimator.
   Pure logic, no DOM. Browser: window.SaBill. Node: require.
   Rates checked 31 December 2026 on GOV.UK. Sources are listed in SOURCES.
   This is the whole bill: Income Tax, Class 4, Class 2 treatment, student loan,
   then the 31 January balancing payment and payments on account. */
(function (root) {
  "use strict";

  var CHECKED = "2026-12-31";
  var YEAR = {
    id: "2025-26",
    label: "2025/26",
    pa: 12570,
    taperStart: 100000,
    basicBand: 37700,
    higherLimit: 125140,
    startingRateLimit: 5000,
    psaBasic: 1000,
    psaHigher: 500,
    psaAdditional: 0,
    dividendAllowance: 500,
    savingsRates: [0.20, 0.40, 0.45],
    dividendRates: [0.0875, 0.3375, 0.3935],
    class4: { lpl: 12570, upl: 50270, main: 0.06, upper: 0.02 },
    class2: { spt: 6845, weekly: 3.50, weeks: 52 },
    studentLoan: {
      plan1: 26065, plan2: 28470, plan4: 32745, plan5: null, pg: 21000,
      rate: 0.09, pgRate: 0.06, unearnedLimit: 2000
    },
    ruk: [
      { name: "Basic rate", rate: 0.20, to: 37700 },
      { name: "Higher rate", rate: 0.40, to: 125140 },
      { name: "Additional rate", rate: 0.45, to: null }
    ],
    scotland: [
      { name: "Starter rate", rate: 0.19, to: 2827 },
      { name: "Basic rate", rate: 0.20, to: 14921 },
      { name: "Intermediate rate", rate: 0.21, to: 31092 },
      { name: "Higher rate", rate: 0.42, to: 62430 },
      { name: "Advanced rate", rate: 0.45, to: 125140 },
      { name: "Top rate", rate: 0.48, to: null }
    ]
  };

  var POA_THRESHOLD = 1000;
  var AT_SOURCE_LIMIT = 0.8;
  var BASIC_RELIEF = 0.20;

  var SOURCES = {
    incomeTax: "https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past",
    scotland: "https://www.gov.uk/scottish-income-tax/2025-to-2026-tax-year",
    employer: "https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2025-to-2026",
    ni: "https://www.gov.uk/government/publications/rates-and-allowances-national-insurance-contributions/rates-and-allowances-national-insurance-contributions",
    class2: "https://www.gov.uk/hmrc-internal-manuals/national-insurance-manual/nim71150",
    savings: "https://www.gov.uk/apply-tax-free-interest-on-savings/how-much-is-tax-free",
    dividends: "https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past",
    scottishSavings: "https://www.gov.uk/hmrc-internal-manuals/paye-manual/paye130060",
    giftAid: "https://www.gov.uk/donating-to-charity/gift-aid",
    pension: "https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief",
    studentLoan: "https://www.gov.uk/guidance/tell-hmrc-about-a-student-loan-in-your-tax-return",
    studentLoanUnearned: "https://www.gov.uk/hmrc-internal-manuals/collection-of-student-loans-manual/cslm16035",
    poa: "https://www.gov.uk/understand-self-assessment-bill/payments-on-account",
    deadlines: "https://www.gov.uk/self-assessment-tax-returns/deadlines",
    penalties: "https://www.gov.uk/self-assessment-tax-returns/penalties",
    interest: "https://www.gov.uk/government/publications/rates-and-allowances-hmrc-interest-rates-for-late-and-early-payments/rates-and-allowances-hmrc-interest-rates"
  };

  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function half(n) { return Math.floor(n * 50) / 100; }
  function num(v) {
    if (v === "" || v === undefined || v === null) return null;
    var n = Number(String(v).replace(/[£,\s]/g, ""));
    return isFinite(n) && n >= 0 ? n : NaN;
  }
  function moneyOrZero(v, label) {
    var n = num(v);
    if (n === null) return 0;
    if (isNaN(n)) return { error: "Enter " + label + " as a number of £0 or more." };
    if (n > 100000000) return { error: "Enter " + label + " up to £100,000,000." };
    return n;
  }

  function personalAllowance(ani) {
    var over = Math.max(0, ani - YEAR.taperStart);
    return Math.max(0, YEAR.pa - Math.floor(over / 2));
  }

  function extendBands(bands, extra) {
    return bands.map(function (b) {
      return { name: b.name, rate: b.rate, to: b.to === null ? null : b.to + extra };
    });
  }

  function bandTax(from, amount, bands) {
    var tax = 0, pos = from, left = amount, lo = 0, parts = [];
    for (var i = 0; i < bands.length && left > 0; i++) {
      var hi = bands[i].to === null ? Infinity : bands[i].to;
      var room = Math.max(0, hi - Math.max(pos, lo));
      var take = Math.min(room, left);
      if (take > 0) {
        var sliceTax = take * bands[i].rate;
        tax += sliceTax;
        parts.push({ name: bands[i].name, rate: bands[i].rate, amount: r2(take), tax: r2(sliceTax) });
        pos += take;
        left -= take;
      }
      lo = hi;
    }
    return { tax: tax, parts: parts, end: pos };
  }

  function ukBandOf(taxable, extra) {
    if (taxable > YEAR.higherLimit + extra) return "additional";
    if (taxable > YEAR.basicBand + extra) return "higher";
    return "basic";
  }

  function psaFor(band) {
    if (band === "additional") return YEAR.psaAdditional;
    if (band === "higher") return YEAR.psaHigher;
    return YEAR.psaBasic;
  }

  function class4(profit) {
    var c = YEAR.class4;
    var main = Math.max(0, Math.min(profit, c.upl) - c.lpl);
    var upper = Math.max(0, profit - c.upl);
    return {
      mainSlice: r2(main),
      upperSlice: r2(upper),
      main: r2(main * c.main),
      upper: r2(upper * c.upper),
      total: r2(main * c.main + upper * c.upper)
    };
  }

  function studentLoan(income, plan, postgrad) {
    var s = YEAR.studentLoan;
    var out = { plan: 0, pg: 0, threshold: null, pgThreshold: null, planAvailable: true, income: income };
    if (plan && plan !== "none") {
      var t = s[plan];
      if (t == null) out.planAvailable = false;
      else {
        out.threshold = t;
        out.plan = Math.max(0, Math.floor((income - t) * s.rate));
      }
    }
    if (postgrad) {
      out.pgThreshold = s.pg;
      out.pg = Math.max(0, Math.floor((income - s.pg) * s.pgRate));
    }
    out.total = out.plan + out.pg;
    return out;
  }

  function incomeTaxOn(nonSavings, savings, dividends, scottish, extraBand) {
    var nsBands = extendBands(scottish ? YEAR.scotland : YEAR.ruk, extraBand);
    var ukBands = extendBands(YEAR.ruk, extraBand);
    var savBands = [
      { name: "Savings basic rate", rate: YEAR.savingsRates[0], to: YEAR.basicBand + extraBand },
      { name: "Savings higher rate", rate: YEAR.savingsRates[1], to: YEAR.higherLimit + extraBand },
      { name: "Savings additional rate", rate: YEAR.savingsRates[2], to: null }
    ];
    var divBands = [
      { name: "Dividend basic rate", rate: YEAR.dividendRates[0], to: YEAR.basicBand + extraBand },
      { name: "Dividend higher rate", rate: YEAR.dividendRates[1], to: YEAR.higherLimit + extraBand },
      { name: "Dividend additional rate", rate: YEAR.dividendRates[2], to: null }
    ];

    var ns = bandTax(0, nonSavings, nsBands);
    var start = Math.min(savings, Math.max(0, YEAR.startingRateLimit - nonSavings));
    var afterStart = savings - start;
    var totalTaxable = nonSavings + savings + dividends;
    var band = ukBandOf(totalTaxable, extraBand);
    var psa = psaFor(band);
    var psaUsed = Math.min(afterStart, psa);
    var savCharged = afterStart - psaUsed;
    var savPos = nonSavings + start + psaUsed;
    var sav = bandTax(savPos, savCharged, savBands);

    var divAllow = Math.min(dividends, YEAR.dividendAllowance);
    var divCharged = dividends - divAllow;
    var divPos = nonSavings + savings + divAllow;
    var div = bandTax(divPos, divCharged, divBands);

    return {
      nonSavingsTax: r2(ns.tax),
      nonSavingsParts: ns.parts,
      startingRateUsed: r2(start),
      psa: psa,
      psaUsed: r2(psaUsed),
      savingsCharged: r2(savCharged),
      savingsTax: r2(sav.tax),
      savingsParts: sav.parts,
      dividendAllowanceUsed: r2(divAllow),
      dividendsCharged: r2(divCharged),
      dividendTax: r2(div.tax),
      dividendParts: div.parts,
      ukBand: band,
      total: r2(ns.tax + sav.tax + div.tax),
      ukBands: ukBands
    };
  }

  function calculate(input) {
    input = input || {};
    var employment = moneyOrZero(input.employment, "employment income");
    if (employment && employment.error) return employment;
    var paye = moneyOrZero(input.paye, "PAYE tax paid");
    if (paye && paye.error) return paye;
    var se = moneyOrZero(input.selfEmployed, "self employed profit");
    if (se && se.error) return se;
    var property = moneyOrZero(input.property, "property profit");
    if (property && property.error) return property;
    var savings = moneyOrZero(input.savings, "savings interest");
    if (savings && savings.error) return savings;
    var dividends = moneyOrZero(input.dividends, "dividends");
    if (dividends && dividends.error) return dividends;
    var pensionPaid = moneyOrZero(input.pensionPaid, "pension contributions");
    if (pensionPaid && pensionPaid.error) return pensionPaid;
    var giftAid = moneyOrZero(input.giftAid, "Gift Aid donations");
    if (giftAid && giftAid.error) return giftAid;
    var poaPaid = moneyOrZero(input.poaPaid, "payments on account already made");
    if (poaPaid && poaPaid.error) return poaPaid;
    var loanPaid = moneyOrZero(input.loanPaid, "student loan already taken from pay");
    if (loanPaid && loanPaid.error) return loanPaid;

    var anyIncome = employment + se + property + savings + dividends;
    if (anyIncome === 0 && paye === 0 && poaPaid === 0) {
      return { error: "Enter at least one income figure to estimate the bill." };
    }

    var scottish = input.scottish === true || input.scottish === "yes" || input.scottish === "true";
    var plan = input.plan || "none";
    var postgrad = input.postgrad === true || input.postgrad === "yes" || input.postgrad === "true";
    var voluntaryClass2 = input.voluntaryClass2 === true || input.voluntaryClass2 === "yes";
    var incomeDropped = input.incomeDropped === true || input.incomeDropped === "yes";

    var pensionGross = r2(pensionPaid / (1 - BASIC_RELIEF));
    var giftAidGross = r2(giftAid / (1 - BASIC_RELIEF));
    var extraBand = r2(pensionGross + giftAidGross);

    var nonSavingsGross = r2(employment + se + property);
    var totalIncome = r2(nonSavingsGross + savings + dividends);
    var ani = r2(Math.max(0, totalIncome - extraBand));
    var pa = personalAllowance(ani);

    var paLeft = pa;
    var nsTaxable = Math.max(0, nonSavingsGross - paLeft);
    paLeft = Math.max(0, paLeft - nonSavingsGross);
    var savTaxable = Math.max(0, savings - paLeft);
    paLeft = Math.max(0, paLeft - savings);
    var divTaxable = Math.max(0, dividends - paLeft);

    var it = incomeTaxOn(nsTaxable, savTaxable, divTaxable, scottish, extraBand);
    var c4 = class4(se);
    var c2below = se > 0 && se < YEAR.class2.spt;
    var c2treated = se >= YEAR.class2.spt;
    var c2due = c2below && voluntaryClass2 ? r2(YEAR.class2.weekly * YEAR.class2.weeks) : 0;

    var unearned = r2(savings + dividends);
    var earnedForLoan = r2(employment + se + property);
    var loanIncome = r2(earnedForLoan + (unearned > YEAR.studentLoan.unearnedLimit ? unearned : 0));
    var sl = studentLoan(loanIncome, plan, postgrad);
    var loanDue = Math.max(0, sl.total - loanPaid);

    var incomeTax = it.total;
    var taxAndNic = r2(incomeTax + c4.total + c2due);
    var atSource = r2(paye);
    var saTaxNic = r2(taxAndNic - atSource);
    var saBill = r2(saTaxNic + loanDue);
    var balancing = r2(saBill - poaPaid);
    var overpaid = r2(Math.max(0, -balancing));
    var balancingDue = r2(Math.max(0, balancing));

    var poaBase = r2(Math.max(0, saTaxNic));
    var totalTax = taxAndNic;
    var under = poaBase < POA_THRESHOLD;
    var mostlySource = totalTax > 0 && atSource > AT_SOURCE_LIMIT * totalTax;
    var poaNeeded = !under && !mostlySource && poaBase > 0;
    var poaEach = poaNeeded ? half(poaBase) : 0;
    var janTotal = r2(Math.max(0, balancingDue + poaEach - overpaid));
    var julTotal = poaEach;

    var class2Note;
    if (se <= 0) class2Note = "No self employed profit, so Class 2 does not arise.";
    else if (c2treated) class2Note = "Profits are at least £6,845, so Class 2 is treated as paid. Nothing is added to the bill.";
    else if (c2due > 0) class2Note = "Profits are under £6,845. I have added voluntary Class 2 of £3.50 a week for 52 weeks.";
    else class2Note = "Profits are under £6,845. Class 2 is not due. You can choose to pay it voluntarily.";

    var poaReason;
    if (poaNeeded) poaReason = "Payments on account are due. Each one is half of this year's Self Assessment Income Tax and Class 4 bill.";
    else if (under) poaReason = "No payments on account: the Self Assessment Income Tax and Class 4 bill is under £1,000.";
    else if (mostlySource) poaReason = "No payments on account: more than 80% of the tax was collected outside Self Assessment.";
    else poaReason = "No payments on account are due on these figures.";

    return {
      error: false,
      year: YEAR.id,
      label: YEAR.label,
      checked: CHECKED,
      scottish: scottish,
      employment: employment,
      paye: paye,
      selfEmployed: se,
      property: property,
      savings: savings,
      dividends: dividends,
      pensionPaid: pensionPaid,
      giftAid: giftAid,
      pensionGross: pensionGross,
      giftAidGross: giftAidGross,
      extraBand: extraBand,
      poaPaid: poaPaid,
      loanPaid: loanPaid,
      nonSavingsGross: nonSavingsGross,
      totalIncome: totalIncome,
      adjustedNetIncome: ani,
      personalAllowance: pa,
      nonSavingsTaxable: r2(nsTaxable),
      savingsTaxable: r2(savTaxable),
      dividendsTaxable: r2(divTaxable),
      incomeTax: it,
      class4: c4,
      class2: {
        due: c2due,
        belowSpt: c2below,
        treatedAsPaid: c2treated,
        spt: YEAR.class2.spt,
        weekly: YEAR.class2.weekly,
        note: class2Note
      },
      studentLoan: sl,
      loanDue: r2(loanDue),
      taxAndNic: taxAndNic,
      atSource: atSource,
      sourceShare: totalTax > 0 ? r2(atSource / totalTax * 100) : 0,
      saTaxNic: saTaxNic,
      saBill: saBill,
      balancing: balancingDue,
      overpaid: overpaid,
      refund: saBill < 0 ? r2(-saBill) : 0,
      under: under,
      mostlySource: mostlySource,
      poaNeeded: poaNeeded,
      poaEach: poaEach,
      poaReason: poaReason,
      janTotal: janTotal,
      julTotal: julTotal,
      yearTotal: r2(janTotal + julTotal),
      incomeDropped: incomeDropped,
      showSa303: poaNeeded,
      liability: r2(incomeTax + c4.total + c2due + sl.total)
    };
  }

  var api = {
    YEAR: YEAR,
    CHECKED: CHECKED,
    SOURCES: SOURCES,
    POA_THRESHOLD: POA_THRESHOLD,
    AT_SOURCE_LIMIT: AT_SOURCE_LIMIT,
    personalAllowance: personalAllowance,
    class4: class4,
    calculate: calculate
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SaBill = api;
})(this);
