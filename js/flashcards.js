/* =========================================================
   Flashcards — Section 1 (Learn), 2 (Random Practice), 3 (Reverse)
   Know / forgot recall: mark each card, then review only the misses.
   ========================================================= */
(function () {
  "use strict";
  const A = window.App;

  function groupSpan(groups) {
    if (!groups.length) return "This deck";
    if (groups.length === 1) return "Group " + groups[0];
    const contiguous = groups.every((g, i) => i === 0 || g === groups[i - 1] + 1);
    if (contiguous) return "Groups " + groups[0] + "–" + groups[groups.length - 1];
    if (groups.length <= 4) return "Groups " + groups.join(", ");
    return groups.length + " groups";
  }

  function nextGroupAfter(cards) {
    const max = cards.reduce((m, c) => Math.max(m, c.group), 0);
    return A.GROUPS.find((g) => g > max) || null;
  }

  function mount(view) {
    const app = document.getElementById("app");
    app.innerHTML = "";
    app.appendChild(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // opts: { title, cards, front, backRoute, sessionTitle, shuffleNext, offerNext }
  function runSession(opts) {
    const view = A.h('<div class="view"></div>');
    const deck = opts.cards.slice();
    const deckGroups = [...new Set(deck.map((c) => c.group))].sort((a, b) => a - b);
    const span = groupSpan(deckGroups);
    const nextGroup = opts.offerNext ? nextGroupAfter(deck) : null;
    const marks = new Map();

    let queue = deck.slice();
    let idx = 0;
    let flipped = false;
    let phase = "deck"; // deck | review | summary
    let busy = false;
    let suppressClick = false;

    view.innerHTML = `
      <button class="back-link" data-back type="button">&larr; Back to setup</button>
      <div class="session-bar">
        <span class="title">${A.esc(opts.title)}</span>
        <span class="recall-pill" data-phase hidden>Review</span>
        <span class="spacer"></span>
        <div class="progress"><i data-bar></i></div>
        <span class="counter" data-counter></span>
      </div>
      <div data-play>
        <div class="flash-stage" data-stage>
          <div class="flashcard" data-card></div>
        </div>
        <div class="recall-actions">
          <button class="recall-btn forgot" type="button" data-forgot>I forgot this <kbd>R</kbd></button>
          <button class="recall-btn know" type="button" data-know>I know this <kbd>G</kbd></button>
        </div>
        <button class="reveal-btn" type="button" data-flip>
          <span data-flip-label>Reveal definition</span> <kbd>D</kbd>
        </button>
        <div class="recall-dots" data-dots></div>
        <p class="recall-caption">Swipe left if you forgot it, right if you know it. Green is known, red is forgotten.</p>
        <div class="recall-links">
          <button type="button" data-prev>&larr; Previous card</button>
        </div>
      </div>
      <div data-summary hidden></div>`;

    const playEl = view.querySelector("[data-play]");
    const summaryEl = view.querySelector("[data-summary]");
    const cardEl = view.querySelector("[data-card]");
    const bar = view.querySelector("[data-bar]");
    const counter = view.querySelector("[data-counter]");
    const phasePill = view.querySelector("[data-phase]");
    const flipBtn = view.querySelector("[data-flip]");
    const flipLabel = view.querySelector("[data-flip-label]");
    const dotsEl = view.querySelector("[data-dots]");
    const prevBtn = view.querySelector("[data-prev]");
    const knowBtn = view.querySelector("[data-know]");
    const forgotBtn = view.querySelector("[data-forgot]");

    function statusOf(card) {
      return marks.get(card.id) || "";
    }

    function faceMarkup() {
      const c = queue[idx];
      const status = statusOf(c);
      const badge = status
        ? `<span class="recall-badge ${status}">${status === "know" ? "Known" : "Forgot"}</span>`
        : "";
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
                  hookParts.length > 1 ? `<span class="n">${i + 1}</span>` : ""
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
            ${badge}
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
      return `
        <div class="flash-face front">
          <span class="flash-tag">Group ${c.group}</span>
          <span class="flash-side">Meaning</span>
          <div class="flash-meaning">${A.esc(c.meaning)}</div>
          ${badge}
        </div>
        <div class="flash-face back">
          <span class="flash-tag">Group ${c.group}</span>
          <span class="flash-side">Word</span>
          <div class="flash-word">${A.esc(c.word)}</div>
          ${hookBlock}
          ${exampleBlock}
          ${synChips}
        </div>`;
    }

    function measureFaceHeight(face) {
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
      const face = cardEl.querySelector(
        flipped ? ".flash-face.back" : ".flash-face.front"
      );
      if (!face) return;
      const floor = flipped ? 280 : 220;
      const maxH = Math.max(floor, Math.floor(window.innerHeight * 0.58));
      const contentH = measureFaceHeight(face);
      const height = Math.max(floor, Math.min(contentH, maxH));
      cardEl.style.height = height + "px";
      cardEl.style.minHeight = "0";
    }

    function renderDots() {
      dotsEl.classList.toggle("dense", queue.length > 40);
      dotsEl.innerHTML = queue
        .map((c, i) => {
          const st = statusOf(c);
          const cls = ["recall-dot", st, i === idx ? "current" : ""]
            .filter(Boolean)
            .join(" ");
          const label = "Card " + (i + 1) + (st ? ", " + st : "");
          return `<button type="button" class="${cls}" data-i="${i}" aria-label="${A.esc(
            label
          )}"></button>`;
        })
        .join("");
      const cur = dotsEl.querySelector(".current");
      if (cur && dotsEl.classList.contains("dense")) {
        cur.scrollIntoView({ inline: "center", block: "nearest" });
      }
    }

    function render() {
      const c = queue[idx];
      const status = c ? statusOf(c) : "";
      flipped = false;
      cardEl.classList.remove("flipped", "mark-know", "mark-forgot");
      if (status) cardEl.classList.add("mark-" + status);
      cardEl.style.height = "";
      cardEl.innerHTML = faceMarkup();
      const prefix = phase === "review" ? "Review · " : "Card ";
      counter.textContent = `${prefix}${idx + 1} of ${queue.length}`;
      bar.style.width = ((idx + 1) / queue.length) * 100 + "%";
      flipLabel.textContent =
        opts.front === "meaning" ? "Reveal word" : "Reveal definition";
      phasePill.hidden = phase !== "review";
      prevBtn.hidden = idx === 0;
      knowBtn.disabled = false;
      forgotBtn.disabled = false;
      renderDots();
      requestAnimationFrame(syncCardHeight);
    }

    function showPlay() {
      playEl.hidden = false;
      summaryEl.hidden = true;
      render();
    }

    function missedCards() {
      return deck.filter((c) => marks.get(c.id) !== "know");
    }

    function showSummary() {
      phase = "summary";
      busy = false;
      playEl.hidden = true;
      summaryEl.hidden = false;
      phasePill.hidden = true;

      const known = deck.filter((c) => marks.get(c.id) === "know").length;
      const forgot = deck.length - known;
      const pct = deck.length ? Math.round((known / deck.length) * 100) : 0;
      const term = forgot === 1 ? "term" : "terms";
      const done = forgot === 0;
      bar.style.width = "100%";
      counter.textContent = `${known} / ${deck.length} known`;

      const reviewBtn = done
        ? ""
        : `<button class="btn primary big" type="button" data-review>Review ${forgot} ${term} you forgot</button>`;
      const nextBtn = nextGroup
        ? `<button class="btn big ${done ? "primary" : "next"}" type="button" data-next-deck>Next: Group ${nextGroup} &rarr;</button>`
        : done
        ? `<button class="btn primary big" type="button" data-done>Back to groups</button>`
        : "";

      summaryEl.innerHTML = `
        <div class="recall-summary">
          <h2>${done ? "Deck complete" : "Nice work!"}</h2>
          <p class="lead">${
            done
              ? "You know every word in this deck."
              : `You still have ${forgot} ${term} to review.`
          }</p>
          <div class="recall-kicker">Your progress · ${A.esc(span)}</div>
          <div class="recall-meter">
            <div class="recall-ring" style="--p:${pct}"><span class="val">${pct}%</span></div>
            <div class="recall-stats">
              <div class="recall-stat know"><span>I know this</span><b>${known}</b></div>
              <div class="recall-stat forgot"><span>I forgot this</span><b>${forgot}</b></div>
            </div>
          </div>
          <div class="stack">
            ${reviewBtn}
            ${nextBtn}
          </div>
          <div class="recall-links">
            <button type="button" data-all>&larr; All groups</button>
            <button type="button" data-restart>&#8635; Restart ${A.esc(span)}</button>
          </div>
        </div>`;

      const review = summaryEl.querySelector("[data-review]");
      if (review) review.addEventListener("click", startReview);
      const next = summaryEl.querySelector("[data-next-deck]");
      if (next) next.addEventListener("click", openNext);
      const doneBtn = summaryEl.querySelector("[data-done]");
      if (doneBtn) doneBtn.addEventListener("click", () => A.navigate(opts.backRoute));
      summaryEl.querySelector("[data-all]").addEventListener("click", () =>
        A.navigate(opts.backRoute)
      );
      summaryEl.querySelector("[data-restart]").addEventListener("click", restartDeck);
    }

    function startReview() {
      const missed = missedCards();
      if (!missed.length) {
        showSummary();
        return;
      }
      missed.forEach((c) => marks.delete(c.id));
      queue = missed;
      idx = 0;
      phase = "review";
      busy = false;
      showPlay();
    }

    function restartDeck() {
      marks.clear();
      queue = deck.slice();
      idx = 0;
      phase = "deck";
      busy = false;
      showPlay();
    }

    function openNext() {
      if (!nextGroup) {
        A.navigate(opts.backRoute);
        return;
      }
      const list = A.wordsInGroups(new Set([nextGroup]));
      const cards = opts.shuffleNext ? A.shuffle(list) : list;
      mount(
        runSession({
          title: `${opts.sessionTitle} · Group ${nextGroup}`,
          cards,
          front: opts.front,
          backRoute: opts.backRoute,
          sessionTitle: opts.sessionTitle,
          shuffleNext: opts.shuffleNext,
          offerNext: true,
        })
      );
    }

    function nextUnmarked(from) {
      for (let step = 1; step <= queue.length; step++) {
        const i = (from + step) % queue.length;
        if (!marks.has(queue[i].id)) return i;
      }
      return -1;
    }

    function mark(status) {
      if (busy || phase === "summary" || !queue.length) return;
      busy = true;
      knowBtn.disabled = true;
      forgotBtn.disabled = true;
      const card = queue[idx];
      marks.set(card.id, status);
      cardEl.classList.remove("mark-know", "mark-forgot");
      cardEl.classList.add("mark-" + status);
      const go = () => {
        const n = nextUnmarked(idx);
        busy = false;
        if (n === -1) showSummary();
        else {
          idx = n;
          render();
        }
      };
      window.setTimeout(go, 160);
    }

    function flip() {
      if (phase === "summary" || busy) return;
      flipped = !flipped;
      cardEl.classList.toggle("flipped", flipped);
      flipLabel.textContent = flipped
        ? "Hide"
        : opts.front === "meaning"
        ? "Reveal word"
        : "Reveal definition";
      requestAnimationFrame(syncCardHeight);
    }

    function goPrev() {
      if (busy || phase === "summary" || idx === 0) return;
      idx -= 1;
      render();
    }

    cardEl.addEventListener("click", () => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      flip();
    });
    flipBtn.addEventListener("click", flip);
    knowBtn.addEventListener("click", () => mark("know"));
    forgotBtn.addEventListener("click", () => mark("forgot"));
    prevBtn.addEventListener("click", goPrev);
    dotsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-i]");
      if (!btn || busy || phase === "summary") return;
      idx = Number(btn.dataset.i);
      render();
    });
    view.querySelector("[data-back]").addEventListener("click", () =>
      A.navigate(opts.backRoute)
    );

    let pointer = null;
    cardEl.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointer = { x: e.clientX, y: e.clientY };
    });
    cardEl.addEventListener("pointerup", (e) => {
      if (!pointer) return;
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      pointer = null;
      if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy)) return;
      suppressClick = true;
      mark(dx > 0 ? "know" : "forgot");
    });
    cardEl.addEventListener("pointercancel", () => {
      pointer = null;
    });

    const onKey = (e) => {
      if (!document.body.contains(view)) {
        document.removeEventListener("keydown", onKey);
        return;
      }
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if (e.repeat) return;
      if (phase === "summary") return;
      const k = e.key.toLowerCase();
      if (k === "g") {
        e.preventDefault();
        mark("know");
      } else if (k === "r") {
        e.preventDefault();
        mark("forgot");
      } else if (k === "d" || k === " " || k === "enter") {
        e.preventDefault();
        flip();
      } else if (k === "arrowleft" || k === "backspace") {
        e.preventDefault();
        goPrev();
      } else if (k === "arrowright") {
        e.preventDefault();
        mark("know");
      }
    };
    document.addEventListener("keydown", onKey);

    const onResize = () => {
      if (!document.body.contains(view)) {
        window.removeEventListener("resize", onResize);
        return;
      }
      if (phase !== "summary") syncCardHeight();
    };
    window.addEventListener("resize", onResize);

    if (!deck.length) {
      playEl.innerHTML = '<div class="empty-note">No cards in this deck.</div>';
    } else {
      render();
    }
    return view;
  }

  function setupScreen(cfg) {
    const view = A.h('<div class="view"></div>');
    const selected = new Set();

    view.innerHTML = `
      <button class="back-link" data-home type="button">&larr; Dashboard</button>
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
      <button class="btn primary big" type="button" data-start>Start &rarr;</button>
    </div>`);
    panel.appendChild(startRow);

    function pool() {
      return A.wordsInGroups(selected);
    }
    function updateAvail() {
      if (!availNote) return;
      availNote.textContent = `${pool().length} words available`;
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
        list = A.sample(list, n);
      } else if (doShuffle) {
        list = A.shuffle(list);
      }
      const sortedGroups = [...selected].sort((a, b) => a - b);
      const grpLabel =
        selected.size === 0
          ? "All groups"
          : selected.size === 1
          ? "Group " + sortedGroups[0]
          : "Groups " + sortedGroups.join(", ");
      mount(
        runSession({
          title: `${cfg.sessionTitle} · ${grpLabel}`,
          cards: list,
          front: cfg.front,
          backRoute: cfg.route,
          sessionTitle: cfg.sessionTitle,
          shuffleNext: doShuffle,
          offerNext: !cfg.withCount,
        })
      );
    });

    return view;
  }

  A.registerRoute("flashcards", () =>
    setupScreen({
      route: "flashcards",
      eyebrow: "Section 01 · Learn",
      title: "Vocabulary Flashcards",
      desc: "Pick a group and study it card by card. Mark each word green if you know it or red if you forgot it. At the end, review only the misses — when the deck is clear, move on to the next group.",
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
      desc: "Test your recall across groups. Mark each card as known or forgotten, then review only the ones you missed.",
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
      desc: "Read the meaning first and recall the word. Mark what you know and what you forgot, then revisit only the misses.",
      sessionTitle: "Reverse Practice",
      front: "meaning",
      withCount: true,
    })
  );

  window.Flashcards = { runSession };
})();
