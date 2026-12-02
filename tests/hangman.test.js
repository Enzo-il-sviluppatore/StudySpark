// Hangman: guess a term from its definition, one letter at a time (solo game).
const boot = require("./harness"), { section, check, done } = require("./lib");
const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await new Promise(r => setTimeout(r, 40)); } return false; };
const cards = [["Mitochondria", "Powerhouse of the cell"], ["Nucleus", "Holds the DNA"], ["Ribosome", "Builds proteins"], ["Golgi body", "Packages proteins"], ["Lysosome", "Breaks down waste"], ["Vacuole", "Stores water"], ["日本語", "Japanese words with no Latin letters"], ["Hi", "Too short for hangman"], ["ATP�𐀀", "Corrupted imported card"]];
const mkSet = (extra = {}) => ({ title: "Cell Biology", created: 1000, text: "x", notes: { summary: "S", concepts: [], vocab: [], examples: [] }, cards: cards.map(([front, back]) => ({ front, back, box: 0 })), quiz: [], lastScore: null, meta: { scores: [] }, visuals: null, dialogues: null, ...extra });
const backToTerm = Object.fromEntries(cards.map(([f, b]) => [b, f]));
const norm = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const txt = a => a.$("#game")?.textContent || "";
const hint = a => a.$("#game .card b")?.textContent;
const letters = t => [...new Set(norm(t).replace(/[^a-z]/g, ""))];
const press = async (a, l) => { a.$('#game [data-l="' + l + '"]').click(); await a.tick(10); };
(async () => {
  section("Hangman");
  const a = await boot({ sets: [mkSet()] }); await a.signIn(); if (a.$("#ts")) a.click("#ts");
  a.$$("#lib [data-open]")[0].click(); await a.tick();
  if (!a.$$("#snav [data-tab=games]")[0]) a.click("#snav [data-act=more]");
  a.$$("#snav [data-tab=games]")[0].click(); await a.tick(60);
  check("the Games tab offers Hangman next to the other games", /Hangman/.test(a.$("#pane").textContent) && !!a.$('[data-g="hangman"]') && !!a.$('[data-g="speed"]') && !!a.$('[data-g="match"]'));
  check("Hangman has no 'Challenge friends' button (challenges only allow Speed Round and Match)", !a.$('[data-c="hangman"]') && !!a.$('[data-c="speed"]'));
  a.click('[data-g="hangman"]'); await a.tick(80);
  check("the game opens on word 1 of 6 with 6 lives and a full keyboard", /Word 1 of 6/.test(txt(a)) && a.$$("#game .hk").length === 26 && (txt(a).match(/❤️/g) || []).length === 6, txt(a).slice(0, 80));
  const seenHints = new Set();
  let t = backToTerm[hint(a)]; seenHints.add(t);
  check("it shows a definition, never the term itself, and skips non-Latin or too-short terms", !!t && !/Mitochondria|Nucleus|Ribosome|Golgi|Lysosome|Vacuole|ATP/.test(a.$("#game .card").textContent) && !["日本語", "Hi", "ATP�𐀀"].includes(t), t);
  const blanks = () => a.$$("#game .hmw span:not(.sp)").filter(s => s.textContent.trim() === "").length;
  check("each letter starts as a blank", blanks() === norm(t).replace(/[^a-z]/g, "").length);
  const wrongFor = term => "abcdefghijklmnopqrstuvwxyz".split("").filter(l => !norm(term).includes(l));
  await press(a, wrongFor(t)[0]);
  check("a wrong letter costs a life and is marked wrong", (txt(a).match(/❤️/g) || []).length === 5 && a.$(`#game [data-l="${wrongFor(t)[0]}"]`).classList.contains("wrong") && a.$(`#game [data-l="${wrongFor(t)[0]}"]`).disabled);
  check("the first wrong guess adds the hangman's head", a.$("#game .hmstage")?.getAttribute("data-parts") === "1" && !!a.$('#game [data-part="head"]'));

  const L = letters(t);
  await press(a, L[0]);
  check("a right letter is revealed and costs nothing", (txt(a).match(/❤️/g) || []).length === 5 && blanks() < norm(t).replace(/[^a-z]/g, "").length && a.$(`#game [data-l="${L[0]}"]`).classList.contains("right"));
  for (const l of L.slice(1)) await press(a, l);
  check("finishing the word shows 'Got it!' and adds 100 + 20 per life left (5 lives = 200)", /Got it!/.test(txt(a)) && /⭐ 200/.test(txt(a)), txt(a).slice(0, 120));
  await until(() => /Word 2 of 6/.test(txt(a)));
  check("then it moves on to word 2 with 6 fresh lives", /Word 2 of 6/.test(txt(a)) && (txt(a).match(/❤️/g) || []).length === 6 && a.$$("#game .hk:disabled").length === 0);
  t = backToTerm[hint(a)]; check("word 2 is a different term", !seenHints.has(t)); seenHints.add(t);
  a.w.document.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: letters(t)[0].toUpperCase(), bubbles: true })); await a.tick(20);
  check("the physical keyboard works too (typing a letter guesses it)", a.$(`#game [data-l="${letters(t)[0]}"]`).disabled);
  for (const l of wrongFor(t).slice(0, 6)) await press(a, l);
  check("six wrong guesses lose the word and reveal it", /It was: /.test(txt(a)) && txt(a).includes(t) && (txt(a).match(/🖤/g) || []).length === 6, txt(a).slice(0, 140));
  check("six wrong guesses complete the non-graphic stick figure", a.$("#game .hmstage")?.getAttribute("data-parts") === "6");

  check("no points are added for a lost word", /⭐ 200/.test(txt(a)));
  // play the remaining four words to the end by guessing every letter
  for (let w = 3; w <= 6; w++) {
    await until(() => new RegExp("Word " + w + " of 6").test(txt(a)), 4000);
    t = backToTerm[hint(a)]; for (const l of letters(t)) await press(a, l);
  }
  await until(() => /New best|Nice game/.test(a.$("#game")?.textContent || ""), 4000);
  const end = txt(a);
  check("the results screen shows the score: 200 + 4 words x 220 = 1080, 5 solved, 1 missed", /1080 points/.test(end) && /5 words solved, 1 missed/.test(end) && /New best/.test(end), end.slice(0, 160));
  check("the best score is saved on the set", [...a.store].some(([k, v]) => /users\/u1\/sets\//.test(k) && v.meta?.games?.hangman?.best === 1080));
  a.click("#bk2"); await a.tick(80);
  check("back on the Games tab the best score is shown", /Hangman[\s\S]*Your best:\s*1080/.test(a.$("#pane").textContent));
  a.click('[data-g="hangman"]'); await a.tick(60); a.click("#gq"); await a.tick(60);
  check("leaving the game stops it (typing afterwards does nothing)", !a.$("#game"));
  a.w.document.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "a", bubbles: true })); await a.tick(20);
  check("no script errors", a.err.length === 0, a.err[0]);

  section("Hangman needs enough words");
  const few = await boot({ sets: [mkSet({ cards: [{ front: "Cell", back: "Basic unit", box: 0 }, { front: "日本語", back: "x", box: 0 }] })] }); await few.signIn(); if (few.$("#ts")) few.click("#ts");
  few.$$("#lib [data-open]")[0].click(); await few.tick();
  if (!few.$$("#snav [data-tab=games]")[0]) few.click("#snav [data-act=more]");
  few.$$("#snav [data-tab=games]")[0].click(); await few.tick(60);
  check("with fewer than 4 usable terms, Hangman explains what it needs instead of a Play button", !few.$('[data-g="hangman"]') && /Latin alphabet/.test(few.$("#pane").textContent));
  done();
})();
