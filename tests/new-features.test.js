// Regression tests for Brain Tower Defense and AI Buddy Evolution.
const boot = require("./harness"), { section, check, done } = require("./lib");

const makeSet = (count = 4) => ({
  id: "test-set", title: "Test biology", created: 1, text: "Study notes",
  notes: { summary: "Cells", concepts: [], vocab: [], examples: [], diagram: null },
  cards: Array.from({ length: count }, (_, i) => ({ front: "Question " + (i + 1), back: "Answer " + (i + 1), box: 0 })),
  quiz: [], meta: { scores: [] }, visuals: null, dialogues: null
});
const openGames = async a => {
  await a.tick(120);
  const first = a.$$("#snav [data-set]")[0] || a.$$("#lib [data-open]")[0];
  if (first) { first.click(); await a.tick(80); }
  const games = a.$$("#snav [data-tab=games]");
  if (games.length) { games[0].click(); await a.tick(60); }
};

(async () => {
  section("AI Buddy Evolution");
  let a = await boot({ sets: [makeSet()], seed: {
    "users/u1/prefs/stats": { days: [], n: { set: 2, cards: 20, quiz: 4, perfect: 1, focus: 2, game: 3, chat: 5, tower: 2 }, got: {}, best: 0 }
  }});
  await a.signIn();
  check("the Home screen displays the buddy progress card", !!a.$(".buddy-evo-card") && /YOUR AI BUDDY/.test(a.$(".buddy-evo-card").textContent));
  check("the buddy card calculates XP from existing study stats", /XP/.test(a.$(".buddy-evo-card").textContent));
  a.click("#buddy-details"); await a.tick();
  check("View evolution opens the stage and level details", !!a.$("#buddy-modal") && /Evolution stages/.test(a.$("#buddy-modal").textContent));
  check("the evolution modal lists all five stages", ["Spark", "Sprout", "Explorer", "Champion", "Legend"].every(x => a.$("#buddy-modal").textContent.includes(x)));
  a.click("#buddy-close"); check("the evolution modal can be closed", !a.$("#buddy-modal"));

  section("Achievements and badge collection");
  a = await boot({ sets: [makeSet()], seed: {
    "users/u1/prefs/stats": { days: [], n: { set: 3, cards: 12, quiz: 2, tower: 1 }, got: { sets5: 1700000000000, buddy3: 1700000000001, tower1: 1700000000002 }, best: 1 }
  }});
  await a.signIn(); a.click("#badges"); await a.tick(80);
  check("the achievements collection opens with an overall progress summary", !!a.$("#sm") && /Achievements/.test(a.$("#sm").textContent) && /of 28 badges earned/.test(a.$("#sm").textContent));
  check("new study, buddy and tower achievements are included", /Set collector/.test(a.$("#achievement-grid").textContent) && /Buddy growing/.test(a.$("#achievement-grid").textContent) && /Base defender/.test(a.$("#achievement-grid").textContent));
  a.click('[data-bfilter="earned"]'); await a.tick();
  check("the Earned filter shows unlocked achievements only", a.$("#achievement-grid [data-achievement-card]").length === 3 && !/Fortress guardian/.test(a.$("#achievement-grid").textContent));
  a.click('[data-bfilter="locked"]'); await a.tick();
  check("the Locked filter shows achievements still in progress", a.$("#achievement-grid [data-achievement-card]").length === 25 && /Fortress guardian/.test(a.$("#achievement-grid").textContent));
  a.click('[data-bfilter="all"]'); await a.tick();
  check("the All filter restores the full badge collection", a.$("#achievement-grid [data-achievement-card]").length === 28);
  a.click("#sx");


  section("Generate a quiz from saved flashcards");
  const quizSet = makeSet(5); quizSet.cards.push({ front: "ATP�𐀀", back: "Corrupted imported text", box: 0 });
  a = await boot({ sets: [quizSet], handler: (url, body) => url.includes("/quizgen") ? { quiz: [
    { type: "mc", q: "Which card describes Question 1?", options: ["Answer 1", "Answer 2", "Answer 3", "Answer 4"], answer: 0, why: ["Matches the saved card.", "Does not match.", "Does not match.", "Does not match."] },
    { type: "mc", q: "Which card describes Question 2?", options: ["Answer 1", "Answer 2", "Answer 3", "Answer 4"], answer: 1, why: ["Does not match.", "Matches the saved card.", "Does not match.", "Does not match."] },
    { type: "mc", q: "Which card describes Question 3?", options: ["Answer 1", "Answer 2", "Answer 3", "Answer 4"], answer: 2, why: ["Does not match.", "Does not match.", "Matches the saved card.", "Does not match."] }
  ] } : null });
  await a.signIn();
  const firstSet = a.$$("#lib [data-open]")[0] || a.$$("#snav [data-set]")[0]; if (firstSet) firstSet.click(); await a.tick(60);
  if (!a.$("#snav [data-tab=quiz]")[0]) a.click("#snav [data-act=more]");
  const quizTab = a.$("#snav [data-tab=quiz]")[0]; if (quizTab) quizTab.click(); await a.tick(50);
  check("an empty quiz offers generation from existing flashcards", !!a.$("#gq") && /saved flashcards/.test(a.$("#pane").textContent));
  a.click("#gq"); await a.tick(100);
  const quizCall = a.fetches.find(x => x.url.includes("/quizgen") && Array.isArray(x.body?.cards));
  check("quiz generation sends the saved cards to the dedicated quiz endpoint", !!quizCall && quizCall.body.cards.length === 5 && quizCall.body.title === "Test biology");
  check("generated questions are saved and the quiz starts", /Which card describes Question 1/.test(a.$("#pane").textContent) && a.store.get("users/u1/sets/s1")?.quiz?.length === 3);
  check("quiz generation produces no uncaught script errors", a.err.length === 0, a.err[0]);

  section("Brain Tower Defense availability and gameplay");
  a = await boot({ sets: [makeSet(3)] }); await a.signIn(); await openGames(a);
  check("Brain Tower Defense appears in the Games tab", /Brain Tower Defense/.test(a.$("#pane").textContent));
  a.click("[data-tower]"); await a.tick();
  check("a set with fewer than four cards gets a helpful message", /at least 4 flashcards/.test(a.$("#toast").textContent) && !a.$("#tower-modal"));

  a = await boot({ sets: [makeSet(4)] }); await a.signIn(); await openGames(a);
  a.click("[data-tower]"); await a.tick();
  check("starting a valid game opens the first wave", !!a.$("#tower-modal") && /WAVE 1\/4/.test(a.$("#tower-modal").textContent));
  check("each wave presents four answer choices", a.$$("[data-tower-answer]").length === 4);
  check("the first wave shows the study question", /Question [1-4]/.test(a.$("#tower-modal").textContent));

  // Pick the matching answer for each wave; cards are shuffled, but each answer remains visible.
  for (let wave = 0; wave < 4; wave++) {
    const modal = a.$("#tower-modal");
    if (!modal || !modal.querySelector("[data-tower-answer]")) break;
    const question = modal.querySelector("h3")?.textContent || "";
    const number = Number((question.match(/Question (\d+)/) || [])[1] || 0);
    const correct = "Answer " + number;
    const btn = [...modal.querySelectorAll("[data-tower-answer]")].find(x => x.textContent === correct);
    if (btn) btn.click(); else modal.querySelector("[data-tower-answer]")?.click();
    await a.tick(50);
  }
  check("clearing the waves shows the rewards screen", /Defense complete|Base needs repairs/.test(a.$("#tower-modal")?.textContent || ""));
  if (/Defense complete/.test(a.$("#tower-modal")?.textContent || "")) {
    check("the victory screen offers reward collection", !!a.$("#tower-done"));
    a.click("#tower-done"); await a.tick(80);
    check("collecting rewards closes the game and records tower progress", !a.$("#tower-modal") && /tower/.test(a.w.localStorage.getItem("ss_stats_u1") || ""));
  } else {
    check("a completed run still offers a finish action", !!a.$("#tower-exit"));
  }
  check("the game run produces no uncaught script errors", a.err.length === 0, a.err[0]);
  done();
})().catch(e => { console.log("❌ the test run crashed:", e.stack || e); process.exit(1); });
