(function () {
  "use strict";
  var M = window.Mps;
  var $ = function (id) { return document.getElementById(id); };

  function pick(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }

  function show(el, on) { if (el) el.hidden = !on; }

  function fillFlags(flags) {
    var box = $("out-flags");
    box.textContent = "";
    if (!flags || !flags.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    flags.forEach(function (text) {
      var p = document.createElement("p");
      p.textContent = text;
      box.appendChild(p);
    });
  }

  function cell(tr, text, opts) {
    var td = document.createElement(opts.head ? "th" : "td");
    if (opts.scope) td.scope = opts.scope;
    if (opts.num) td.className = "num";
    td.textContent = text;
    tr.appendChild(td);
  }

  function paintTable(r) {
    var tb = $("compare-body");
    tb.textContent = "";
    function add(label, a, b) {
      var tr = document.createElement("tr");
      cell(tr, label, { head: true, scope: "row" });
      cell(tr, a, { num: true });
      cell(tr, b, { num: true });
      tb.appendChild(tr);
    }
    add("Weekly pension now", M.formatPounds(r.weeklyPence), M.formatPounds(r.weeklyPence));
    add("Weekly increase", M.formatPounds(r.upliftPence), M.formatPounds(r.flatUpliftPence));
    add("New weekly pension", M.formatPounds(r.newWeeklyPence), M.formatPounds(r.flatNewWeeklyPence));
    add("Back pay", M.formatPounds(r.backPayPence), M.formatPounds(r.flatBackPayPence));
  }

  function run() {
    var r = M.calculate({
      pension: $("pension").value,
      pensionPeriod: pick("pension-period"),
      other: $("other").value,
      otherPeriod: pick("other-period"),
      scotland: $("scotland").checked,
      start: $("start").value,
      end: $("end").value
    });
    var msg = $("out-msg");
    var body = $("out-body");
    if (!r.ok) {
      $("headline").className = "headline";
      $("h-label").textContent = "Estimated new weekly pension";
      $("out-weekly").textContent = "£0.00";
      $("out-weekly-sub").textContent = "";
      msg.hidden = false;
      msg.textContent = r.error;
      show(body, false);
      fillFlags([]);
      return;
    }
    $("headline").className = "headline refund";
    $("h-label").textContent = "Estimated new weekly pension";
    $("out-weekly").textContent = M.formatPounds(r.newWeeklyPence);
    $("out-weekly-sub").textContent = "Up " + M.formatPounds(r.upliftPence) + " a week on " + M.formatPounds(r.weeklyPence) + ".";
    $("out-lump").textContent = M.formatPounds(r.backPayPence);
    $("out-lump-sub").textContent = r.weekLabel + ", " + r.days + " days.";
    $("out-tax").textContent = M.formatPounds(r.taxOnBackPayPence);
    $("out-tax-sub").textContent = r.scotland ? "Scottish Income Tax, 2026/27 bands." : "Income Tax for England, Wales and Northern Ireland, 2026/27 bands.";
    $("out-weekly-sentence").textContent = r.weeklySentence;
    $("out-flat").textContent = r.flatSentence;
    $("out-back").textContent = r.backPaySentence;
    $("out-tax-note").textContent = r.taxSentence;
    paintTable(r);
    fillFlags(r.flags);
    msg.hidden = true;
    show(body, true);
  }

  var form = $("mps-form");
  form.addEventListener("input", run);
  form.addEventListener("change", run);
  form.addEventListener("submit", function (e) { e.preventDefault(); run(); });
  run();
})();
