(function () {
  "use strict";
  var T = window.TvLicence;
  var $ = function (id) { return document.getElementById(id); };

  function pick(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }

  function selectedServices() {
    var boxes = document.querySelectorAll("input[name='service']:checked");
    var ids = [];
    for (var i = 0; i < boxes.length; i++) ids.push(boxes[i].value);
    return ids;
  }

  function syncPrices() {
    T.SERVICES.forEach(function (service) {
      var box = $("svc-" + service.id);
      var row = $("price-" + service.id);
      if (row) row.hidden = !(box && box.checked);
    });
  }

  function readItems() {
    var items = [];
    selectedServices().forEach(function (id) {
      var input = $("monthly-" + id);
      items.push({ id: id, monthly: input ? input.value : "" });
    });
    return items;
  }

  function fillList(id, paragraphs) {
    var host = $(id);
    host.textContent = "";
    paragraphs.forEach(function (text) {
      var p = document.createElement("p");
      p.textContent = text;
      host.appendChild(p);
    });
  }

  function render() {
    syncPrices();
    var result = T.check({
      live: pick("live"),
      iplayer: pick("iplayer"),
      set: pick("set"),
      age: pick("age"),
      blind: pick("blind"),
      arc: pick("arc"),
      student: pick("student")
    });
    var headline = $("headline");
    var reasons = $("reason-list");
    reasons.textContent = "";
    if (!result.ok) {
      headline.className = "headline";
      $("h-label").textContent = "Tell me about live TV and BBC iPlayer";
      $("h-value").textContent = "";
      $("h-sub").textContent = result.error;
    } else {
      headline.className = "headline " + (result.verdict === "dont" ? "refund" : result.verdict === "check" ? "blocked" : "");
      $("h-label").textContent = result.headline;
      $("h-value").textContent = result.feeText || (result.verdict === "dont" ? "No fee" : "Check the fee");
      $("h-sub").textContent = result.sub;
      result.reasons.forEach(function (text) {
        var li = document.createElement("li");
        li.textContent = text;
        reasons.appendChild(li);
      });
    }

    var change = T.householdChange(result.ok ? result : { ok: false }, pick("set"));
    $("proposal-banner-title").textContent = change.banner;
    fillList("change-out", change.paragraphs);

    var audit = T.auditSpend(readItems());
    if (!audit.ok) {
      $("month-total").textContent = "";
      $("year-total").textContent = "";
      $("spend-note").textContent = audit.error;
    } else {
      $("month-total").textContent = audit.counted.length ? audit.monthlyText : "£0.00";
      $("year-total").textContent = audit.counted.length ? audit.yearlyText : "£0.00";
      $("spend-note").textContent = audit.share;
    }
    $("share-line").textContent = result.ok ? T.resultLine(result, audit.ok ? audit : null, pick("set")) : "";
    $("copy-status").textContent = "";
  }

  function buildServices() {
    var picks = $("service-picks");
    var prices = $("price-list");
    T.SERVICES.forEach(function (service) {
      var wrap = document.createElement("div");
      wrap.className = "status-option";
      var input = document.createElement("input");
      input.type = "checkbox";
      input.name = "service";
      input.id = "svc-" + service.id;
      input.value = service.id;
      var label = document.createElement("label");
      label.htmlFor = input.id;
      var name = document.createElement("span");
      name.className = "status-name";
      name.textContent = service.name;
      label.appendChild(name);
      wrap.appendChild(input);
      wrap.appendChild(label);
      picks.appendChild(wrap);

      var row = document.createElement("div");
      row.className = "field";
      row.id = "price-" + service.id;
      row.hidden = true;
      var priceLabel = document.createElement("label");
      priceLabel.htmlFor = "monthly-" + service.id;
      priceLabel.textContent = service.name + " each month";
      var box = document.createElement("div");
      box.className = "input-wrap";
      var prefix = document.createElement("span");
      prefix.className = "prefix";
      prefix.textContent = "£";
      var monthly = document.createElement("input");
      monthly.type = "text";
      monthly.inputMode = "decimal";
      monthly.id = "monthly-" + service.id;
      monthly.autocomplete = "off";
      monthly.spellcheck = false;
      box.appendChild(prefix);
      box.appendChild(monthly);
      row.appendChild(priceLabel);
      row.appendChild(box);
      prices.appendChild(row);
    });
  }

  function copyLine() {
    var text = $("share-line").textContent;
    if (!text) {
      $("copy-status").textContent = "Answer the questions first.";
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        $("copy-status").textContent = "Copied.";
      }, function () {
        $("copy-status").textContent = "Select the line and copy it.";
      });
      return;
    }
    $("copy-status").textContent = "Select the line and copy it.";
  }

  document.addEventListener("DOMContentLoaded", function () {
    buildServices();
    document.getElementById("licence-form").addEventListener("input", render);
    document.getElementById("licence-form").addEventListener("change", render);
    $("copy-line").addEventListener("click", copyLine);
    render();
  });
})();
