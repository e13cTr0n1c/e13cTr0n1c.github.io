/* Childcare Service compensation checker. Pure logic, no DOM.
   Browser: window.Childcare. Node: require.
   Checked 30 November 2026.

   Compensation rules, the term start dates, the causes, Universal Credit,
   reasonable costs, and what you need before you claim:
   https://www.gov.uk/guidance/apply-to-claim-compensation-for-childcare-service-issues
   Published 30 November 2026.

   Top up rate and the quarterly cap:
   https://www.gov.uk/tax-free-childcare
   For every £8 you pay into the account, the government adds £2.
   That is 20% of the childcare bill. GOV.UK's example is a £250 bill:
   you pay £200 and the government adds £50.
   The total top up for each child is £500 every 3 months (up to £2,000 a year).
   It is £1,000 every 3 months if the child is disabled (up to £4,000 a year).

   Usual code deadlines, which are the day before the term starts:
   https://www.gov.uk/free-childcare-if-working/when-to-apply

   HMRC texts do not ask for personal or financial information:
   https://www.gov.uk/guidance/check-if-a-text-message-youve-received-from-hmrc-is-genuine
   Updated 5 October 2026.

   The sign in button on the compensation page goes to:
   https://www.tax.service.gov.uk/submissions/new-form/claim-compensation-from-the-childcare-service

   Universal Credit change of circumstances:
   https://www.gov.uk/universal-credit/changes-of-circumstances

   The estimate treats the amount entered as the full bill paid to the provider
   with no top up, and takes 20% of that bill. It does not divide the bill by 4.
   A quarter of the £250 example would be £62.50, which is not the £50 on GOV.UK.
*/
(function (root) {
  "use strict";

  var CONSTANTS = {
    checked: "2026-11-30",
    responseWorkingDays: 28,
    post: ["Childcare Services", "HM Revenue and Customs", "BX9 1GR"],
    sources: {
      compensation: {
        url: "https://www.gov.uk/guidance/apply-to-claim-compensation-for-childcare-service-issues",
        published: "2026-11-30"
      },
      taxFreeChildcare: {
        url: "https://www.gov.uk/tax-free-childcare",
        checked: "2026-11-30"
      },
      whenToApply: {
        url: "https://www.gov.uk/free-childcare-if-working/when-to-apply",
        checked: "2026-11-30"
      },
      genuineTexts: {
        url: "https://www.gov.uk/guidance/check-if-a-text-message-youve-received-from-hmrc-is-genuine",
        updated: "2026-10-05"
      },
      claimForm: "https://www.tax.service.gov.uk/submissions/new-form/claim-compensation-from-the-childcare-service",
      universalCredit: "https://www.gov.uk/universal-credit/changes-of-circumstances",
      helpline: "https://www.gov.uk/find-hmrc-contacts/childcare-service-helpline"
    },
    topUp: {
      governmentPercentOfBill: 20,
      parentPounds: 8,
      governmentPounds: 2,
      capPencePerChildPerQuarter: 50000,
      disabledCapPencePerChildPerQuarter: 100000,
      capPencePerChildPerYear: 200000,
      disabledCapPencePerChildPerYear: 400000
    },
    termStarts: ["1 September", "1 January", "1 April"],
    codeDeadlines: [
      { hoursFrom: "1 January", applyBy: "31 December" },
      { hoursFrom: "1 April", applyBy: "31 March" },
      { hoursFrom: "1 September", applyBy: "31 August" }
    ],
    quotes: {
      reasonableCosts: "We'll also consider refunding any reasonable costs directly caused by the service not working as it should, our mistakes, or any unreasonable delay, within our control, that we could have avoided.",
      universalCredit: "If you're due compensation and you get Universal Credit, you'll need to report a change of circumstances to the Department for Work and Pensions (DWP). Include the amount of compensation you're due to receive.",
      freeExtraEvidence: "If you are claiming free childcare for working parents' compensation, you'll also need any evidence that you applied before the term start date."
    }
  };

  var TFC_CAUSES = { application: 1, account: 1, other: 1, unsure: 1 };
  var FREE_CAUSES = { technical: 1, late: 1, appeal: 1, other: 1, unsure: 1 };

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

  function divRoundHalfUp(numerator, denominator) {
    var q = Math.floor(numerator / denominator);
    var rem = numerator % denominator;
    if (rem * 2 >= denominator) q += 1;
    return q;
  }

  function percent20(pence) {
    return divRoundHalfUp(pence * CONSTANTS.topUp.governmentPercentOfBill, 100);
  }

  function parseMoney(value) {
    if (value === null || value === undefined) return { empty: true };
    var s = String(value).trim().replace(/\s/g, "").replace(/^£/, "").replace(/,/g, "");
    if (s === "") return { empty: true };
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return { error: true };
    var bits = s.split(".");
    var pounds = Number(bits[0]);
    var frac = ((bits[1] || "") + "00").slice(0, 2);
    var pence = pounds * 100 + Number(frac);
    if (!isFinite(pence)) return { error: true };
    return { pence: pence };
  }

  function estimateTopUp(paidPence, disabled) {
    var cap = disabled
      ? CONSTANTS.topUp.disabledCapPencePerChildPerQuarter
      : CONSTANTS.topUp.capPencePerChildPerQuarter;
    var raw = percent20(paidPence);
    var capped = raw > cap;
    return {
      paidPence: paidPence,
      rawPence: raw,
      capPence: cap,
      topUpPence: capped ? cap : raw,
      capped: capped,
      disabled: !!disabled
    };
  }

  function estimateSentence(est) {
    var capWords = est.disabled
      ? "The maximum for a disabled child is £1,000 every 3 months."
      : "The maximum for a child is £500 every 3 months.";
    var line = "This is an estimate. 20% of " + formatPounds(est.paidPence) + " is " + formatPounds(est.rawPence) + ". ";
    if (est.capped) {
      line += "That is above the cap, so the estimate is " + formatPounds(est.topUpPence) + ". ";
    } else {
      line += "The estimate of the missed top up is " + formatPounds(est.topUpPence) + ". ";
    }
    line += capWords;
    line += " GOV.UK describes the top up as £2 for every £8 you pay into the account, which is 20% of the childcare bill. I used 20% of the amount you paid the provider. One child, one period of 3 months. I do not know what top up you already had in that period, and I do not apply the yearly maximum.";
    return line;
  }

  function isYn(value) {
    return value === "yes" || value === "no" || value === "unsure";
  }

  function headlineFor(outcome) {
    if (outcome === "likely") return "Likely";
    if (outcome === "unlikely") return "Unlikely";
    return "Need to check";
  }

  function finish(scheme, outcome, reasons, extra) {
    var result = {
      ok: true,
      scheme: scheme,
      outcome: outcome,
      headline: headlineFor(outcome),
      reasons: reasons
    };
    if (extra) {
      Object.keys(extra).forEach(function (key) { result[key] = extra[key]; });
    }
    return result;
  }

  function causeSentence(cause) {
    if (cause === "technical") return "Technical issues with the Childcare online service prevented you from applying or reconfirming.";
    if (cause === "late") return "You received your code late due to standard processing times.";
    if (cause === "appeal") return "You successfully appealed a decision.";
    return "";
  }

  function checkTfc(input) {
    var paid = input.paidWithoutTopUp;
    var cause = input.cause;
    if (!isYn(paid) || !TFC_CAUSES[cause]) {
      return { ok: false, error: "Answer each Tax Free Childcare question." };
    }
    var estimate = null;
    if (!parseMoney(input.amount).empty) {
      var money = parseMoney(input.amount);
      if (money.error) {
        return { ok: false, error: "Enter what you paid in pounds and pence, such as 250 or 250.00, or leave it blank." };
      }
      estimate = estimateTopUp(money.pence, !!input.disabled);
    }
    var reasons = [];
    var outcome;
    var technical = cause === "application" || cause === "account";
    if (paid === "no") {
      outcome = "unlikely";
      reasons.push("The top up refund is for people who paid for childcare without getting the government top up. You said that is not what happened.");
      if (technical) {
        reasons.push("You also said technical issues got in the way. The page still ties the top up refund to childcare you paid for without that top up.");
      }
      if (cause === "unsure" || cause === "other") {
        reasons.push("The cause does not change that. Without childcare you paid for and no top up, I cannot call the top up refund likely.");
      }
    } else if (paid === "unsure" || cause === "unsure") {
      outcome = "check";
      reasons.push("I need a clear yes that you paid for childcare without the government top up, and that technical issues stopped you completing the application or accessing the childcare account.");
      if (paid === "yes") reasons.push("You said you did pay for childcare without the top up.");
      if (cause === "application") reasons.push("You said technical issues stopped you completing the application.");
      if (cause === "account") reasons.push("You said technical issues stopped you accessing the childcare account.");
    } else if (technical) {
      outcome = "likely";
      reasons.push("You paid for childcare and did not get the government top up.");
      if (cause === "application") {
        reasons.push("Technical issues stopped you completing your application. The page says HMRC will refund the payment due if you have been unable to complete your application for the top up due to technical issues.");
      } else {
        reasons.push("Technical issues stopped you accessing your childcare account. The page says HMRC will refund the payment due if you have been unable to access your childcare account.");
      }
      reasons.push("This is guidance, not a decision. HMRC reviews the claim.");
    } else {
      outcome = "check";
      reasons.push("You paid for childcare without the government top up, but you did not tick either route the page gives for that refund: technical issues that stopped the application, or being unable to access the childcare account.");
      reasons.push("If this was a mistake by HMRC, or an unreasonable delay within its control that it could have avoided, read the reasonable costs wording. The page says it will consider those costs. It does not use that wording for the top up refund itself.");
    }
    return finish("tfc", outcome, reasons, {
      reasonableCosts: CONSTANTS.quotes.reasonableCosts,
      estimate: estimate,
      estimateText: estimate ? estimateSentence(estimate) : ""
    });
  }

  function checkFree(input) {
    var before = input.beforeDeadline;
    var paid = input.paidForFree;
    var cause = input.cause;
    if (!isYn(before) || !isYn(paid) || !FREE_CAUSES[cause]) {
      return { ok: false, error: "Answer each free childcare question." };
    }
    var reasons = [];
    var blocked = false;
    if (before === "no") {
      blocked = true;
      reasons.push("The compensation page says you may be able to claim if you can prove that you applied or reconfirmed before a term start date. You said you did not. The term start dates on that page are 1 September, 1 January and 1 April.");
    }
    if (paid === "no") {
      blocked = true;
      reasons.push("To be entitled to compensation you must have paid for childcare that would have been free. You said you did not.");
    }
    if (cause === "other") {
      blocked = true;
      reasons.push("To claim, the page says you must have had technical issues with the Childcare online service which prevented you from applying or reconfirming, received your code late due to standard processing times, or successfully appealed a decision. You said none of these.");
    }
    if (blocked) {
      if (before === "unsure" || paid === "unsure" || cause === "unsure") {
        reasons.push("Another answer is still not sure. The answer that does not meet the page is enough for me to call this unlikely.");
      }
      return finish("free", "unlikely", reasons);
    }
    if (before === "unsure" || paid === "unsure" || cause === "unsure") {
      reasons.push("I still need a yes on each part. You need to have applied or reconfirmed before the term start date, paid for childcare that would have been free, and had one of the causes the page lists.");
      if (before === "yes") reasons.push("You said you did apply or reconfirm before the term start date.");
      if (paid === "yes") reasons.push("You said you paid for childcare that would have been free.");
      if (cause !== "unsure") reasons.push(causeSentence(cause));
      return finish("free", "check", reasons);
    }
    reasons.push("You said you applied or reconfirmed before the term start date. The compensation page gives those dates as 1 September, 1 January and 1 April.");
    reasons.push("You said you paid for childcare that would have been free. The page says you must have done that to be entitled.");
    reasons.push(causeSentence(cause) + " The page lists that as a reason you can claim.");
    reasons.push("I read those three reasons as alternatives. The page does not say you need all three at once.");
    reasons.push("This is guidance, not a decision. HMRC reviews the claim and says it will respond within 28 working days by letter.");
    return finish("free", "likely", reasons);
  }

  function check(input) {
    input = input || {};
    if (input.scheme === "tfc") return checkTfc(input);
    if (input.scheme === "free") return checkFree(input);
    return { ok: false, error: "Choose Tax Free Childcare or free childcare for working parents." };
  }

  var api = {
    CONSTANTS: CONSTANTS,
    formatPounds: formatPounds,
    divRoundHalfUp: divRoundHalfUp,
    percent20: percent20,
    parseMoney: parseMoney,
    estimateTopUp: estimateTopUp,
    estimateSentence: estimateSentence,
    check: check
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Childcare = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
