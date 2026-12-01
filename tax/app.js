/* 자몽스튜디오 — 연말정산 · 월세 세액공제 계산기 (2026년 귀속) */
(function () {
  "use strict";

  /* ───────── 기준값 (2026년 귀속) ───────── */
  var RENT = {
    grossCap: 80000000,        // 총급여 8,000만 원 이하
    highRateCap: 55000000,     // 5,500만 원 이하 17%
    limit: 10000000,           // 연 1,000만 원 한도
    rateLow: 0.17,
    rateHigh: 0.15
  };
  var CARD = {
    thresholdRate: 0.25,       // 총급여의 25%
    credit: 0.15,
    debit: 0.30,
    local: 0.40
  };
  var INS_RATE = 0.0972;       // 4대보험 근로자 부담 추정 (국민연금 4.75 + 건강 3.595 + 요양 0.4726 + 고용 0.9)
  var PERSONAL = 1500000;

  /* ───────── 세율 ───────── */
  function laborDeduction(gross) {
    if (gross <= 5000000) return gross * 0.7;
    if (gross <= 15000000) return 3500000 + (gross - 5000000) * 0.4;
    if (gross <= 45000000) return 7500000 + (gross - 15000000) * 0.15;
    if (gross <= 100000000) return 12000000 + (gross - 45000000) * 0.05;
    return Math.min(20000000, 14750000 + (gross - 100000000) * 0.02);
  }
  function marginalRate(taxBase) {
    if (taxBase <= 14000000) return 0.06;
    if (taxBase <= 50000000) return 0.15;
    if (taxBase <= 88000000) return 0.24;
    if (taxBase <= 150000000) return 0.35;
    if (taxBase <= 300000000) return 0.38;
    if (taxBase <= 500000000) return 0.40;
    if (taxBase <= 1000000000) return 0.42;
    return 0.45;
  }

  /* ───────── 계산 코어 ───────── */
  function calcTax(p) {
    var gross = Math.max(0, p.gross || 0);
    var monthlyRent = Math.max(0, p.rent || 0);
    var months = Math.max(0, Math.min(12, Math.round(p.months || 0)));
    var house = p.house || "owner";
    var kids = Math.max(0, Math.min(9, Math.round(p.kids || 0)));

    /* 1) 월세 세액공제 */
    var annualRent = monthlyRent * months;
    var rentBase = Math.min(annualRent, RENT.limit);
    var rentRate = gross <= RENT.highRateCap ? RENT.rateLow : RENT.rateHigh;
    var rentEligible = true;
    var rentReason = "";
    if (gross > RENT.grossCap) {
      rentEligible = false;
      rentReason = "총급여가 8,000만 원을 넘어 월세 세액공제 대상이 아닙니다.";
    } else if (house === "no") {
      rentEligible = false;
      rentReason = "과세기간 종료일(12월 31일) 현재 무주택이어야 월세 세액공제를 받을 수 있습니다.";
    } else if (months === 0 || monthlyRent === 0) {
      rentEligible = false;
      rentReason = "낸 월세가 없으면 공제액도 없습니다.";
    }
    var rentCredit = rentEligible ? Math.floor(rentBase * rentRate) : 0;

    /* 2) 카드 소득공제 */
    var credit = Math.max(0, p.credit || 0);
    var debit = Math.max(0, p.debit || 0);
    var local = Math.max(0, p.local || 0);
    var threshold = gross * CARD.thresholdRate;
    var used = credit + debit + local;
    var cardDed = 0;
    var localDed = 0;

    if (used > threshold && threshold > 0) {
      // 25% 문턱은 공제율이 낮은 사용분부터 채운다 (신용 → 체크·현금 → 전통시장·대중교통)
      var remain = threshold;
      var useC = Math.min(credit, remain); remain -= useC;
      var useD = Math.min(debit, remain); remain -= useD;
      var useL = Math.min(local, remain); remain -= useL;

      var cPart = Math.max(0, credit - useC);
      var dPart = Math.max(0, debit - useD);
      var lPart = Math.max(0, local - useL);

      var raw = cPart * CARD.credit + dPart * CARD.debit + lPart * CARD.local;
      localDed = lPart * CARD.local;

      var basicLimit = gross <= 70000000
        ? (kids >= 2 ? 4000000 : kids === 1 ? 3500000 : 3000000)
        : (kids >= 2 ? 3000000 : kids === 1 ? 2750000 : 2500000);
      var extraCap = gross <= 70000000 ? 3000000 : 2000000;

      cardDed = raw <= basicLimit
        ? raw
        : basicLimit + Math.min(raw - basicLimit, localDed, extraCap);
    }

    /* 3) 절세 효과 */
    var taxBase = Math.max(0, gross - laborDeduction(gross) - PERSONAL - gross * INS_RATE);
    var rate = marginalRate(taxBase);
    var cardSave = Math.round(cardDed * rate * 1.1);  // 지방소득세 10% 포함

    return {
      gross: gross,
      rentBase: rentBase,
      annualRent: annualRent,
      rentRate: rentRate,
      rentEligible: rentEligible,
      rentReason: rentReason,
      rentCredit: rentCredit,
      threshold: threshold,
      used: used,
      cardDed: Math.round(cardDed),
      cardSave: cardSave,
      marginal: rate,
      taxBase: taxBase,
      total: rentCredit + Math.round(cardDed * rate),
      totalWithLocal: rentCredit + cardSave
    };
  }

  window.ZamongTax = { calcTax: calcTax };

  /* ───────── 포맷 · 입력 ───────── */
  function fmt(n) {
    if (!isFinite(n)) return "—";
    return Math.round(n).toLocaleString("ko-KR");
  }
  function fmtWon(n) { return fmt(n) + "원"; }
  function num(el) {
    if (!el) return 0;
    var v = String(el.value).replace(/[^\d.]/g, "");
    var f = parseFloat(v);
    return isFinite(f) ? f : 0;
  }
  function attachFormatter(el) {
    el.addEventListener("input", function () {
      var raw = el.value;
      var caret = el.selectionStart || 0;
      var digitsBefore = (raw.slice(0, caret).match(/\d/g) || []).length;
      var cleaned = raw.replace(/[^\d]/g, "");
      var head = cleaned.replace(/^0+(?=\d)/, "");
      el.value = head ? Number(head).toLocaleString("ko-KR") : (/^0/.test(head) ? "0" : "");
      var count = 0, pos = 0;
      for (; pos < el.value.length; pos++) {
        if (/\d/.test(el.value[pos])) count++;
        if (count >= digitsBefore) { pos++; break; }
      }
      try { el.setSelectionRange(pos, pos); } catch (e) {}
    });
  }

  /* ───────── 상태 ───────── */
  var KEY = "zamong_tax_v1";
  var state = { house: "owner", kids: 0 };

  var elGross = document.getElementById("t-gross");
  var elRent = document.getElementById("t-rent");
  var elMonths = document.getElementById("t-months");
  var elCredit = document.getElementById("t-credit");
  var elDebit = document.getElementById("t-debit");
  var elLocal = document.getElementById("t-local");

  [elGross, elRent, elCredit, elDebit, elLocal].forEach(attachFormatter);

  var out = {
    total: document.getElementById("r-total"),
    badge: document.getElementById("r-badge"),
    sub: document.getElementById("r-sub"),
    rate: document.getElementById("r-rate"),
    rentbase: document.getElementById("r-rentbase"),
    marginal: document.getElementById("r-marginal"),
    rent: document.getElementById("c-rent"),
    cardded: document.getElementById("c-cardded"),
    cardsave: document.getElementById("c-cardsave"),
    sum: document.getElementById("c-sum"),
    threshold: document.getElementById("f-threshold"),
    limit: document.getElementById("f-limit"),
    used: document.getElementById("f-used"),
    warn: document.getElementById("w-warn")
  };

  function render() {
    var r = calcTax({
      gross: num(elGross),
      rent: num(elRent),
      months: num(elMonths),
      house: state.house,
      kids: state.kids,
      credit: num(elCredit),
      debit: num(elDebit),
      local: num(elLocal)
    });

    out.total.textContent = fmt(r.totalWithLocal);
    out.rate.textContent = r.rentEligible ? Math.round(r.rentRate * 100) + "%" : "—";
    out.rentbase.textContent = r.rentEligible ? fmtWon(r.rentBase) : "—";
    out.marginal.textContent = Math.round(r.marginal * 100) + "%";

    out.rent.textContent = fmtWon(r.rentCredit);
    out.cardded.textContent = fmtWon(r.cardDed);
    out.cardsave.textContent = fmtWon(r.cardSave);
    out.sum.textContent = fmtWon(r.totalWithLocal);

    out.threshold.textContent = fmtWon(r.threshold);
    out.used.textContent = fmtWon(r.used);

    var kidsTxt = state.kids >= 2 ? "2명 이상" : state.kids === 1 ? "1명" : "없음";
    var basicLimit = r.gross <= 70000000
      ? (state.kids >= 2 ? 4000000 : state.kids === 1 ? 3500000 : 3000000)
      : (state.kids >= 2 ? 3000000 : state.kids === 1 ? 2750000 : 2500000);
    out.limit.textContent = fmtWon(basicLimit) + (state.kids > 0 ? " (자녀 " + kidsTxt + ")" : "");

    // 배지
    if (!r.rentEligible) {
      out.badge.textContent = "월세 세액공제 대상 아님";
      out.badge.className = "r-badge danger";
    } else if (r.rentRate === RENT.rateLow) {
      out.badge.textContent = "월세 17% 구간 · 최대 170만 원";
      out.badge.className = "r-badge";
    } else {
      out.badge.textContent = "월세 15% 구간 · 최대 150만 원";
      out.badge.className = "r-badge warn";
    }

    out.sub.textContent =
      "월세 세액공제 " + fmtWon(r.rentCredit) + " + 카드 소득공제 절세 " + fmtWon(r.cardSave);

    // 경고 · 안내
    var notes = [];
    if (!r.rentEligible && r.rentReason) notes.push(r.rentReason);
    if (r.rentEligible && state.house === "member") {
      notes.push("세대원으로 넣었습니다. 세대주가 그 집 월세·주택자금 공제를 받으면 세대원은 공제받을 수 없습니다.");
    }
    if (r.annualRent > RENT.limit) {
      notes.push("올해 낸 월세 " + fmtWon(r.annualRent) + " 중 " + fmtWon(RENT.limit) + "까지만 공제 대상입니다.");
    }
    if (r.gross > 0 && r.used <= r.threshold) {
      notes.push("카드·현금영수증 사용액이 총급여의 25%(" + fmtWon(r.threshold) + ")를 넘지 않아 카드 소득공제는 0원입니다.");
    }
    if (r.cardDed > 0 && r.cardDed >= (r.gross <= 70000000 ? 3000000 : 2500000)) {
      notes.push("카드 소득공제가 한도에 걸렸습니다. 한도를 넘는 전통시장·대중교통 사용분은 별도 한도로 추가 인정됩니다.");
    }
    if (notes.length) {
      out.warn.hidden = false;
      out.warn.textContent = notes.join(" ");
    } else {
      out.warn.hidden = true;
      out.warn.textContent = "";
    }

    save();
  }

  /* ───────── 저장 ───────── */
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          gross: elGross.value, rent: elRent.value, months: elMonths.value,
          credit: elCredit.value, debit: elDebit.value, local: elLocal.value,
          house: state.house, kids: state.kids
        }));
      } catch (e) {}
    }, 350);
  }
  function restore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d.gross) elGross.value = d.gross;
      if (d.rent) elRent.value = d.rent;
      if (d.months) elMonths.value = d.months;
      if (d.credit) elCredit.value = d.credit;
      if (d.debit) elDebit.value = d.debit;
      if (d.local) elLocal.value = d.local;
      if (d.house) state.house = d.house;
      if (d.kids != null) state.kids = d.kids;
    } catch (e) {}
  }

  /* ───────── 이벤트 ───────── */
  [elGross, elRent, elMonths, elCredit, elDebit, elLocal].forEach(function (el) {
    el.addEventListener("input", render);
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-house]"), function (b) {
    b.addEventListener("click", function () {
      state.house = b.dataset.house;
      Array.prototype.forEach.call(document.querySelectorAll("[data-house]"), function (x) {
        x.classList.toggle("is-on", x === b);
      });
      render();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-kids]"), function (b) {
    b.addEventListener("click", function () {
      state.kids = parseInt(b.dataset.kids, 10) || 0;
      Array.prototype.forEach.call(document.querySelectorAll("[data-kids]"), function (x) {
        x.classList.toggle("is-on", x === b);
      });
      render();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-gross]"), function (b) {
    b.addEventListener("click", function () {
      elGross.value = Number(b.dataset.gross).toLocaleString("ko-KR");
      render();
      elGross.focus();
    });
  });

  restore();
  // 복원한 상태를 버튼 표시에 반영
  Array.prototype.forEach.call(document.querySelectorAll("[data-house]"), function (x) {
    x.classList.toggle("is-on", x.dataset.house === state.house);
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-kids]"), function (x) {
    x.classList.toggle("is-on", (parseInt(x.dataset.kids, 10) || 0) === state.kids);
  });
  render();
})();
