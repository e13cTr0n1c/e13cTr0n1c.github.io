(function () {
  "use strict";
  var B = window.SaBill;
  var P = window.SaPenalties;
  var $ = function (id) { return document.getElementById(id); };
  function gbp(n) {
    return "£" + Number(n).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function set(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }
  function val(id) { return $(id).value; }
  function checked(id) { return $(id).checked; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function showTab(name) {
    $("panel-bill").hidden = name !== "bill";
    $("panel-late").hidden = name !== "late";
    $("tab-bill").setAttribute("aria-selected", name === "bill" ? "true" : "false");
    $("tab-late").setAttribute("aria-selected", name === "late" ? "true" : "false");
  }
  function readBill() {
    return {
      employment: val("employment"),
      paye: val("paye"),
      selfEmployed: val("selfEmployed"),
      property: val("property"),
      savings: val("savings"),
      dividends: val("dividends"),
      pensionPaid: val("pensionPaid"),
      giftAid: val("giftAid"),
      scottish: checked("scottish"),
      plan: val("plan"),
      postgrad: checked("postgrad"),
      loanPaid: val("loanPaid"),
      poaPaid: val("poaPaid"),
      voluntaryClass2: checked("voluntaryClass2"),
      incomeDropped: checked("incomeDropped")
    };
  }
  function fillExample(kind) {
    var map = {
      mixed: { employment: 30000, paye: 3486, selfEmployed: 20000 },
      scotland: { scottish: true, selfEmployed: 30000 },
      under: { selfEmployed: 16000 },
      source: { employment: 60000, paye: 11432, selfEmployed: 3000 },
      invest: { employment: 30000, paye: 3486, dividends: 12000, savings: 3000 }
    };
    var ex = map[kind];
    if (!ex) return;
    ["employment", "paye", "selfEmployed", "property", "savings", "dividends", "pensionPaid", "giftAid", "loanPaid", "poaPaid"].forEach(function (id) {
      $(id).value = "";
    });
    $("scottish").checked = !!ex.scottish;
    $("plan").value = "none";
    $("postgrad").checked = false;
    $("voluntaryClass2").checked = false;
    $("incomeDropped").checked = false;
    Object.keys(ex).forEach(function (k) {
      if (k === "scottish") return;
      if ($(k)) $(k).value = ex[k];
    });
    runBill();
  }
  function runBill() {
    var r = B.calculate(readBill());
    if (r.error) {
      $("out-body").hidden = true;
      $("out-msg").hidden = false;
      $("out-msg").textContent = r.error;
      set("out-jan", "Not yet");
      set("out-sub", "");
      $("sa303").hidden = true;
      return r;
    }
    $("out-msg").hidden = true;
    $("out-body").hidden = false;
    set("out-jan", gbp(r.janTotal));
    set("out-sub", r.refund > 0 ? "Estimated refund " + gbp(r.refund) + " before any payment on account" : "Balancing payment plus the first payment on account");
    set("out-it", gbp(r.incomeTax.total));
    set("out-c4", gbp(r.class4.total));
    set("out-c2", gbp(r.class2.due));
    set("out-loan", gbp(r.loanDue));
    set("out-paye", gbp(r.paye));
    set("out-bill", gbp(Math.max(0, r.saBill)));
    set("out-poa-paid", gbp(r.poaPaid));
    set("out-balancing", gbp(r.balancing));
    set("out-poa1", gbp(r.poaEach));
    set("out-jan-row", gbp(r.janTotal));
    set("out-jul", gbp(r.julTotal));
    set("out-rule", r.poaReason);
    set("out-c2-note", r.class2.note);
    $("sa303").hidden = !r.showSa303;
    if (r.showSa303) {
      $("sa303-text").textContent = r.incomeDropped
        ? "You said 2026/27 income will be lower. You can ask HMRC to reduce the payments on account online, or by sending form SA303. This page does not change the figures. If you reduce them too far, HMRC charges interest on the difference."
        : "If you know 2026/27 income will be lower, you can ask HMRC to reduce the payments on account online, or by sending form SA303. This is information only. If you reduce them too far, HMRC charges interest on the difference.";
    }
    $("late-amount").value = r.janTotal.toFixed(2);
    $("late-liability").value = Math.max(0, r.saBill).toFixed(2);
    return r;
  }
  function runLate() {
    var amount = $("late-amount").value;
    var liability = $("late-liability").value;
    var filed = $("late-not-filed").checked ? "" : $("late-filed").value;
    var paid = $("late-not-paid").checked ? "" : $("late-paid").value;
    var r = P.calculate({
      taxYear: "2025-26",
      method: "online",
      amount: amount,
      liability: liability,
      today: today(),
      filedDate: filed,
      paidDate: paid
    });
    if (r.error) {
      $("late-body").hidden = true;
      $("late-msg").hidden = false;
      $("late-msg").textContent = r.error;
      return;
    }
    $("late-msg").hidden = true;
    $("late-body").hidden = false;
    set("late-filing", gbp(r.filing.total));
    set("late-payment", gbp(r.payment.total));
    set("late-interest", gbp(r.interest));
    set("late-total", gbp(r.total));
    set("late-next", r.next.sentence);
  }
  function syncLateDates() {
    $("late-filed").disabled = $("late-not-filed").checked;
    $("late-paid").disabled = $("late-not-paid").checked;
    if ($("late-not-filed").checked) $("late-filed").value = "";
    if ($("late-not-paid").checked) $("late-paid").value = "";
  }

  $("tab-bill").addEventListener("click", function () { showTab("bill"); });
  $("tab-late").addEventListener("click", function () { showTab("late"); runLate(); });
  $("calc-form").addEventListener("input", runBill);
  $("calc-form").addEventListener("change", runBill);
  $("late-form").addEventListener("input", function () { syncLateDates(); runLate(); });
  $("late-form").addEventListener("change", function () { syncLateDates(); runLate(); });
  document.querySelectorAll("[data-ex]").forEach(function (btn) {
    btn.addEventListener("click", function () { fillExample(btn.getAttribute("data-ex")); });
  });
  $("late-not-filed").checked = true;
  $("late-not-paid").checked = true;
  syncLateDates();
  runBill();
})();
