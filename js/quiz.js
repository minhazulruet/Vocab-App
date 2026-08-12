/* =========================================================
   Quiz — Section 4 (Word → Synonyms) & Section 5 (Meaning → Word)
   Custom quizzes: choose groups, #questions, #correct options (of 6),
   30s per question, then score + full review.
   ========================================================= */
(function () {
  "use strict";
  const A = window.App;

  const TOTAL_OPTIONS = 6;
  const SEC_PER_Q = 30;

  let activeTimer = null;
  function teardown() {
    if (activeTimer) {
      clearInterval(activeTimer);
      activeTimer = null;
    }
  }

  // ---- Question generation ----------------------------------------------
  function uniqueLowerPush(arr, seen, val) {
    const k = val.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    arr.push(val);
    return true;
  }

  function buildQuestions(mode, groupSet, numQ, numCorrect) {
    const inGroups = A.wordsInGroups(groupSet);
    const allWords = A.WORDS;

    // Candidate target words that can supply `numCorrect` correct options.
    const needSyn = mode === "synonym" ? numCorrect : numCorrect - 1;
    const candidates = A.shuffle(
      inGroups.filter((w) => (w.synonyms || []).length >= needSyn && w.meaning)
    );

    // Distractor pools.
    const synPool = []; // {text, ownerId}
    allWords.forEach((w) =>
      (w.synonyms || []).forEach((s) => synPool.push({ text: s, owner: w.id }))
    );
    const wordPool = allWords.map((w) => ({ text: w.word, owner: w.id }));

    const questions = [];
    for (const target of candidates) {
      if (questions.length >= numQ) break;

      const correctSet = new Set();
      const correct = [];

      if (mode === "synonym") {
        A.sample(target.synonyms, numCorrect).forEach((s) =>
          uniqueLowerPush(correct, correctSet, s)
        );
      } else {
        uniqueLowerPush(correct, correctSet, target.word);
        A.sample(target.synonyms, numCorrect - 1).forEach((s) =>
          uniqueLowerPush(correct, correctSet, s)
        );
      }
      if (correct.length < numCorrect) continue; // not enough unique correct

      // Exclude anything belonging to the target from distractors.
      const forbidden = new Set(correctSet);
      forbidden.add(target.word.toLowerCase());
      (target.synonyms || []).forEach((s) => forbidden.add(s.toLowerCase()));

      const pool = mode === "synonym" ? synPool : wordPool;
      const distractors = [];
      const dSeen = new Set();
      const shuffledPool = A.shuffle(pool);
      for (const item of shuffledPool) {
        if (distractors.length >= TOTAL_OPTIONS - numCorrect) break;
        if (item.owner === target.id) continue;
        const low = item.text.toLowerCase();
        if (forbidden.has(low) || dSeen.has(low)) continue;
        dSeen.add(low);
        distractors.push(item.text);
      }
      if (distractors.length < TOTAL_OPTIONS - numCorrect) continue;

      const options = A.shuffle(
        correct
          .map((t) => ({ text: t, correct: true }))
          .concat(distractors.map((t) => ({ text: t, correct: false })))
      );

      questions.push({
        mode,
        group: target.group,
        word: target.word,
        meaning: target.meaning,
        example: target.example || "",
        hook: target.hook || "",
        numCorrect,
        options,
      });
    }
    return questions;
  }

  // ---- Quiz runtime ------------------------------------------------------
  function runQuiz(cfg) {
    // cfg: { mode, groupSet, numQ, numCorrect, questions, setupRoute }
    const questions = cfg.questions;
    const answers = questions.map(() => new Set());
    let qi = 0;

    const view = A.h('<div class="view"></div>');
    view.innerHTML = `
      <div class="quiz-top">
        <div class="timer-ring" data-ring style="--p:100"><b data-time>${SEC_PER_Q}</b></div>
        <div>
          <div class="counter" data-count></div>
          <div class="tiny" data-mode></div>
        </div>
        <span class="spacer" style="flex:1"></span>
        <button class="btn ghost" data-quit>Quit</button>
      </div>
      <div class="progress" style="margin-bottom:20px"><i data-bar></i></div>
      <div class="q-prompt glass" data-prompt></div>
      <div class="options" data-options></div>
      <div class="quiz-foot">
        <span class="note" data-sel></span>
        <span class="spacer" style="flex:1"></span>
        <button class="btn primary big" data-next>Next &rarr;</button>
      </div>`;

    const ring = view.querySelector("[data-ring]");
    const timeEl = view.querySelector("[data-time]");
    const countEl = view.querySelector("[data-count]");
    const modeEl = view.querySelector("[data-mode]");
    const bar = view.querySelector("[data-bar]");
    const promptEl = view.querySelector("[data-prompt]");
    const optsEl = view.querySelector("[data-options]");
    const selEl = view.querySelector("[data-sel]");
    const nextBtn = view.querySelector("[data-next]");

    modeEl.textContent =
      cfg.mode === "synonym"
        ? "Pick the correct synonyms"
        : "Pick the words that match";

    let remaining = SEC_PER_Q;

    function startTimer() {
      teardown();
      remaining = SEC_PER_Q;
      updateRing();
      activeTimer = setInterval(() => {
        remaining -= 0.1;
        if (remaining <= 0) {
          remaining = 0;
          updateRing();
          teardown();
          submit();
          return;
        }
        updateRing();
      }, 100);
    }

    function updateRing() {
      const p = (remaining / SEC_PER_Q) * 100;
      ring.style.setProperty("--p", p.toFixed(1));
      timeEl.textContent = Math.ceil(remaining);
      ring.classList.toggle("warn", p <= 50 && p > 20);
      ring.classList.toggle("danger", p <= 20);
    }

    function renderQuestion() {
      const q = questions[qi];
      countEl.textContent = `Question ${qi + 1} of ${questions.length}`;
      bar.style.width = (qi / questions.length) * 100 + "%";

      const instr =
        cfg.mode === "synonym"
          ? `Select the <b>${q.numCorrect}</b> option${
              q.numCorrect > 1 ? "s" : ""
            } that mean the same as the word below.`
          : `Select the <b>${q.numCorrect}</b> option${
              q.numCorrect > 1 ? "s" : ""
            } that match the meaning below.`;

      if (cfg.mode === "synonym") {
        promptEl.innerHTML = `<div class="q-instr">${instr}</div>
          <div class="q-word">${A.esc(q.word)}</div>`;
      } else {
        promptEl.innerHTML = `<div class="q-instr">${instr}</div>
          <div class="q-meaning">${A.esc(q.meaning)}</div>`;
      }

      optsEl.innerHTML = "";
      q.options.forEach((opt, i) => {
        const b = A.h(
          `<button class="option"><span class="box"></span>${A.esc(
            opt.text
          )}</button>`
        );
        if (answers[qi].has(i)) b.classList.add("sel");
        b.addEventListener("click", () => {
          if (answers[qi].has(i)) answers[qi].delete(i);
          else answers[qi].add(i);
          b.classList.toggle("sel");
          updateSel();
        });
        optsEl.appendChild(b);
      });

      nextBtn.textContent =
        qi === questions.length - 1 ? "Finish \u2713" : "Next \u2192";
      updateSel();
      startTimer();
    }

    function updateSel() {
      const q = questions[qi];
      selEl.textContent = `${answers[qi].size} selected · ${q.numCorrect} needed`;
    }

    function submit() {
      teardown();
      if (qi < questions.length - 1) {
        qi++;
        renderQuestion();
      } else {
        showResults();
      }
    }

    // ---- Results ---------------------------------------------------------
    function showResults() {
      teardown();
      let correctCount = 0;
      const details = questions.map((q, i) => {
        const sel = answers[i];
        const correctIdx = new Set();
        q.options.forEach((o, oi) => o.correct && correctIdx.add(oi));
        let hitAll = correctIdx.size > 0;
        let anyWrong = false;
        correctIdx.forEach((ci) => {
          if (!sel.has(ci)) hitAll = false;
        });
        sel.forEach((si) => {
          if (!correctIdx.has(si)) anyWrong = true;
        });
        const exact = hitAll && !anyWrong;
        if (exact) correctCount++;
        return { q, sel, correctIdx, exact };
      });

      const pct = questions.length
        ? Math.round((correctCount / questions.length) * 100)
        : 0;
      const wrong = questions.length - correctCount;
      const verdict =
        pct >= 85
          ? "Outstanding recall!"
          : pct >= 65
          ? "Solid work — keep pushing."
          : pct >= 40
          ? "Getting there. Review and retry."
          : "Fresh territory — drill these again.";

      const res = A.h('<div class="view"></div>');
      res.innerHTML = `
        <div class="score-card glass">
          <div class="score-ring" style="--p:${pct}"><span class="val">${pct}<small>%</small></span></div>
          <h2>${verdict}</h2>
          <p>${cfg.mode === "synonym" ? "Synonym Quiz" : "Word Quiz"} · ${
        questions.length
      } questions · ${cfg.numCorrect} correct per question</p>
          <div class="score-stats">
            <div class="s good"><b>${correctCount}</b><span>Correct</span></div>
            <div class="s bad"><b>${wrong}</b><span>Missed</span></div>
            <div class="s"><b>${questions.length}</b><span>Total</span></div>
          </div>
          <div class="btn-row" style="justify-content:center;margin-top:26px">
            <button class="btn primary" data-retry>&#8635; New attempt</button>
            <button class="btn ghost" data-setup>Change setup</button>
            <button class="btn ghost" data-home>Dashboard</button>
          </div>
        </div>
        <div class="page-head" style="margin-top:30px;margin-bottom:14px">
          <h1 style="font-size:24px">Answer Review</h1>
        </div>
        <div data-review></div>`;

      const reviewWrap = res.querySelector("[data-review]");
      details.forEach((d, i) => {
        const prompt =
          cfg.mode === "synonym"
            ? `${A.esc(d.q.word)}`
            : `${A.esc(d.q.meaning)}`;
        const yourTags = [];
        d.q.options.forEach((o, oi) => {
          if (d.sel.has(oi)) {
            yourTags.push(
              `<span class="rtag ${o.correct ? "c" : "x"}">${A.esc(
                o.text
              )}</span>`
            );
          }
        });
        if (yourTags.length === 0)
          yourTags.push('<span class="rtag m">— no answer —</span>');

        const correctTags = d.q.options
          .filter((o) => o.correct)
          .map((o) => `<span class="rtag c">${A.esc(o.text)}</span>`)
          .join("");

        const item = A.h(`<div class="review-item ${d.exact ? "ok" : "no"}">
          <div class="rq">${i + 1}. ${prompt}<small>Group ${
          d.q.group
        } · ${d.exact ? "correct" : "incorrect"}</small></div>
          ${
            cfg.mode === "synonym"
              ? `<div class="rmean">${A.esc(d.q.meaning)}</div>`
              : `<div class="rmean">Answer word: <b>${A.esc(
                  d.q.word
                )}</b></div>`
          }
          ${
            (() => {
              const parts = Array.isArray(d.q.hook)
                ? d.q.hook.filter(Boolean)
                : d.q.hook
                ? [d.q.hook]
                : [];
              if (!parts.length) return "";
              return `<div class="rmean" style="opacity:0.95"><b>Memory hook${
                parts.length > 1 ? "s" : ""
              }:</b> ${parts
                .map((h, i) =>
                  parts.length > 1
                    ? `(${i + 1}) ${A.esc(h)}`
                    : A.esc(h)
                )
                .join(" ")}</div>`;
            })()
          }
          ${
            d.q.example
              ? `<div class="rmean" style="font-style:italic;opacity:0.9">Example: ${A.esc(
                  d.q.example
                )}</div>`
              : ""
          }
          <div class="review-line"><span class="k">Your pick</span><span class="review-tags">${yourTags.join(
            ""
          )}</span></div>
          <div class="review-line"><span class="k">Correct</span><span class="review-tags">${correctTags}</span></div>
        </div>`);
        reviewWrap.appendChild(item);
      });

      res.querySelector("[data-home]").addEventListener("click", () =>
        A.navigate("dashboard")
      );
      res.querySelector("[data-setup]").addEventListener("click", () =>
        A.navigate(cfg.setupRoute)
      );
      res.querySelector("[data-retry]").addEventListener("click", () => {
        const fresh = buildQuestions(
          cfg.mode,
          cfg.groupSet,
          cfg.numQ,
          cfg.numCorrect
        );
        if (fresh.length === 0) {
          A.navigate(cfg.setupRoute);
          return;
        }
        mountView(
          runQuiz({ ...cfg, questions: fresh })
        );
      });

      mountView(res);
    }

    view.querySelector("[data-quit]").addEventListener("click", () => {
      teardown();
      A.navigate(cfg.setupRoute);
    });
    nextBtn.addEventListener("click", submit);

    renderQuestion();
    return view;
  }

  function mountView(node) {
    const app = document.getElementById("app");
    app.innerHTML = "";
    app.appendChild(node);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---- Setup screen ------------------------------------------------------
  function quizSetup(mode, route) {
    const view = A.h('<div class="view"></div>');
    const selected = new Set();
    const isSyn = mode === "synonym";

    view.innerHTML = `
      <button class="back-link" data-home>&larr; Dashboard</button>
      <div class="page-head">
        <div class="eyebrow">${
          isSyn ? "Section 04 · Test" : "Section 05 · Test"
        }</div>
        <h1>${isSyn ? "Synonym Challenge" : "Word Challenge"}</h1>
        <p>${
          isSyn
            ? "You’ll see a word and six options. Select every option that shares its meaning. Choose how demanding it should be below."
            : "You’ll see a definition and six options. Select every word that matches it. Configure the challenge below."
        }</p>
      </div>
      <div class="panel glass" data-panel></div>`;

    view.querySelector("[data-home]").addEventListener("click", () =>
      A.navigate("dashboard")
    );
    const panel = view.querySelector("[data-panel]");

    // Build steppers first so the group picker's onChange can safely read them.
    const row = A.h('<div class="control-row"></div>');
    const qField = A.h(`<div class="field"><label>Number of Questions</label><div data-slot></div></div>`);
    const qStep = A.buildStepper(10, 1, 100);
    qField.querySelector("[data-slot]").appendChild(qStep);
    row.appendChild(qField);

    const cField = A.h(`<div class="field"><label>Correct Options per Question <span class="hint">out of ${TOTAL_OPTIONS}</span></label><div data-slot></div></div>`);
    const cStep = A.buildStepper(2, 1, TOTAL_OPTIONS - 1);
    cField.querySelector("[data-slot]").appendChild(cStep);
    row.appendChild(cField);

    const info = A.h(`<div class="field">
      <div class="tiny" data-info></div>
    </div>`);
    const infoEl = info.querySelector("[data-info]");

    // Group picker on top (visual order), appended before the controls.
    panel.appendChild(
      A.buildGroupPicker(selected, {
        hint: "test robustness across groups",
        onChange: () => refresh(),
      })
    );
    panel.appendChild(row);
    panel.appendChild(info);

    panel.appendChild(A.h('<div class="divider"></div>'));
    panel.appendChild(
      A.h(`<div class="tiny" style="margin-bottom:16px">⏱ 30 seconds per question · 6 options each · results & full review at the end.</div>`)
    );

    const startRow = A.h(`<div class="btn-row"><button class="btn primary big" data-start>Start Challenge &rarr;</button></div>`);
    panel.appendChild(startRow);

    function eligibleCount() {
      const need = isSyn ? cStep.getValue() : cStep.getValue() - 1;
      return A.wordsInGroups(selected).filter(
        (w) => (w.synonyms || []).length >= need && w.meaning
      ).length;
    }

    function refresh() {
      const avail = eligibleCount();
      const maxQ = Math.max(1, avail);
      qStep.setMax(maxQ);
      infoEl.textContent = `${avail} eligible word${
        avail === 1 ? "" : "s"
      } for this difficulty. Max questions: ${maxQ}.`;
      infoEl.style.color = avail === 0 ? "var(--bad)" : "var(--text-faint)";
    }

    // rebuild info whenever the correct-count stepper changes
    cField.addEventListener("click", () => setTimeout(refresh, 0));
    cField.addEventListener("change", () => setTimeout(refresh, 0));
    refresh();

    startRow.querySelector("[data-start]").addEventListener("click", () => {
      const numCorrect = cStep.getValue();
      const numQ = qStep.getValue();
      const questions = buildQuestions(mode, selected, numQ, numCorrect);
      if (questions.length === 0) {
        A.toast("Not enough words for this difficulty — lower the correct count or add groups.");
        return;
      }
      if (questions.length < numQ) {
        A.toast(`Only ${questions.length} eligible questions available — starting with those.`);
      }
      mountView(
        runQuiz({
          mode,
          groupSet: selected,
          numQ,
          numCorrect,
          questions,
          setupRoute: route,
        })
      );
    });

    return view;
  }

  A.registerRoute("quiz-synonym", () => quizSetup("synonym", "quiz-synonym"));
  A.registerRoute("quiz-word", () => quizSetup("word", "quiz-word"));

  window.Quiz = { teardown };
})();
