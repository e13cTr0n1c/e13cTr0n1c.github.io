/* Scottish landlord tax estimate. Pure logic, no DOM.
   Browser: window.ScottishLandlordTax. Node: require.
   Every rate lives in RATES with the page I checked and the date.
   2027/28 property rates are a Scottish Budget proposal. They are not law
   until the Scottish rate resolution passes.
   Checked 4 December 2026. */
(function (root) {
  "use strict";

  var RATES = {
    checked: "2026-12-04",
    personalAllowance: 12570,
    taperStart: 100000,
    // £1 of allowance is withdrawn for every £2 of income over the taper start.
    // The allowance is gone at £125,140. Confirmed on the factsheet.
    financeCreditRate: 0.20,
    financeCreditScotlandChanged: false,
    proposed: true,
    starts: "2027-04-06",
    ends: "2028-04-05",
    sources: {
      factsheet: "https://www.gov.scot/publications/scottish-income-tax-2027-to-2028-technical-factsheet/",
      news: "https://www.gov.scot/news/income-tax-plans-for-2027-28/",
      scotland2627: "https://www.gov.uk/scottish-income-tax",
      employers2627: "https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027",
      finance: "https://www.gov.uk/guidance/changes-to-tax-relief-for-residential-landlords-how-its-worked-out-including-case-studies",
      ukPropertyNote2025: "https://www.gov.uk/government/publications/changes-to-tax-rates-for-property-savings-dividend-income/changes-to-tax-rates-for-property-savings-dividend-income",
      ukPropertyTiin2026: "https://www.gov.uk/government/publications/income-tax-changes-to-tax-rates-for-property-and-savings-income/income-tax-changes-to-tax-rates-for-property-and-savings-income"
    },
    // taxableTo is the top of the band of income above the Personal Allowance in use.
    // For starter, basic, intermediate and higher that is grossTo minus £12,570.
    // Advanced runs to £125,140 of that income, which is also where the allowance reaches zero.
    // 2026/27 property rates are the earnings rates. There was no separate property rate.
    years: {
      "2026-27": {
        id: "2026-27",
        label: "2026/27",
        proposed: false,
        bands: [
          { name: "Starter", grossFrom: 12571, grossTo: 16537, taxableTo: 3967, earnings: 0.19, property: 0.19 },
          { name: "Basic", grossFrom: 16538, grossTo: 29526, taxableTo: 16956, earnings: 0.20, property: 0.20 },
          { name: "Intermediate", grossFrom: 29527, grossTo: 43662, taxableTo: 31092, earnings: 0.21, property: 0.21 },
          { name: "Higher", grossFrom: 43663, grossTo: 75000, taxableTo: 62430, earnings: 0.42, property: 0.42 },
          { name: "Advanced", grossFrom: 75001, grossTo: 125140, taxableTo: 125140, earnings: 0.45, property: 0.45 },
          { name: "Top", grossFrom: 125141, grossTo: null, taxableTo: null, earnings: 0.48, property: 0.48 }
        ]
      },
      "2027-28": {
        id: "2027-28",
        label: "2027/28",
        proposed: true,
        bands: [
          { name: "Starter", grossFrom: 12571, grossTo: 16676, taxableTo: 4106, earnings: 0.19, property: 0.25 },
          { name: "Basic", grossFrom: 16677, grossTo: 30117, taxableTo: 17547, earnings: 0.20, property: 0.26 },
          { name: "Intermediate", grossFrom: 30118, grossTo: 43662, taxableTo: 31092, earnings: 0.21, property: 0.27 },
          { name: "Higher", grossFrom: 43663, grossTo: 75000, taxableTo: 62430, earnings: 0.42, property: 0.48 },
          { name: "Advanced", grossFrom: 75001, grossTo: 125140, taxableTo: 125140, earnings: 0.45, property: 0.51 },
          { name: "Top", grossFrom: 125141, grossTo: null, taxableTo: null, earnings: 0.48, property: 0.54 }
        ]
      }
    }
  };

  function money(n) { return Math.round(n * 100) / 100; }

  function personalAllowance(total) {
    var over = Math.max(0, total - RATES.taperStart);
    return Math.max(0, RATES.personalAllowance - Math.floor(over / 2));
  }

  // Walk taxable income from `from` for `amount` pounds. rateKey is "earnings" or "property".
  function sliceTax(bands, from, amount, rateKey) {
    var tax = 0, pos = from, left = amount, parts = [];
    for (var i = 0; i < bands.length && left > 0; i++) {
      var b = bands[i];
      var hi = b.taxableTo === null ? Infinity : b.taxableTo;
      var take = Math.min(Math.max(0, hi - pos), left);
      if (take > 0) {
        var partTax = money(take * b[rateKey]);
        tax = money(tax + partTax);
        parts.push({ name: b.name, rate: b[rateKey], amount: money(take), tax: partTax });
        pos += take;
        left = money(left - take);
      } else if (hi > pos) {
        pos = hi;
      }
    }
    return { tax: money(tax), parts: parts };
  }

  function incomeTax(yearId, otherIncome, profit) {
    var year = RATES.years[yearId];
    var total = otherIncome + profit;
    var pa = personalAllowance(total);
    var otherTaxable = Math.max(0, otherIncome - pa);
    var paLeft = Math.max(0, pa - otherIncome);
    var propertyTaxable = Math.max(0, profit - paLeft);
    var earned = sliceTax(year.bands, 0, otherTaxable, "earnings");
    var property = sliceTax(year.bands, otherTaxable, propertyTaxable, "property");
    return {
      personalAllowance: pa,
      otherTaxable: money(otherTaxable),
      propertyTaxable: money(propertyTaxable),
      earningsTax: earned.tax,
      propertyTax: property.tax,
      propertyParts: property.parts,
      gross: money(earned.tax + property.tax)
    };
  }

  // UK finance cost tax credit: 20% of the lowest of finance costs, property profit,
  // and income above the Personal Allowance. It cannot create a refund.
  // gov.scot has not set a different rate for 2027/28, so both years use 20%.
  function financeCredit(grossTax, otherIncome, profit, finance, pa) {
    var above = Math.max(0, otherIncome + profit - pa);
    var relievable = Math.min(finance, profit, above);
    var raw = money(relievable * RATES.financeCreditRate);
    var credit = money(Math.min(grossTax, raw));
    return { relievable: money(relievable), raw: raw, credit: credit, capped: raw - credit > 0.001 };
  }

  function yearResult(yearId, otherIncome, profit, finance) {
    var gross = incomeTax(yearId, otherIncome, profit);
    var base = incomeTax(yearId, otherIncome, 0);
    var credit = financeCredit(gross.gross, otherIncome, profit, finance, gross.personalAllowance);
    var total = money(gross.gross - credit.credit);
    var baseTotal = base.gross;
    return {
      id: yearId,
      label: RATES.years[yearId].label,
      proposed: RATES.years[yearId].proposed,
      personalAllowance: gross.personalAllowance,
      propertyTaxable: gross.propertyTaxable,
      earningsTax: gross.earningsTax,
      propertyTax: gross.propertyTax,
      propertyParts: gross.propertyParts,
      gross: gross.gross,
      financeRelievable: credit.relievable,
      financeCredit: credit.credit,
      financeCapped: credit.capped,
      total: total,
      taxOnOtherIncome: baseTotal,
      taxOnRentalProfit: money(total - baseTotal)
    };
  }

  function num(v) {
    if (v === "" || v === undefined || v === null) return 0;
    var n = Number(String(v).replace(/[£,\s]/g, ""));
    if (!isFinite(n) || n < 0 || n > 100000000) return NaN;
    return n;
  }

  function calculate(input) {
    input = input || {};
    var salary = num(input.salary);
    var profit = num(input.profit);
    var finance = num(input.finance);
    if (isNaN(salary)) return { error: "Enter your salary or pension as a number, or leave it blank." };
    if (isNaN(profit)) return { error: "Enter your rental profit as a number." };
    if (isNaN(finance)) return { error: "Enter your mortgage interest as a number, or leave it blank." };
    var now = yearResult("2026-27", salary, profit, finance);
    var next = yearResult("2027-28", salary, profit, finance);
    var extraYear = money(next.taxOnRentalProfit - now.taxOnRentalProfit);
    return {
      error: false,
      salary: salary,
      profit: profit,
      finance: finance,
      years: { "2026-27": now, "2027-28": next },
      extraYear: extraYear,
      extraMonth: money(extraYear / 12)
    };
  }

  function bandSentence(parts, yearLabel) {
    if (!parts || !parts.length) {
      return "In " + yearLabel + " none of your rental profit is taxable. The Personal Allowance covers it.";
    }
    var bits = parts.map(function (p) {
      return pounds(p.amount) + " in the " + p.name.toLowerCase() + " band at " + Math.round(p.rate * 100) + "%";
    });
    var list = bits.length === 1 ? bits[0] : bits.slice(0, -1).join(", ") + " and " + bits[bits.length - 1];
    return "In " + yearLabel + " your rental profit is taxed as " + list + ".";
  }

  function pounds(n) {
    var sign = n < -0.004 ? "minus " : "";
    var v = Math.abs(Math.round(Number(n) * 100) / 100);
    var parts = v.toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + "£" + parts.join(".");
  }

  var api = {
    RATES: RATES,
    personalAllowance: personalAllowance,
    incomeTax: incomeTax,
    financeCredit: financeCredit,
    calculate: calculate,
    bandSentence: bandSentence,
    pounds: pounds
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ScottishLandlordTax = api;
})(typeof window !== "undefined" ? window : this);
