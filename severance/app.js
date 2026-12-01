/* 자몽스튜디오 — 퇴직금 · 실업급여 계산기 (2026년 기준) */
(function () {
  "use strict";

  var DAY = 86400000;

  /* ───────── 기준값 (2026년) ───────── */
  var UNEMP = {
    baseCap: 113500,     // 기초일액 상한 (2026.1.1 이후 이직)
    dailyCap: 68100,     // 구직급여일액 상한
    minWage: 10320,      // 2026년 최저임금 (시간급)
    minRate: 0.8,        // 최저구직급여일액 = 최저임금 × 소정근로시간 × 80%
    rate: 0.6            // 구직급여일액 = 기초일액 × 60%
  };
  var NOTICE = 7;         // 대기기간

  /* ───────── 기본세율 ───────── */
  function basicTax(b) {
    var x = Math.max(0, b);
    if (x <= 14000000) return x * 0.06;
    if (x <= 50000000) return x * 0.15 - 1260000;
    if (x <= 88000000) return x * 0.24 - 5760000;
    if (x <= 150000000) return x * 0.35 - 15440000;
    if (x <= 300000000) return x * 0.38 - 19940000;
    if (x <= 500000000) return x * 0.40 - 25940000;
    if (x <= 1000000000) return x * 0.42 - 35940000;
    return x * 0.45 - 65940000;
  }

  /* ───────── 날짜 ───────── */
  function parseDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
    if (!m) return null;
    var ts = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return isFinite(ts) ? ts : null;
  }
  function addMonths(ts, delta) {
    var d = new Date(ts);
    var day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + delta);
    var last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
    return d.getTime();
  }

  /* ───────── 계산 코어 ───────── */
  function calc(p) {
    var startTs = parseDate(p.start);
    var endTs = parseDate(p.end);
    if (!startTs || !endTs || endTs <= startTs) {
      return { error: "입사일과 퇴사일을 확인해 주세요. 퇴사일이 입사일보다 뒤여야 합니다." };
    }

    var pay = Math.max(0, p.pay || 0);
    var bonus = Math.max(0, p.bonus || 0);
    var annual = Math.max(0, p.annual || 0);
    var age = Math.max(0, Math.round(p.age || 0));
    var insured = Math.max(0, p.insured || 0);
    var hours = Math.max(1, Math.min(8, p.hours || 8));

    /* 재직일수 */
    var serviceDays = Math.round((endTs - startTs) / DAY) + 1;
    var yearsRaw = serviceDays / 365;
    var years = Math.max(1, Math.round(yearsRaw * 100) / 100);

    /* 평균임금 산정기간: 퇴직일(마지막 근무일 다음 날) 이전 3개월 */
    var quitNext = endTs + DAY;
    var p3start = addMonths(quitNext, -3);
    var p3end = quitNext - DAY;
    var days3m = Math.round((p3end - p3start) / DAY) + 1;

    var threeMonthPay = pay * 3 + (bonus + annual) * 3 / 12;
    var avgDaily = days3m > 0 ? threeMonthPay / days3m : 0;

    /* 퇴직금 */
    var eligible = serviceDays >= 365;
    var sevGross = eligible ? Math.floor(avgDaily * 30 * serviceDays / 365) : 0;

    /* 퇴직소득세 */
    var yrDed = 0;
    if (years <= 5) yrDed = 1000000 * years;
    else if (years <= 10) yrDed = 5000000 + 2000000 * (years - 5);
    else if (years <= 20) yrDed = 15000000 + 2500000 * (years - 10);
    else yrDed = 40000000 + 3000000 * (years - 20);

    var convPay = Math.max(0, sevGross - yrDed) * 12 / years;
    var convDed;
    if (convPay <= 8000000) convDed = convPay;
    else if (convPay <= 70000000) convDed = 8000000 + (convPay - 8000000) * 0.6;
    else if (convPay <= 100000000) convDed = 45200000 + (convPay - 70000000) * 0.55;
    else if (convPay <= 300000000) convDed = 61700000 + (convPay - 100000000) * 0.45;
    else convDed = 151700000 + (convPay - 300000000) * 0.35;

    var taxBase = Math.max(0, convPay - convDed);
    var convTax = basicTax(taxBase);
    var tax = Math.floor(convTax * years / 12 / 10) * 10;
    var localTax = Math.floor(tax * 0.1 / 10) * 10;
    var net = sevGross - tax - localTax;

    /* 실업급여 */
    var baseDaily = Math.min(avgDaily, UNEMP.baseCap);
    var raw60 = baseDaily * UNEMP.rate;
    var minDaily = UNEMP.minWage * hours * UNEMP.minRate;
    var daily = Math.max(raw60, minDaily);
    var applied = raw60 >= minDaily ? "60%" : "하한액";
    if (daily >= UNEMP.dailyCap) { daily = UNEMP.dailyCap; applied = "상한액"; }
    daily = Math.floor(daily);

    var band = insured < 1 ? 0 : insured < 3 ? 1 : insured < 5 ? 2 : insured < 10 ? 3 : 4;
    var table = age >= 50 ? [120, 180, 210, 240, 270] : [120, 150, 180, 210, 240];
    var payDays = table[band];
    var total = daily * payDays;

    return {
      error: null,
      serviceDays: serviceDays,
      years: years,
      days3m: days3m,
      threeMonthPay: threeMonthPay,
      avgDaily: avgDaily,
      eligible: eligible,
      sevGross: sevGross,
      yrDed: yrDed,
      convPay: convPay,
      convDed: convDed,
      taxBase: taxBase,
      tax: tax,
      localTax: localTax,
      net: net,
      baseDaily: baseDaily,
      minDaily: minDaily,
      dailyCap: UNEMP.dailyCap,
      daily: daily,
      applied: applied,
      payDays: payDays,
      total: total,
      band: band
    };
  }

  window.ZamongSeverance = { calc: calc };

  /* ───────── 포맷 · 입력 ───────── */
  function fmt(n) {
    if (!isFinite(n)) return "—";
    return Math.round(n).toLocaleString("ko-KR");
  }
  function fmtWon(n) { return fmt(n) + "원"; }
  function negWon(n) { return n > 0 ? "−" + fmtWon(n) : "0원"; }
  function num(el) {
    if (!el) return 0;
    var v = String(el.value).replace(/[^\d.]/g, "");
    var parts = v.split(".");
    if (parts.length > 2) v = parts[0] + "." + parts.slice(1).join("");
    var f = parseFloat(v);
    return isFinite(f) ? f : 0;
  }
  function attachFormatter(el, allowDecimal) {
    el.addEventListener("input", function () {
      var raw = el.value;
      var caret = el.selectionStart || 0;
      var digitsBefore = (raw.slice(0, caret).match(/[\d.]/g) || []).length;
      var cleaned = raw.replace(/[^\d.]/g, "");
      if (!allowDecimal) cleaned = cleaned.replace(/\./g, "");
      else {
        var i = cleaned.indexOf(".");
        if (i >= 0) cleaned = cleaned.slice(0, i + 1) + cleaned.slice(i + 1).replace(/\./g, "");
      }
      var parts = cleaned.split(".");
      var head = parts[0].replace(/^0+(?=\d)/, "");
      var out = head ? Number(head).toLocaleString("ko-KR") : (/^0/.test(head) ? "0" : "");
      if (parts.length > 1) out += "." + parts[1].slice(0, 1);
      el.value = out;
      var count = 0, pos = 0;
      for (; pos < el.value.length; pos++) {
        if (/[\d.]/.test(el.value[pos])) count++;
        if (count >= digitsBefore) { pos++; break; }
      }
      try { el.setSelectionRange(pos, pos); } catch (e) {}
    });
  }

  /* ───────── 상태 ───────── */
  var KEY = "zamong_sev_v1";
  var hours = 8;

  var elStart = document.getElementById("v-start");
  var elEnd = document.getElementById("v-end");
  var elPay = document.getElementById("v-pay");
  var elBonus = document.getElementById("v-bonus");
  var elAnnual = document.getElementById("v-annual");
  var elAge = document.getElementById("v-age");
  var elInsured = document.getElementById("v-insured");
  var elPeriod = document.getElementById("v-period");

  attachFormatter(elPay, false);
  attachFormatter(elBonus, false);
  attachFormatter(elAnnual, false);
  attachFormatter(elAge, false);
  attachFormatter(elInsured, true);

  var out = {
    period: elPeriod,
    sevGross: document.getElementById("r-sev-gross"),
    sevBadge: document.getElementById("r-sev-badge"),
    sevSub: document.getElementById("r-sev-sub"),
    avg: document.getElementById("r-avg"),
    days: document.getElementById("r-days"),
    years: document.getElementById("r-years"),
    pay3: document.getElementById("c-pay3"),
    yrded: document.getElementById("c-yrded"),
    conv: document.getElementById("c-conv"),
    convded: document.getElementById("c-convded"),
    taxbase: document.getElementById("c-taxbase"),
    tax: document.getElementById("c-tax"),
    localtax: document.getElementById("c-localtax"),
    net: document.getElementById("c-net"),
    wSev: document.getElementById("w-sev"),
    total: document.getElementById("r-total"),
    unempBadge: document.getElementById("r-unemp-badge"),
    unempSub: document.getElementById("r-unemp-sub"),
    daily: document.getElementById("r-daily"),
    paydays: document.getElementById("r-paydays"),
    monthly: document.getElementById("r-monthly"),
    fBase: document.getElementById("f-base"),
    fMin: document.getElementById("f-min"),
    fMax: document.getElementById("f-max")
  };

  function render() {
    var r = calc({
      start: elStart.value,
      end: elEnd.value,
      pay: num(elPay),
      bonus: num(elBonus),
      annual: num(elAnnual),
      age: num(elAge),
      insured: num(elInsured),
      hours: hours
    });

    if (r.error) {
      elPeriod.textContent = r.error;
      out.wSev.hidden = false;
      out.wSev.textContent = r.error;
      return;
    }

    var yy = Math.floor(r.serviceDays / 365);
    var mm = Math.floor((r.serviceDays % 365) / 30);
    elPeriod.textContent = "재직 " + fmt(r.serviceDays) + "일 (" + yy + "년 " + mm + "개월) · 3개월 임금기간 " + r.days3m + "일";

    out.avg.textContent = fmtWon(r.avgDaily);
    out.days.textContent = fmt(r.serviceDays) + "일";
    out.years.textContent = r.years.toFixed(2) + "년";

    out.sevGross.textContent = fmt(r.sevGross);
    out.pay3.textContent = fmtWon(r.threeMonthPay);
    out.yrded.textContent = negWon(r.yrDed);
    out.conv.textContent = fmtWon(r.convPay);
    out.convded.textContent = negWon(r.convDed);
    out.taxbase.textContent = fmtWon(r.taxBase);
    out.tax.textContent = negWon(r.tax);
    out.localtax.textContent = negWon(r.localTax);
    out.net.textContent = fmtWon(r.net);

    if (!r.eligible) {
      out.sevBadge.textContent = "1년 미만 — 법정 퇴직금 대상 아님";
      out.sevBadge.className = "r-badge danger";
      out.sevSub.textContent = "계속근로 1년 이상, 주 15시간 이상이어야 퇴직금이 발생합니다.";
      out.wSev.hidden = false;
      out.wSev.textContent = "재직일수가 365일 미만이라 퇴직금이 0원으로 계산했습니다. 회사 규정이나 근로계약에 별도 정한 금액이 있으면 다를 수 있습니다.";
    } else {
      var ratio = r.sevGross > 0 ? (r.tax + r.localTax) / r.sevGross * 100 : 0;
      if (r.tax + r.localTax === 0) {
        out.sevBadge.textContent = "퇴직소득세 0원 · 공제로 전액 면제";
      } else {
        out.sevBadge.textContent = "세금 " + fmtWon(r.tax + r.localTax) + " · 퇴직금의 " + ratio.toFixed(2) + "%";
      }
      out.sevBadge.className = "r-badge";
      out.sevSub.textContent = "세후 " + fmtWon(r.net) + " · IRP로 받으면 세금이 30% 줄어듭니다";
      out.wSev.hidden = true;
      out.wSev.textContent = "";
    }

    out.total.textContent = fmt(r.total);
    out.daily.textContent = fmtWon(r.daily);
    out.paydays.textContent = r.payDays + "일";
    out.monthly.textContent = fmtWon(r.daily * 30);
    out.fBase.textContent = fmtWon(r.baseDaily) + (r.avgDaily > UNEMP.baseCap ? " (상한 적용)" : "");
    out.fMin.textContent = fmtWon(r.minDaily) + " (" + hours + "시간)";
    out.fMax.textContent = fmtWon(UNEMP.dailyCap);

    var bandTxt = ["1년 미만", "1~3년", "3~5년", "5~10년", "10년 이상"][r.band];
    if (r.applied === "상한액") {
      out.unempBadge.textContent = "상한액 " + fmtWon(UNEMP.dailyCap) + " 적용";
      out.unempBadge.className = "r-badge warn";
    } else if (r.applied === "하한액") {
      out.unempBadge.textContent = "하한액 적용";
      out.unempBadge.className = "r-badge";
    } else {
      out.unempBadge.textContent = "평균임금의 60% 적용";
      out.unempBadge.className = "r-badge";
    }
    var ageTxt = num(elAge) >= 50 ? "50세 이상" : "50세 미만";
    out.unempSub.textContent =
      "1일 " + fmtWon(r.daily) + " × " + r.payDays + "일 · " + ageTxt + " · 가입 " + bandTxt;

    save();
  }

  /* ───────── 저장 ───────── */
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          start: elStart.value, end: elEnd.value,
          pay: elPay.value, bonus: elBonus.value, annual: elAnnual.value,
          age: elAge.value, insured: elInsured.value, hours: hours
        }));
      } catch (e) {}
    }, 350);
  }
  function restore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d.start) elStart.value = d.start;
      if (d.end) elEnd.value = d.end;
      if (d.pay) elPay.value = d.pay;
      if (d.bonus != null && d.bonus !== "") elBonus.value = d.bonus;
      if (d.annual != null && d.annual !== "") elAnnual.value = d.annual;
      if (d.age) elAge.value = d.age;
      if (d.insured) elInsured.value = d.insured;
      if (d.hours) hours = d.hours;
    } catch (e) {}
  }

  /* ───────── 이벤트 ───────── */
  [elStart, elEnd, elPay, elBonus, elAnnual, elAge, elInsured].forEach(function (el) {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-hours]"), function (b) {
    b.addEventListener("click", function () {
      hours = parseInt(b.dataset.hours, 10) || 8;
      Array.prototype.forEach.call(document.querySelectorAll("[data-hours]"), function (x) {
        x.classList.toggle("is-on", x === b);
      });
      render();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-pay]"), function (b) {
    b.addEventListener("click", function () {
      elPay.value = Number(b.dataset.pay).toLocaleString("ko-KR");
      render();
    });
  });

  restore();
  Array.prototype.forEach.call(document.querySelectorAll("[data-hours]"), function (x) {
    x.classList.toggle("is-on", (parseInt(x.dataset.hours, 10) || 8) === hours);
  });
  render();
})();
