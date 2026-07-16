/* =========================================================
   Core: data access, routing, shared UI helpers
   ========================================================= */
(function () {
  "use strict";

  const WORDS = (window.VOCAB_WORDS || []).map((w, i) => ({ id: i, ...w }));
  const GROUPS = window.VOCAB_GROUPS || [];

  // ---- Utilities ---------------------------------------------------------
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function sample(arr, n) {
    return shuffle(arr).slice(0, n);
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function wordsInGroups(groupSet) {
    if (!groupSet || groupSet.size === 0) return WORDS.slice();
    return WORDS.filter((w) => groupSet.has(w.group));
  }

  function withSynonyms(list) {
    return list.filter((w) => w.synonyms && w.synonyms.length > 0);
  }

  function cap(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  // ---- Router ------------------------------------------------------------
  const routes = {};
  let current = null;

  function registerRoute(name, renderFn) {
    routes[name] = renderFn;
  }

  function navigate(name, params) {
    if (!routes[name]) name = "dashboard";
    current = name;
    if (typeof Quiz !== "undefined" && Quiz.teardown) Quiz.teardown();
    const app = document.getElementById("app");
    app.innerHTML = "";
    const node = routes[name](params || {});
    app.appendChild(node);
    window.scrollTo({ top: 0, behavior: "smooth" });
    updateNav();
  }

  const NAV = [
    { route: "dashboard", label: "Dashboard" },
    { route: "flashcards", label: "Flashcards" },
    { route: "practice", label: "Random Practice" },
    { route: "reverse", label: "Reverse" },
    { route: "quiz-synonym", label: "Synonym Quiz" },
    { route: "quiz-word", label: "Word Quiz" },
  ];

  function updateNav() {
    const nav = document.getElementById("topnav");
    if (!nav.dataset.built) {
      nav.innerHTML = NAV.map(
        (n) => `<button data-route="${n.route}">${n.label}</button>`
      ).join("");
      nav.dataset.built = "1";
      nav.querySelectorAll("button").forEach((b) =>
        b.addEventListener("click", () => navigate(b.dataset.route))
      );
    }
    nav.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset.route === current);
    });
  }

  // ---- DOM helper: build node from HTML string ---------------------------
  function h(html) {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  // ---- Group selector component -----------------------------------------
  // Renders group chips into a container; keeps `selected` Set in sync.
  function buildGroupPicker(selected, opts) {
    opts = opts || {};
    const wrap = h(`<div class="field">
      <label>Word Groups <span class="hint">${opts.hint || "pick one or more"}</span></label>
      <div class="selectall-row">
        <button type="button" class="chip chip-mini" data-act="all">Select all</button>
        <button type="button" class="chip chip-mini" data-act="none">Clear</button>
        <span class="tiny" data-count></span>
      </div>
      <div class="chips" data-chips></div>
    </div>`);
    const chipWrap = wrap.querySelector("[data-chips]");
    const countEl = wrap.querySelector("[data-count]");

    function refreshCount() {
      const n = wordsInGroups(selected).length;
      countEl.textContent = `${selected.size || GROUPS.length} group${
        (selected.size || GROUPS.length) > 1 ? "s" : ""
      } · ${n} words available`;
      if (opts.onChange) opts.onChange();
    }

    GROUPS.forEach((g) => {
      const chip = h(`<button type="button" class="chip">Group ${g}</button>`);
      if (selected.has(g)) chip.classList.add("on");
      chip.addEventListener("click", () => {
        if (selected.has(g)) selected.delete(g);
        else selected.add(g);
        chip.classList.toggle("on");
        refreshCount();
      });
      chipWrap.appendChild(chip);
    });

    wrap.querySelector('[data-act="all"]').addEventListener("click", () => {
      GROUPS.forEach((g) => selected.add(g));
      chipWrap.querySelectorAll(".chip").forEach((c) => c.classList.add("on"));
      refreshCount();
    });
    wrap.querySelector('[data-act="none"]').addEventListener("click", () => {
      selected.clear();
      chipWrap.querySelectorAll(".chip").forEach((c) => c.classList.remove("on"));
      refreshCount();
    });

    refreshCount();
    return wrap;
  }

  // ---- Stepper component -------------------------------------------------
  function buildStepper(value, min, max) {
    const node = h(`<div class="stepper">
      <button type="button" data-act="dec">&minus;</button>
      <input type="number" value="${value}" min="${min}" max="${max}" />
      <button type="button" data-act="inc">+</button>
    </div>`);
    const input = node.querySelector("input");
    const clamp = () => {
      let v = parseInt(input.value, 10);
      if (isNaN(v)) v = min;
      v = Math.max(min, Math.min(max, v));
      input.value = v;
    };
    node.querySelector('[data-act="dec"]').addEventListener("click", () => {
      input.value = parseInt(input.value, 10) - 1;
      clamp();
    });
    node.querySelector('[data-act="inc"]').addEventListener("click", () => {
      input.value = parseInt(input.value, 10) + 1;
      clamp();
    });
    input.addEventListener("change", clamp);
    node.getValue = () => parseInt(input.value, 10);
    node.setMax = (m) => {
      input.max = m;
      clamp();
    };
    return node;
  }

  // ---- Toast -------------------------------------------------------------
  let toastEl = null;
  let toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = h('<div class="toast glass"></div>');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  // ---- Public API --------------------------------------------------------
  window.App = {
    WORDS,
    GROUPS,
    shuffle,
    sample,
    esc,
    cap,
    wordsInGroups,
    withSynonyms,
    registerRoute,
    navigate,
    h,
    buildGroupPicker,
    buildStepper,
    toast,
  };
})();
