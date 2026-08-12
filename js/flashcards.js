/* =========================================================
   Flashcards — Section 1 (Learn), 2 (Random Practice), 3 (Reverse)
   ========================================================= */
(function () {
  "use strict";
  const A = window.App;

  // ---- Shared flashcard session engine ----------------------------------
  // opts: { title, subtitle, cards, front: 'word'|'meaning', backRoute, canReshuffle }
  function runSession(opts) {
    const view = A.h('<div class="view"></div>');
    let cards = opts.cards.slice();
    let idx = 0;
    let flipped = false;

    view.innerHTML = `
      <button class="back-link" data-back>&larr; Back to setup</button>
      <div class="session-bar">
        <span class="title">${A.esc(opts.title)}</span>
        <span class="spacer"></span>
        <div class="progress"><i data-bar></i></div>
        <span class="counter" data-counter></span>
      </div>
      <div class="flash-stage">
        <div class="flashcard" data-card></div>
      </div>
      <div class="flash-nav">
        <button class="icon-btn" data-prev title="Previous">&larr;</button>
        <button class="btn primary big" data-flip>Reveal</button>
        <button class="icon-btn" data-next title="Next">&rarr;</button>
      </div>
      <div class="btn-row" style="justify-content:center;margin-top:22px">
        <button class="btn ghost" data-shuffle>&#8646; Shuffle</button>
        <button class="btn ghost" data-restart>&#8635; Restart</button>
      </div>`;

    const cardEl = view.querySelector("[data-card]");
    const bar = view.querySelector("[data-bar]");
    const counter = view.querySelector("[data-counter]");
    const flipBtn = view.querySelector("[data-flip]");

    function faceMarkup() {
      const c = cards[idx];
      const synChips = (c.synonyms || []).length
        ? `<div class="flash-syn"><span class="lbl">Synonyms</span>${c.synonyms
            .map((s) => `<span>${A.esc(s)}</span>`)
            .join("")}</div>`
        : `<div class="flash-syn"><span class="lbl">Synonyms</span><span>&mdash; none listed &mdash;</span></div>`;
      const exampleBlock = c.example
        ? `<div class="flash-example"><span class="lbl">Example</span><p>${A.esc(
            c.example
          )}</p></div>`
        : "";
      const hookParts = Array.isArray(c.hook)
        ? c.hook.filter(Boolean)
        : c.hook
        ? [c.hook]
        : [];
      const hookBlock = hookParts.length
        ? `<div class="flash-hook"><span class="lbl">Memory hook${
            hookParts.length > 1 ? "s" : ""
          }</span>${hookParts
            .map(
              (h, i) =>
                `<p>${
                  hookParts.length > 1
                    ? `<span class="n">${i + 1}</span>`
                    : ""
                }${A.esc(h)}</p>`
            )
            .join("")}</div>`
        : "";

      if (opts.front === "word") {
        return `
          <div class="flash-face front">
            <span class="flash-tag">Group ${c.group}</span>
            <span class="flash-side">Word</span>
            <div class="flash-word">${A.esc(c.word)}</div>
            <div class="flash-hint">Tap the card to reveal the meaning</div>
          </div>
          <div class="flash-face back">
            <span class="flash-tag">Group ${c.group} &middot; ${A.esc(c.word)}</span>
            <span class="flash-side">Meaning</span>
            <div class="flash-meaning">${A.esc(c.meaning)}</div>
            ${hookBlock}
            ${exampleBlock}
            ${synChips}
          </div>`;
      }
      // front === 'meaning'
      return `
        <div class="flash-face front">
          <span class="flash-tag">Group ${c.group}</span>
          <span class="flash-side">Meaning</span>
          <div class="flash-meaning">${A.esc(c.meaning)}</div>
          <div class="flash-hint">Tap the card to reveal the word</div>
        </div>
        <div class="flash-face back">
          <span class="flash-tag">Group ${c.group}</span>
          <span class="flash-side">Word</span>
          <div class="flash-word">${A.esc(cards[idx].word)}</div>
          ${hookBlock}
          ${exampleBlock}
          ${synChips}
        </div>`;
    }

    function measureFaceHeight(face) {
      // Faces are absolutely stretched; clone at natural height to measure real content.
      const clone = face.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      clone.style.position = "absolute";
      clone.style.left = "0";
      clone.style.top = "0";
      clone.style.right = "auto";
      clone.style.bottom = "auto";
      clone.style.inset = "auto";
      clone.style.width = cardEl.clientWidth + "px";
      clone.style.height = "auto";
      clone.style.maxHeight = "none";
      clone.style.minHeight = "0";
      clone.style.visibility = "hidden";
      clone.style.pointerEvents = "none";
      clone.style.transform = "none";
      clone.style.overflow = "visible";
      cardEl.appendChild(clone);
      const h = clone.offsetHeight;
      clone.remove();
      return h;
    }

    function syncCardHeight() {
      const faces = cardEl.querySelectorAll(".flash-face");
      let contentH = 0;
      faces.forEach((face) => {
        contentH = Math.max(contentH, measureFaceHeight(face));
      });
      // Compact default floor; grow only when content needs it.
      const floor = 260;
      // Keep the card on-screen under the session chrome + nav buttons.
      const maxH = Math.max(floor, Math.floor(window.innerHeight * 0.58));
      const height = Math.max(floor, Math.min(contentH, maxH));
      cardEl.style.height = height + "px";
      cardEl.style.minHeight = "0";
    }

    function render() {
      flipped = false;
      cardEl.classList.remove("flipped");
      cardEl.style.height = "";
      cardEl.innerHTML = faceMarkup();
      counter.textContent = `${idx + 1} / ${cards.length}`;
      bar.style.width = ((idx + 1) / cards.length) * 100 + "%";
      flipBtn.textContent = "Reveal";
      requestAnimationFrame(syncCardHeight);
    }

    function flip() {
      flipped = !flipped;
      cardEl.classList.toggle("flipped", flipped);
      flipBtn.textContent = flipped ? "Hide" : "Reveal";
    }

    function go(delta) {
      const next = idx + delta;
      if (next < 0 || next >= cards.length) return;
      idx = next;
      render();
    }

    cardEl.addEventListener("click", flip);
    flipBtn.addEventListener("click", flip);
    view.querySelector("[data-prev]").addEventListener("click", () => go(-1));
    view.querySelector("[data-next]").addEventListener("click", () => go(1));
    view.querySelector("[data-restart]").addEventListener("click", () => {
      idx = 0;
      render();
    });
    view.querySelector("[data-shuffle]").addEventListener("click", () => {
      cards = A.shuffle(cards);
      idx = 0;
      render();
      A.toast("Cards shuffled");
    });
    view.querySelector("[data-back]").addEventListener("click", () =>
      A.navigate(opts.backRoute)
    );

    // keyboard controls
    const onKey = (e) => {
      if (!document.body.contains(view)) {
        document.removeEventListener("keydown", onKey);
        return;
      }
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        flip();
      }
    };
    document.addEventListener("keydown", onKey);

    const onResize = () => {
      if (!document.body.contains(view)) {
        window.removeEventListener("resize", onResize);
        return;
      }
      syncCardHeight();
    };
    window.addEventListener("resize", onResize);

    render();
    return view;
  }

  // ---- Generic setup builder --------------------------------------------
  function setupScreen(cfg) {
    // cfg: { route, title, desc, front, withCount }
    const view = A.h('<div class="view"></div>');
    const selected = new Set();

    view.innerHTML = `
      <button class="back-link" data-home>&larr; Dashboard</button>
      <div class="page-head">
        <div class="eyebrow">${cfg.eyebrow}</div>
        <h1>${cfg.title}</h1>
        <p>${cfg.desc}</p>
      </div>
      <div class="panel glass" data-panel></div>`;

    view.querySelector("[data-home]").addEventListener("click", () =>
      A.navigate("dashboard")
    );
    const panel = view.querySelector("[data-panel]");

    // Declared before the group picker so its onChange (fired during build)
    // does not hit the temporal dead zone.
    let stepper = null;
    let availNote = null;

    const picker = A.buildGroupPicker(selected, {
      hint: cfg.withCount ? "test across groups" : "leave empty for all groups",
      onChange: () => updateAvail(),
    });
    panel.appendChild(picker);

    if (cfg.withCount) {
      const countField = A.h(`<div class="field">
        <label>Number of Cards</label>
        <div class="btn-row" data-slot></div>
      </div>`);
      stepper = A.buildStepper(20, 1, 200);
      countField.querySelector("[data-slot]").appendChild(stepper);
      availNote = A.h('<span class="tiny" style="margin-left:14px"></span>');
      countField.querySelector("[data-slot]").appendChild(availNote);
      panel.appendChild(countField);
    }

    const shuffleField = A.h(`<div class="field">
      <label>Shuffle</label>
      <div class="toggle-row">
        <label class="switch"><input type="checkbox" ${
          cfg.withCount ? "checked" : ""
        } data-shuffle><span class="track"></span></label>
        <span class="tiny">Randomise the card order each run</span>
      </div>
    </div>`);
    panel.appendChild(shuffleField);

    const startRow = A.h(`<div class="btn-row">
      <button class="btn primary big" data-start>Start &rarr;</button>
    </div>`);
    panel.appendChild(startRow);

    function pool() {
      const base = A.wordsInGroups(selected);
      return cfg.front === "meaning" ? base : base; // both use full list
    }
    function updateAvail() {
      if (!availNote) return;
      const n = pool().length;
      availNote.textContent = `${n} words available`;
    }
    updateAvail();

    startRow.querySelector("[data-start]").addEventListener("click", () => {
      let list = pool();
      if (list.length === 0) {
        A.toast("No words in the selected groups");
        return;
      }
      const doShuffle = shuffleField.querySelector("[data-shuffle]").checked;
      if (cfg.withCount) {
        const n = Math.min(stepper.getValue(), list.length);
        list = A.sample(list, n); // random sample => inherently shuffled
      } else if (doShuffle) {
        list = A.shuffle(list);
      }
      const grpLabel =
        selected.size === 0
          ? "All groups"
          : "Groups " + [...selected].sort((a, b) => a - b).join(", ");
      const session = runSession({
        title: `${cfg.sessionTitle} · ${grpLabel}`,
        cards: list,
        front: cfg.front,
        backRoute: cfg.route,
      });
      const app = document.getElementById("app");
      app.innerHTML = "";
      app.appendChild(session);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    return view;
  }

  // ---- Route registrations ----------------------------------------------
  A.registerRoute("flashcards", () =>
    setupScreen({
      route: "flashcards",
      eyebrow: "Section 01 · Learn",
      title: "Vocabulary Flashcards",
      desc: "Pick a group and study at your own pace. Each card shows the word — flip it to reveal the meaning, a memory hook, example, and synonyms.",
      sessionTitle: "Flashcards",
      front: "word",
      withCount: false,
    })
  );

  A.registerRoute("practice", () =>
    setupScreen({
      route: "practice",
      eyebrow: "Section 02 · Drill",
      title: "Random Practice",
      desc: "Test your recall across groups. Choose how many cards you want and which groups to draw from — a fresh random set is dealt every run.",
      sessionTitle: "Random Practice",
      front: "word",
      withCount: true,
    })
  );

  A.registerRoute("reverse", () =>
    setupScreen({
      route: "reverse",
      eyebrow: "Section 03 · Both Ways",
      title: "Reverse Practice",
      desc: "The mirror drill: read the meaning first and recall the word plus its synonyms. Great for active production, not just recognition.",
      sessionTitle: "Reverse Practice",
      front: "meaning",
      withCount: true,
    })
  );

  window.Flashcards = { runSession };
})();
