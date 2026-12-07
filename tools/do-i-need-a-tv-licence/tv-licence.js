/* Do I need a TV Licence? Decision logic, 2028 proposal text, and streaming totals.
   No DOM. Works in the browser (window.TvLicence) and in Node (require).
   Fees checked on 29 November 2026. Colour £180.00. Black and white £60.50.
   TV Licensing leaflet LFAQ-SLT-04-26-HI-WEB, and GOV.UK. */
(function (root) {
  "use strict";

  var FEES = {
    checkedOn: "2026-11-29",
    colourPence: 18000,
    blackAndWhitePence: 6050,
    blindPercent: 50,
    arcPossiblePence: 750,
    sources: {
      leaflet: "https://www.tvlicensing.co.uk/ss/Satellite?blobcol=urldata&blobheadername1=content-type&blobheadervalue1=application%2Fpdf&blobkey=id&blobtable=MungoBlobs&blobwhere=1370006805196&ssbinary=true",
      forYourHome: "https://www.tvlicensing.co.uk/check-if-you-need-one/for-your-home",
      noLicence: "https://www.tvlicensing.co.uk/check-if-you-need-one/topics/telling-us-you-dont-need-a-tv-licence",
      waysToPay: "https://www.tvlicensing.co.uk/pay-for-your-tv-licence/ways-to-pay",
      govLicence: "https://www.gov.uk/find-licences/tv-licence",
      govFee: "https://www.gov.uk/government/news/cost-of-tv-licence-fee-set-for-202627",
      telegraph: "https://www.telegraph.co.uk/news/2026/11/29/netflix-amazon-disney-viewers-pay-towards-bbc-licence-fee/",
      times: "https://www.thetimes.com/uk/media/article/netflix-viewers-pay-bbc-licence-fee-8jzj0ql68"
    }
  };

  var SERVICES = [
    { id: "netflix", name: "Netflix", group: "named" },
    { id: "prime", name: "Prime Video", group: "named" },
    { id: "disney", name: "Disney+", group: "named" },
    { id: "now", name: "NOW", group: "named" },
    { id: "paramount", name: "Paramount+", group: "named" },
    { id: "hbo", name: "HBO Max", group: "named" },
    { id: "discovery", name: "Discovery+", group: "named" },
    { id: "apple", name: "Apple TV+", group: "unnamed" },
    { id: "youtube", name: "YouTube", group: "exempt" },
    { id: "tiktok", name: "TikTok", group: "exempt" },
    { id: "instagram", name: "Instagram", group: "exempt" },
    { id: "bbcRadio", name: "BBC radio", group: "exempt" },
    { id: "bbcNews", name: "BBC news", group: "exempt" }
  ];

  var NAMED_LIST = "Netflix, Prime Video, Disney+, NOW, Paramount+, HBO Max and Discovery+";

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

  function joinNames(list) {
    if (!list || list.length === 0) return "";
    if (list.length === 1) return list[0];
    if (list.length === 2) return list[0] + " and " + list[1];
    return list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
  }

  function serviceById(id) {
    for (var i = 0; i < SERVICES.length; i++) if (SERVICES[i].id === id) return SERVICES[i];
    return null;
  }

  function feeFor(set) {
    return set === "blackAndWhite" ? FEES.blackAndWhitePence : FEES.colourPence;
  }

  function feeName(set) {
    return set === "blackAndWhite" ? "black and white" : "colour";
  }

  function halfFee(pence) {
    return Math.round(pence * FEES.blindPercent / 100);
  }

  function needBase(set) {
    var pence = feeFor(set);
    return {
      ok: true,
      verdict: "need",
      headline: "You likely need a TV Licence",
      feePence: pence,
      feeText: formatPounds(pence),
      feeCertain: true,
      sub: "The " + feeName(set) + " fee is " + formatPounds(pence) + ". I checked the colour fee of £180.00 and the black and white fee of £60.50 on 29 November 2026.",
      reasons: [],
      share: "You likely need a TV Licence. The " + feeName(set) + " fee is " + formatPounds(pence) + "."
    };
  }

  function pushViewing(reasons, input) {
    if (input.live === "yes") {
      reasons.push("You said you watch or record live TV. TV Licensing says that needs a licence, on any channel, through any service or device. The leaflet names live TV on streaming services such as Netflix or Amazon Prime Video. The for your home page also names YouTube. Live TV on NOW is the same kind of viewing.");
    }
    if (input.iplayer === "yes") {
      reasons.push("You said you use BBC iPlayer. TV Licensing says a licence covers everything on BBC iPlayer, including recording and downloading, on any device. GOV.UK says you need a licence if you use BBC iPlayer.");
    }
  }

  function check(input) {
    input = input || {};
    var live = input.live;
    var iplayer = input.iplayer;
    if (live !== "yes" && live !== "no" && live !== "unsure") {
      return { ok: false, error: "Tell me whether you watch or record live TV." };
    }
    if (iplayer !== "yes" && iplayer !== "no" && iplayer !== "unsure") {
      return { ok: false, error: "Tell me whether you use BBC iPlayer." };
    }
    var set = input.set === "blackAndWhite" ? "blackAndWhite" : "colour";
    var age = input.age || "none";
    var blind = input.blind || "no";
    var arc = input.arc || "no";
    var student = input.student || "no";
    if (age !== "none" && age !== "75" && age !== "74" && age !== "unsure") {
      return { ok: false, error: "Tell me about Pension Credit in a way I understand." };
    }
    if (blind !== "yes" && blind !== "no" && blind !== "unsure") {
      return { ok: false, error: "Tell me about the blind concession in a way I understand." };
    }
    if (arc !== "yes" && arc !== "no" && arc !== "unsure") {
      return { ok: false, error: "Tell me about care home accommodation in a way I understand." };
    }
    if (student !== "yes" && student !== "no" && student !== "unsure") {
      return { ok: false, error: "Tell me about the student device rule in a way I understand." };
    }

    var licensable = live === "yes" || iplayer === "yes";
    var clearNo = live === "no" && iplayer === "no";

    if (clearNo) {
      var noReasons = [
        "You said you do not watch or record live TV, and you do not use BBC iPlayer.",
        "On demand programmes from services other than BBC iPlayer, such as Netflix, do not need a licence. Ordinary videos on YouTube do not either. A live channel on YouTube does, because that is live TV.",
        "If this is right for your home, you can tell TV Licensing with a No Licence Needed declaration. If you already have a licence, cancel it before you make that declaration. GOV.UK says you can cancel your TV Licence or apply for a refund on the TV Licensing website. TV Licensing says that if you cancel a Direct Debit, you get any unused months refunded."
      ];
      if (student === "yes") {
        noReasons.push("The student device rule does not change this result. You already fall outside the two tests.");
      }
      return {
        ok: true,
        verdict: "dont",
        headline: "You likely do not need a TV Licence",
        feePence: null,
        feeText: "",
        feeCertain: false,
        sub: "No fee for this result. On demand viewing from services other than BBC iPlayer does not need a licence.",
        reasons: noReasons,
        share: "You likely do not need a TV Licence, because you do not watch or record live TV and you do not use BBC iPlayer."
      };
    }

    if (!licensable) {
      return {
        ok: true,
        verdict: "check",
        headline: "You need to check",
        feePence: null,
        feeText: "",
        feeCertain: false,
        sub: "I cannot tell from what you said. A yes to live TV or to BBC iPlayer means you need a licence. A no to both means you likely do not.",
        reasons: [
          "You are not sure about at least one of the two tests, and you did not answer yes to the other.",
          "Live TV means programmes as they are being shown, on any channel, service or device, including live TV on YouTube, Prime Video or NOW. BBC iPlayer means any use, including on demand programmes and downloads.",
          "If both answers are no, you can tell TV Licensing with a No Licence Needed declaration."
        ],
        share: "You need to check whether you need a TV Licence. I do not yet know about live TV and BBC iPlayer."
      };
    }

    if (student === "yes") {
      return {
        ok: true,
        verdict: "dont",
        headline: "You likely do not need your own TV Licence",
        feePence: null,
        feeText: "",
        feeCertain: false,
        sub: "Only if every device you use meets the GOV.UK tests, and the other address has a TV Licence.",
        reasons: [
          "You said you do something that needs a licence, and that a TV Licence at the address you live at outside term time covers you.",
          "GOV.UK says you can use that licence while you are at university only on a device that is battery powered, not plugged into the mains, and not connected to an aerial.",
          "A television in your own room, or any device that is plugged in, needs its own licence. Shared areas in university accommodation may already be covered. I am reading the home licence as covering live TV and BBC iPlayer, because that is what a TV Licence covers."
        ],
        share: "You likely do not need your own TV Licence if you only use a battery powered device that is not plugged into the mains and not connected to an aerial, under a TV Licence at your out of term address."
      };
    }

    if (student === "unsure") {
      var unsureReasons = [];
      pushViewing(unsureReasons, input);
      unsureReasons.push("You are not sure whether a TV Licence at your out of term address covers the device you use. GOV.UK allows that only when the device is battery powered, not plugged into the mains, and not connected to an aerial. If it is not, you need your own licence.");
      return {
        ok: true,
        verdict: "check",
        headline: "You need to check",
        feePence: null,
        feeText: "",
        feeCertain: false,
        sub: "You likely need a licence unless the student device rule covers you. I cannot tell which.",
        reasons: unsureReasons,
        share: "You need to check. You watch something that needs a TV Licence, and the student device rule may or may not cover you."
      };
    }

    var result = needBase(set);
    pushViewing(result.reasons, input);

    if (age === "75") {
      result.feePence = 0;
      result.feeText = formatPounds(0);
      result.feeCertain = true;
      result.sub = "Free licence, if TV Licensing accepts the application. You still need the licence.";
      result.reasons.push("You said you are 75 or over and that you, or your partner at the same address, get Pension Credit. TV Licensing says you can apply for a free TV Licence. The Pension Credit must be in your name, or in your partner's name if you live at the same address.");
      if (blind === "yes" || arc === "yes") {
        result.reasons.push("The free licence is the one to apply for. I am not also applying the blind concession or the care home fee on top.");
      }
      result.share = "You likely need a TV Licence, and it can be free if you are 75 or over and Pension Credit is accepted.";
      return result;
    }

    if (age === "74") {
      result.feePence = null;
      result.feeText = "";
      result.feeCertain = false;
      result.sub = "You likely need a licence. I do not have a price for the short term licence that runs until a 75th birthday.";
      result.reasons.push("You said you are 74 and that you, or your partner at the same address, get Pension Credit. TV Licensing says you can apply for a free TV Licence now and get a short term licence to cover you until your 75th birthday. I am not showing a fee for that short term licence. It may be different in the Channel Islands or the Isle of Man.");
      if (blind === "yes") {
        result.reasons.push("You also said the blind concession may apply. I am not combining that 50% concession with the short term licence. TV Licensing has to confirm the fee.");
      }
      if (arc === "yes") {
        result.reasons.push("You also said you live in a care home or sheltered accommodation. TV Licensing says the discounted fee there may be £7.50, and it is not automatic. I am not choosing between that and the short term licence.");
      }
      result.share = "You likely need a TV Licence. You are 74 and Pension Credit applies, so ask TV Licensing about the short term licence. I am not showing a fee for it.";
      return result;
    }

    if (age === "unsure") {
      result.reasons.push("You are not sure whether you are 75 or over, or 74, with Pension Credit. If you are, the licence can be free or a short term licence may apply. I have shown the full fee until you know.");
      result.feeCertain = false;
    }

    if (blind === "yes" && arc === "yes") {
      result.feePence = null;
      result.feeText = "";
      result.feeCertain = false;
      result.sub = "You likely need a licence. I am not combining the blind concession and the care home concession.";
      result.reasons.push("You said the licence would be for someone who is blind (severely sight impaired), and that you live in a care home or sheltered accommodation. TV Licensing says blind people can apply for 50% off, with evidence. It also says a care home or sheltered accommodation may have a discounted fee of £7.50, which is not automatic. I will not add those together or pick one.");
      result.share = "You likely need a TV Licence. The blind concession and the care home concession may apply, and I am not combining them.";
      return result;
    }

    if (blind === "yes") {
      var full = feeFor(set);
      var half = halfFee(full);
      result.feePence = half;
      result.feeText = formatPounds(half);
      result.feeCertain = age !== "unsure";
      result.sub = "50% of the " + feeName(set) + " fee of " + formatPounds(full) + " is " + formatPounds(half) + ", if TV Licensing accepts the evidence.";
      result.reasons.push("You said the licence would be in the name of someone who is blind (severely sight impaired). TV Licensing says that person can apply for 50% off, with evidence of blind registration or a certificate. The licence also covers anyone who lives with them. 50% of " + formatPounds(full) + " is " + formatPounds(half) + ".");
      result.share = "You likely need a TV Licence. With the blind concession the " + feeName(set) + " fee is " + formatPounds(half) + ".";
      return result;
    }

    if (arc === "yes") {
      var fullArc = feeFor(set);
      result.feePence = null;
      result.feeText = "";
      result.feeCertain = false;
      result.sub = "You likely need a licence. TV Licensing says the care home fee may be £7.50. If that does not apply, the " + feeName(set) + " fee is " + formatPounds(fullArc) + ". I am not choosing for you.";
      result.reasons.push("You said you live in a care home or sheltered accommodation. The TV Licensing for your home page says you may be able to pay a discounted fee of £7.50. That is the Accommodation for Residential Care concession, and it is not automatic. Ask the home if it is in the scheme, and ask TV Licensing to confirm, before you rely on £7.50.");
      result.reasons.push("If the concession does not apply, the " + feeName(set) + " fee I checked on 29 November 2026 is " + formatPounds(fullArc) + ".");
      result.share = "You likely need a TV Licence. The care home fee of £7.50 is not automatic, so check it before you rely on it.";
      return result;
    }

    if (blind === "unsure") {
      result.reasons.push("You are not sure whether the blind concession applies. If it does, TV Licensing says the discount is 50% and you need evidence. I have shown the full fee until you know.");
      result.feeCertain = false;
    }
    if (arc === "unsure") {
      result.reasons.push("You are not sure about care home or sheltered accommodation. TV Licensing says the discounted fee may be £7.50, and it is not automatic. I have shown the full fee until you know.");
      result.feeCertain = false;
    }
    if (!result.feeCertain && age === "unsure") {
      result.share = "You likely need a TV Licence. The full " + feeName(set) + " fee is " + result.feeText + ", and a concession may bring that down. You said you were not sure.";
    }
    return result;
  }

  function explainServices(ids) {
    var named = [];
    var exempt = [];
    var unnamed = [];
    (ids || []).forEach(function (id) {
      var service = serviceById(id);
      if (!service) return;
      if (service.group === "named") named.push(service.name);
      else if (service.group === "exempt") exempt.push(service.name);
      else unnamed.push(service.name);
    });
    var paragraphs = [];
    if (named.length) {
      paragraphs.push("You ticked " + joinNames(named) + ". The Telegraph reported on 29 November 2026 that subscribers to " + NAMED_LIST + " could be asked to contribute towards the BBC licence fee, even if they never watch BBC programmes. It reported that this would not start before 2028, and that Lisa Nandy is expected to set it out in the BBC Charter White Paper before Christmas. The paper reported that the department has said no final decision has been made. I am not showing a price for this, because none has been set.");
    }
    if (exempt.length) {
      paragraphs.push("You ticked " + joinNames(exempt) + ". The Telegraph reported that YouTube, social video such as TikTok and Instagram, BBC radio and BBC news sites would stay outside the plan. That is a press report, not a decision.");
    }
    if (unnamed.length) {
      paragraphs.push("You ticked " + joinNames(unnamed) + ". The Telegraph report I read did not name " + joinNames(unnamed) + ". I cannot say whether a future plan would include " + (unnamed.length === 1 ? "it" : "them") + ".");
    }
    if (!paragraphs.length) {
      paragraphs.push("Tick the services you use. I will tell you what the press reports of 29 November 2026 said about them. I will not invent a price.");
    }
    return {
      banner: "Proposal, not law. Details unknown.",
      updateNote: "I will update this page when the White Paper is published.",
      paragraphs: paragraphs,
      named: named,
      exempt: exempt,
      unnamed: unnamed
    };
  }

  function parseMonthly(raw) {
    if (raw == null) return { empty: true };
    var s = String(raw).trim().replace(/£/g, "").replace(/,/g, "");
    if (s === "") return { empty: true };
    if (!/^\d+(\.\d{1,2})?$/.test(s)) {
      return { error: "Use pounds and pence, such as 9.99. Leave the box empty if you do not want it counted." };
    }
    var parts = s.split(".");
    var pounds = Number(parts[0]);
    var frac = parts.length > 1 ? parts[1] : "";
    while (frac.length < 2) frac += "0";
    var pence = pounds * 100 + Number(frac);
    if (pence > 100000000) return { error: "That monthly price is too large for this page." };
    return { pence: pence };
  }

  function auditSpend(items) {
    var counted = [];
    var missing = [];
    var errors = [];
    var monthly = 0;
    (items || []).forEach(function (item) {
      var service = serviceById(item && item.id);
      if (!service) {
        errors.push("I do not know that service.");
        return;
      }
      var parsed = parseMonthly(item.monthly);
      if (parsed.error) {
        errors.push(service.name + ": " + parsed.error);
        return;
      }
      if (parsed.empty) {
        missing.push(service.name);
        return;
      }
      counted.push({ name: service.name, pence: parsed.pence });
      monthly += parsed.pence;
    });
    if (errors.length) {
      return { ok: false, error: errors[0], errors: errors, monthlyPence: 0, yearlyPence: 0 };
    }
    var yearly = monthly * 12;
    var share = "";
    if (!counted.length && !missing.length) {
      share = "Tick the services you pay for and type each monthly price. I do not keep a price list.";
    } else if (!counted.length) {
      share = "I have not counted a total yet. Type the monthly price for each service you ticked. Nothing is filled in for you.";
    } else {
      share = "I pay " + formatPounds(monthly) + " a month (" + formatPounds(yearly) + " a year) for " + joinNames(counted.map(function (row) { return row.name; })) + ".";
      if (missing.length) {
        share += " I have not counted " + joinNames(missing) + " because there is no price yet.";
      }
    }
    return {
      ok: true,
      monthlyPence: monthly,
      yearlyPence: yearly,
      monthlyText: formatPounds(monthly),
      yearlyText: formatPounds(yearly),
      counted: counted,
      missing: missing,
      share: share
    };
  }

  function resultLine(checkResult, auditResult) {
    if (!checkResult || !checkResult.ok) return "";
    var parts = [checkResult.share];
    if (auditResult && auditResult.ok && auditResult.share && auditResult.counted && auditResult.counted.length) {
      parts.push(auditResult.share);
    }
    parts.push("The 2028 streaming idea is a proposal, not law. Details are unknown.");
    return parts.join(" ");
  }

  var api = {
    FEES: FEES,
    SERVICES: SERVICES,
    formatPounds: formatPounds,
    joinNames: joinNames,
    check: check,
    explainServices: explainServices,
    auditSpend: auditSpend,
    parseMonthly: parseMonthly,
    resultLine: resultLine
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TvLicence = api;
})(typeof window !== "undefined" ? window : this);
