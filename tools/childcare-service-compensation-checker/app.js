(function () {
  "use strict";
  var C = window.Childcare;
  var $ = function (id) { return document.getElementById(id); };

  function pick(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }

  function show(el, on) {
    if (el) el.hidden = !on;
  }

  function fillList(ul, items) {
    ul.textContent = "";
    (items || []).forEach(function (text) {
      var li = document.createElement("li");
      li.textContent = text;
      ul.appendChild(li);
    });
  }

  function paint(r) {
    var box = $("headline");
    var costs = $("costs");
    var est = $("estimate");
    show(costs, false);
    show(est, false);
    est.textContent = "";
    costs.textContent = "";
    if (!r.ok) {
      box.className = "headline";
      $("h-label").textContent = "Check";
      $("h-value").textContent = "Not enough answers";
      $("h-sub").textContent = r.error;
      fillList($("reasons"), []);
      return;
    }
    box.className = "headline " + r.outcome;
    $("h-label").textContent = "Result";
    $("h-value").textContent = r.headline;
    if (r.outcome === "likely") {
      $("h-sub").textContent = "On the answers you gave, the GOV.UK page describes a claim. This is guidance, not a decision, and it is not an official HMRC tool.";
    } else if (r.outcome === "unlikely") {
      $("h-sub").textContent = "On the answers you gave, I cannot see a claim on this page.";
    } else {
      $("h-sub").textContent = "I need a clearer answer, or you need to read the official page, before I can call this.";
    }
    fillList($("reasons"), r.reasons);
    if (r.reasonableCosts) {
      costs.textContent = "Reasonable costs, in the words on the page: " + r.reasonableCosts;
      show(costs, true);
    }
    if (r.estimateText) {
      est.textContent = r.estimateText;
      show(est, true);
    }
  }

  function run() {
    var scheme = pick("scheme");
    show($("panel-tfc"), scheme === "tfc");
    show($("panel-free"), scheme === "free");
    var input = { scheme: scheme };
    if (scheme === "tfc") {
      input.paidWithoutTopUp = pick("paid");
      input.cause = pick("tfc-cause");
      input.amount = $("amount").value;
      input.disabled = $("disabled").checked;
    } else if (scheme === "free") {
      input.beforeDeadline = pick("before");
      input.paidForFree = pick("freepaid");
      input.cause = pick("free-cause");
    }
    paint(C.check(input));
  }

  var form = $("claim-form");
  form.addEventListener("input", run);
  form.addEventListener("change", run);
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    run();
  });
  run();
})();
