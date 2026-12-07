(function () {
  "use strict";
  var T = window.ScottishLandlordTax, $ = function (id) { return document.getElementById(id); };
  function set(id, text) { var el = $(id); if (el) el.textContent = text; }
  function run() {
    var profitEmpty = $("profit").value === "";
    var r = profitEmpty
      ? { error: "Enter your rental profit to see the estimate." }
      : T.calculate({ salary: $("salary").value, profit: $("profit").value, finance: $("finance").value });
    var rows = $("out-rows"), msg = $("out-msg");
    if (r.error) {
      rows.hidden = true;
      msg.hidden = false;
      msg.textContent = r.error;
      set("out-headline", "£0.00");
      set("out-headline-sub", "");
      return;
    }
    rows.hidden = false;
    msg.hidden = true;
    var now = r.years["2026-27"], next = r.years["2027-28"];
    set("out-2026", T.pounds(now.taxOnRentalProfit));
    set("out-2027", T.pounds(next.taxOnRentalProfit));
    set("out-year", T.pounds(r.extraYear));
    set("out-month", T.pounds(r.extraMonth));
    set("out-credit-2026", T.pounds(now.financeCredit));
    set("out-credit-2027", T.pounds(next.financeCredit));
    set("out-bands-2026", T.bandSentence(now.propertyParts, "2026/27"));
    set("out-bands-2027", T.bandSentence(next.propertyParts, "2027/28"));
    set("out-headline", T.pounds(r.extraYear));
    var monthBit = r.extraMonth > 0.004
      ? T.pounds(r.extraMonth) + " a month more. "
      : r.extraMonth < -0.004
        ? T.pounds(Math.abs(r.extraMonth)) + " a month less. "
        : "No change a month. ";
    set("out-headline-sub", monthBit + "2026/27 is " + T.pounds(now.taxOnRentalProfit) + " and 2027/28 is " + T.pounds(next.taxOnRentalProfit) + ".");
  }
  var form = $("lt-form");
  form.addEventListener("input", run);
  form.addEventListener("change", run);
  form.addEventListener("submit", function (e) { e.preventDefault(); run(); });
  run();
})();
