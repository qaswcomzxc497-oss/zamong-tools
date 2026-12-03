/* 자몽스튜디오 — Korea Part-Time Pay & Visa Guide (2026–2027) */
(function () {
  "use strict";

  /* ───────── 기준값 ───────── */
  var YEARS = {
    2026: {
      min: 10320,
      monthlyMin: 2156880,   // 209시간 기준 고시 월 환산액
      // 근로자 부담: 국민연금 4.75 + 건강 3.595 + 장기요양 0.472 + 고용 0.9
      pension: 0.0475,
      health: 0.03595,
      care: 0.1314,          // 건강보험료의 13.14%
      employment: 0.009,
      label: "2026"
    },
    2027: {
      min: 10700,
      monthlyMin: 2236300,
      pension: 0.05,
      health: 0.03595,
      care: 0.1314,
      employment: 0.009,
      label: "2027"
    }
  };
  var WEEKS = 4.3452;        // 365 / 12 / 7
  var HOURS_15 = 15;

  var state = {
    year: 2026,
    rate: 10320,
    hours: 20,
    tax: "employee"
  };

  /* ───────── utils ───────── */
  function num(v) {
    var n = String(v == null ? "" : v).replace(/[^0-9.]/g, "");
    if (n === "") return 0;
    var f = parseFloat(n);
    return isFinite(f) ? f : 0;
  }
  function won(n) {
    n = Math.round(n || 0);
    var s = Math.abs(n).toLocaleString("en-US");
    return (n < 0 ? "-" : "") + s + "원";
  }
  function wonShort(n) {
    n = Math.round(n || 0);
    return "₩" + Math.abs(n).toLocaleString("en-US");
  }
  function el(id) { return document.getElementById(id); }
  function insuranceRate(y) {
    var c = YEARS[y];
    return c.pension + c.health + c.health * c.care + c.employment;
  }

  /* ───────── 핵심 계산 ───────── */
  function calc(p) {
    var y = YEARS[p.year] || YEARS[2026];
    var rate = Math.max(0, p.rate || 0);
    var weekly = Math.max(0, Math.min(60, p.hours || 0));

    var eligible = weekly >= HOURS_15;
    var holidayHours = eligible ? Math.min(weekly / 5, 8) : 0;   // 별표2: 주40h 비례, 8h 상한

    var baseHours = Math.round(weekly * WEEKS);
    var totalHours = Math.round((weekly + holidayHours) * WEEKS);
    if (totalHours < baseHours) totalHours = baseHours;
    var holHours = totalHours - baseHours;

    var basePay = baseHours * rate;
    var holidayPay = holHours * rate;
    var gross = basePay + holidayPay;

    var monthlyContractHours = weekly * WEEKS;

    var insurance = 0;
    var tax = 0;
    var insLabel = "";
    if (p.tax === "employee") {
      if (monthlyContractHours >= 60) {
        insurance = gross * insuranceRate(p.year);
        insLabel = "4대보험 " + (insuranceRate(p.year) * 100).toFixed(2) + "%";
      } else {
        insurance = gross * y.employment;   // 15h 미만: 고용보험만(3개월 이상 가정)
        insLabel = "고용보험 0.90% (국민·건강 제외)";
      }
      tax = 0; // 근로소득 간이세액: 대부분 0원, 연말정산에서 정산
    } else if (p.tax === "p33") {
      tax = gross * 0.033;
      insLabel = "3.3% (소득세 3% + 지방 0.3%)";
    } else {
      insLabel = "없음";
    }

    var net = gross - insurance - tax;
    var severance = eligible ? (gross * 3 / 91.25) * 30 * (365 / 365) : 0;

    return {
      year: p.year,
      min: y.min,
      weekly: weekly,
      eligible: eligible,
      holidayHours: holidayHours,
      baseHours: baseHours,
      totalHours: totalHours,
      holHours: holHours,
      basePay: basePay,
      holidayPay: holidayPay,
      gross: gross,
      insurance: insurance,
      tax: tax,
      insLabel: insLabel,
      net: net,
      monthlyContractHours: monthlyContractHours,
      severance: severance,
      belowMin: rate > 0 && rate < y.min
    };
  }

  /* ───────── 렌더 ───────── */
  function render() {
    var r = calc(state);

    el("r-net").textContent = Math.round(r.net).toLocaleString("en-US");
    el("r-sub").textContent = "Gross " + wonShort(r.gross) + " · weekly holiday " + wonShort(r.holidayPay) + " included";
    el("r-holiday").textContent = wonShort(r.holidayPay);
    el("r-phours").textContent = r.totalHours + " h";
    el("r-deduct").textContent = wonShort(r.insurance + r.tax);

    el("c-base").textContent = won(r.basePay);
    el("c-holiday").textContent = won(r.holidayPay);
    el("c-gross").textContent = won(r.gross);
    el("c-ins").textContent = won(-r.insurance);
    el("c-tax").textContent = state.tax === "employee" ? "0원 (연말정산)" : won(-r.tax);
    el("c-net").textContent = won(r.net);

    /* 공제 행: 모드에 따라 보여줄 행을 정한다 */
    var rowIns = el("row-ins");
    var rowTax = el("row-tax");
    if (state.tax === "employee") {
      rowIns.hidden = false;
      rowTax.hidden = false;
      el("l-deduct").textContent = r.insLabel;
      el("l-tax").textContent = "Income tax (근로소득세)";
    } else if (state.tax === "p33") {
      rowIns.hidden = true;
      rowTax.hidden = false;
      el("l-tax").textContent = "3.3% tax (소득세 3% + 지방 0.3%)";
    } else {
      rowIns.hidden = true;
      rowTax.hidden = true;
    }

    el("y-gross").textContent = won(r.gross * 12);
    el("y-net").textContent = won(r.net * 12);
    el("y-sev").textContent = won(r.severance);

    el("f-min").textContent = r.belowMin ? "BELOW MINIMUM" : (state.rate === r.min ? "At minimum" : "OK");
    el("f-holhours").textContent = r.holidayHours ? r.holidayHours.toFixed(1) + " h / week" : "0 h";
    el("f-mhours").textContent = Math.round(r.monthlyContractHours) + " h";

    var badge = el("r-badge");
    if (!state.hours) {
      badge.className = "r-badge";
      badge.textContent = "Enter your hours";
    } else if (!r.eligible) {
      badge.className = "r-badge warn";
      badge.textContent = "Under 15 h: no weekly holiday pay, no severance";
    } else {
      badge.className = "r-badge";
      badge.textContent = "Includes 주휴수당 · severance builds from month 1";
    }

    /* 경고 */
    var w = el("w-pay");
    var msg = [];
    if (r.belowMin) {
      msg.push("Your hourly wage is below the " + YEARS[state.year].label + " minimum wage of " + YEARS[state.year].min.toLocaleString("en-US") + "원. Paying less is illegal — call 1350.");
    }
    if (!r.eligible && state.hours > 0) {
      msg.push("At " + state.hours + " contracted hours a week you do not qualify for 주휴수당 or 퇴직금. The legal line is 15 hours (4-week average, contracted hours).");
    }
    if (state.tax === "p33") {
      msg.push("3.3% is withholding for business income. If you signed a 근로계약서 and work set hours, you are an employee: 4대보험 should apply instead. Ask 1350.");
    }
    if (state.tax === "employee" && r.monthlyContractHours > 0 && r.monthlyContractHours < 60) {
      msg.push("Under 60 contracted hours a month, pension and health insurance are normally not applied; only employment insurance may apply after 3 months.");
    }
    if (state.hours > 40) {
      msg.push("Hours above 40 a week are overtime and carry a 50% premium — this calculator counts them at the normal rate.");
    }
    if (msg.length) {
      w.hidden = false;
      w.textContent = msg.join(" ");
    } else {
      w.hidden = true;
      w.textContent = "";
    }

    el("n-pay").innerHTML = state.tax === "employee"
      ? "Income tax on part-time wages is usually 0원 during the year and settled at 연말정산; it is shown as 0 here. Severance assumes one full year at the same pay and hours, with no bonus or unpaid leave."
      : "Deduction is the full 3.3% on gross pay; no 4대보험 is deducted in this mode. Severance assumes one full year at the same pay and hours.";
  }

  /* ───────── 입력 바인딩 ───────── */
  function setYear(y) {
    state.year = y;
    document.querySelectorAll("[data-year]").forEach(function (b) {
      b.classList.toggle("is-on", Number(b.dataset.year) === y);
    });
    var chip = el("chip-min");
    if (chip) chip.textContent = "Minimum " + YEARS[y].min.toLocaleString("en-US");
  }
  function setTax(t) {
    state.tax = t;
    document.querySelectorAll("[data-tax]").forEach(function (b) {
      b.classList.toggle("is-on", b.dataset.tax === t);
    });
  }

  function bind() {
    var rateInput = el("p-rate");
    var hoursInput = el("p-hours");

    rateInput.value = state.rate.toLocaleString("en-US");
    hoursInput.value = state.hours;

    rateInput.addEventListener("input", function () {
      var raw = num(rateInput.value);
      state.rate = raw;
      render();
      save();
    });
    rateInput.addEventListener("blur", function () {
      rateInput.value = Math.round(state.rate).toLocaleString("en-US");
      render();
      save();
    });

    hoursInput.addEventListener("input", function () {
      state.hours = Math.max(0, Math.min(60, num(hoursInput.value)));
      render();
      save();
    });
    hoursInput.addEventListener("blur", function () {
      hoursInput.value = state.hours;
      render();
      save();
    });

    document.querySelectorAll("[data-year]").forEach(function (b) {
      b.addEventListener("click", function () {
        setYear(Number(b.dataset.year));
        // 연도를 바꾸면 최저시급 칩과, 최저시급을 쓰던 경우 입력값을 함께 맞춘다
        var prevMin = YEARS[state.year === 2026 ? 2027 : 2026].min;
        if (state.rate === prevMin) {
          state.rate = YEARS[state.year].min;
          rateInput.value = state.rate.toLocaleString("en-US");
        }
        render();
        save();
      });
    });

    document.querySelectorAll("[data-tax]").forEach(function (b) {
      b.addEventListener("click", function () {
        setTax(b.dataset.tax);
        render();
        save();
      });
    });

    document.querySelectorAll("[data-rate]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.rate = Number(b.dataset.rate);
        rateInput.value = state.rate.toLocaleString("en-US");
        render();
        save();
      });
    });

    var chipMin = el("chip-min");
    chipMin.addEventListener("click", function () {
      state.rate = YEARS[state.year].min;
      rateInput.value = state.rate.toLocaleString("en-US");
      render();
      save();
    });

    document.querySelectorAll("[data-hours]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.hours = Number(b.dataset.hours);
        hoursInput.value = state.hours;
        render();
        save();
      });
    });

    /* 탭 */
    document.querySelectorAll(".tab").forEach(function (t) {
      t.addEventListener("click", function () {
        document.querySelectorAll(".tab").forEach(function (x) {
          var on = x === t;
          x.classList.toggle("is-on", on);
          x.setAttribute("aria-selected", on ? "true" : "false");
        });
        document.querySelectorAll(".panel").forEach(function (p) {
          var on = p.id === "panel-" + t.dataset.panel;
          p.hidden = !on;
          p.classList.toggle("is-on", on);
          if (on) p.scrollIntoView({ block: "start", behavior: "smooth" });
        });
      });
    });

    /* 비자 선택 */
    document.querySelectorAll(".visa-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".visa-btn").forEach(function (x) {
          x.classList.toggle("is-on", x === b);
        });
        document.querySelectorAll(".visa-box").forEach(function (box) {
          box.hidden = box.dataset.visa !== b.dataset.visa;
        });
        save();
      });
    });

    /* 체크리스트 */
    document.querySelectorAll("[data-chk]").forEach(function (c) {
      c.checked = localStorage.getItem("zamong-parttime-chk-" + c.dataset.chk) === "1";
      c.closest(".chk").classList.toggle("on", c.checked);
      c.addEventListener("change", function () {
        c.closest(".chk").classList.toggle("on", c.checked);
        localStorage.setItem("zamong-parttime-chk-" + c.dataset.chk, c.checked ? "1" : "0");
      });
    });
  }

  /* ───────── 저장/복원 ───────── */
  function save() {
    try {
      var on = document.querySelector(".visa-btn.is-on");
      localStorage.setItem("zamong-parttime", JSON.stringify({
        year: state.year, rate: state.rate, hours: state.hours, tax: state.tax,
        visa: on ? on.dataset.visa : "d2"
      }));
    } catch (e) {}
  }
  function restore() {
    try {
      var raw = localStorage.getItem("zamong-parttime");
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s && YEARS[s.year]) state.year = s.year;
      if (s && typeof s.rate === "number") state.rate = s.rate;
      if (s && typeof s.hours === "number") state.hours = s.hours;
      if (s && ["employee", "p33", "none"].indexOf(s.tax) >= 0) state.tax = s.tax;
      if (s && s.visa) {
        var btn = document.querySelector('.visa-btn[data-visa="' + s.visa + '"]');
        if (btn) {
          document.querySelectorAll(".visa-btn").forEach(function (x) { x.classList.toggle("is-on", x === btn); });
          document.querySelectorAll(".visa-box").forEach(function (box) { box.hidden = box.dataset.visa !== s.visa; });
        }
      }
    } catch (e) {}
  }

  document.addEventListener("DOMContentLoaded", function () {
    restore();
    setYear(state.year);
    setTax(state.tax);
    bind();
    render();
  });

  window.ZamongPartTime = { calc: calc, YEARS: YEARS, insuranceRate: insuranceRate };
})();
