/* =========================================================
   App bootstrap + Dashboard
   ========================================================= */
(function () {
  "use strict";
  const A = window.App;

  const MODES = [
    {
      route: "flashcards",
      num: "01",
      icon: "🗂️",
      title: "Vocabulary Flashcards",
      desc: "Study a group card by card. Mark each word as known or forgotten, then review only the ones you missed before the next group.",
    },
    {
      route: "practice",
      num: "02",
      icon: "🎲",
      title: "Random Practice",
      desc: "Deal a random set — e.g. 30 cards from Groups 2, 15 & 25 — to test recall across groups. Fresh cards every run.",
    },
    {
      route: "reverse",
      num: "03",
      icon: "🔄",
      title: "Reverse Practice",
      desc: "Same drill, flipped: read the meaning first, then recall the word and its synonyms. Train both directions.",
    },
    {
      route: "quiz-synonym",
      num: "04",
      icon: "🎯",
      title: "Synonym Challenge",
      desc: "The real test. See a word, pick the correct synonyms from 6 options. Set difficulty & question count, beat the 30s timer.",
    },
    {
      route: "quiz-word",
      num: "05",
      icon: "🧠",
      title: "Word Challenge",
      desc: "Flip the test: read a meaning and choose the matching word(s) from 6 options. Timed, scored, with full review.",
    },
  ];

  function dashboard() {
    const view = A.h('<div class="view"></div>');
    const wordCount = A.WORDS.length;
    const groupCount = A.GROUPS.length;
    const synCount = A.withSynonyms(A.WORDS).length;
    const exCount = A.WORDS.filter((w) => w.example).length;

    view.innerHTML = `
      <section class="hero glass">
        <div class="eyebrow">GRE Vocabulary Trainer</div>
        <h1>Master GRE words<br><span class="hl">with focused, active recall.</span></h1>
        <p>A complete offline trainer built on the GregMat word groups — learn with flashcards, drill randomly across groups, then test yourself with timed synonym and definition challenges.</p>
        <div class="hero-stats">
          <div class="stat"><b>${wordCount}</b><span>Words</span></div>
          <div class="stat"><b>${groupCount}</b><span>Groups</span></div>
          <div class="stat"><b>${synCount}</b><span>With synonyms</span></div>
          <div class="stat"><b>${exCount}</b><span>With examples</span></div>
        </div>
      </section>
      <div class="grid" data-grid></div>`;

    const grid = view.querySelector("[data-grid]");
    MODES.forEach((m) => {
      const card = A.h(`<button class="mode-card glass" type="button">
        <div class="mode-num">SECTION ${m.num}</div>
        <div class="mode-icon">${m.icon}</div>
        <h3>${m.title}</h3>
        <p>${m.desc}</p>
        <span class="mode-go">Open
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </span>
      </button>`);
      card.addEventListener("click", () => A.navigate(m.route));
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", e.clientX - r.left + "px");
        card.style.setProperty("--my", e.clientY - r.top + "px");
      });
      grid.appendChild(card);
    });

    return view;
  }

  A.registerRoute("dashboard", dashboard);

  // ---- Boot --------------------------------------------------------------
  function boot() {
    const meta = document.getElementById("datasetMeta");
    if (!A.WORDS.length) {
      meta.textContent = "⚠ dataset failed to load";
      document.getElementById("app").innerHTML =
        '<div class="empty-note">Could not load vocabulary data (js/data.js).</div>';
      return;
    }
    meta.textContent = `${A.WORDS.length} words · ${A.GROUPS.length} groups`;

    // Brand click -> dashboard
    document.querySelector(".brand").addEventListener("click", () =>
      A.navigate("dashboard")
    );

    A.navigate("dashboard");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
