const DB_NAME = "flashcards-pile-db";
const DB_VERSION = 1;
const STORE = "cards";

const MOVE_RULES = {
  1: { base: 0.10, random: 0.08 },
  2: { base: 0.20, random: 0.10 },
  3: { base: 0.30, random: 0.15 },
  4: { base: 0.60, random: 0.20 }
};

let db;
let cards = [];
let currentCard = null;
let ratingRevealed = false;

const $ = (selector) => document.querySelector(selector);

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        const store = database.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("position", "position", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transaction(mode = "readonly") {
  return db.transaction(STORE, mode).objectStore(STORE);
}

function getAllCards() {
  return new Promise((resolve, reject) => {
    const request = transaction().getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveAllCards(list) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    store.clear();
    list.forEach(card => store.put(card));
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Enregistre l'ordre des cartes actives sans supprimer les cartes retirées.
async function saveActiveCards(activeList) {
  const all = await getAllCards();
  const activeIds = new Set(activeList.map(card => card.id));

  activeList.forEach((card, index) => {
    card.position = index;
  });

  const updated = all.map(card => {
    if (!activeIds.has(card.id)) return card;
    return activeList.find(active => active.id === card.id);
  });

  await saveAllCards(updated);
}
function makeFingerprint(card) {
  return `${String(card.question).trim()}\u0000${String(card.answer).trim()}`;
}

/*
 * cards.json accepts:
 * [
 *   { "question": "...", "answer": "...", "position": 0 },
 *   ...
 * ]
 *
 * IDs are generated automatically on first import. On later launches,
 * matching question/answer pairs retain their generated ID and pile position.
 * New cards are appended. Existing cards are not silently deleted.
 */
async function syncSourceCards() {
  let response;
  try {
    response = await fetch("./cards.json", { cache: "no-cache" });
    // if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    // Offline: use the already imported IndexedDB copy.
    return;
  }

  const source = await response.json();
  if (!Array.isArray(source)) throw new Error("cards.json doit contenir un tableau.");

  const existing = await getAllCards();
  const byFingerprint = new Map();

  existing.forEach(card => {
    const key = makeFingerprint(card);
    if (!byFingerprint.has(key)) byFingerprint.set(key, []);
    byFingerprint.get(key).push(card);
  });

  const additions = [];
  for (const raw of source) {
    if (!raw || typeof raw.question !== "string" || typeof raw.answer !== "string") {
      continue;
    }

    const key = makeFingerprint(raw);
    const matches = byFingerprint.get(key);

    if (matches && matches.length) {
      // Keep the existing ID and position; this is the same card.
      matches.shift();
    } else {
      additions.push({
        id: crypto.randomUUID(),
        question: raw.question,
        answer: raw.answer,
        position: null,
        active: true
      });
    }
  }

  if (additions.length) {
    const combined = [
      ...additions,
      ...existing.sort((a, b) => a.position - b.position)
    ];
    normalizePositions(combined);
    await saveAllCards(combined);
  }
}

function normalizePositions(list) {
  list.forEach((card, index) => {
    card.position = index;
  });
}

async function refreshCards() {
  cards = (await getAllCards())
    .filter(card => card.active !== false)
    .sort((a, b) => a.position - b.position);

  normalizePositions(cards);
  await saveActiveCards(cards);
}

function render() {
  $("#pile-count").textContent = `${cards.length} carte${cards.length > 1 ? "s" : ""} dans la pile`;

  if (!cards.length) {
    $("#study").hidden = true;
    $("#empty-state").hidden = false;
    return;
  }

  $("#study").hidden = false;
  $("#empty-state").hidden = true;

  currentCard = cards[0];
  $("#question").textContent = currentCard.question;
  $("#card").classList.remove("is-flipped");

  // Appliquer l'état actuel des boutons sans l'inverser.
  $("#rating-area").classList.toggle("gris", !ratingRevealed);

  $("#answer").textContent = "";
  setTimeout(function () {
    $("#answer").textContent = currentCard.answer;
  }, 200);
}

function flipCard() {
  if (!currentCard) return;

  const cardElement = $("#card");
  cardElement.classList.toggle("is-flipped");

  // Dès que la réponse est révélée, les boutons prennent leur couleur.
  // Ils restent colorés si on retourne ensuite côté question.
  if (cardElement.classList.contains("is-flipped")) {
    ratingRevealed = true;
  }

  $("#rating-area").classList.toggle("gris", !ratingRevealed);
}

function getMoveDistance(level, pileLength) {
  if (level === 5) return pileLength;

  const rule = MOVE_RULES[level];
  const variation = (Math.random() * 2 - 1) * rule.random;
  const proportion = Math.max(0, rule.base + variation);
  return Math.max(1, Math.round(pileLength * proportion));
}

async function rateCurrentCard(level) {
  if (!currentCard || !Number.isInteger(level) || level < 1 || level > 5) return;

  const currentIndex = cards.findIndex(card => card.id === currentCard.id);
  if (currentIndex < 0) return;

  const [card] = cards.splice(currentIndex, 1);
  const distance = getMoveDistance(level, cards.length + 1);
  const targetIndex = level === 5
    ? cards.length
    : Math.min(cards.length, currentIndex + distance);

  cards.splice(targetIndex, 0, card);
  normalizePositions(cards);
  await saveActiveCards(cards);

  // Nouvelle carte : on recommence avec les boutons grisés.
  ratingRevealed = false;
  render();
}

async function resetPile() {
  const confirmed = confirm(
    "Réinitialiser la pile ? Les cartes seront remises dans l'ordre initial de cards.json."
  );
  if (!confirmed) return;

  // Explicit reset: restore source order for cards still present in cards.json.
  try {
    const response = await fetch("./cards.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Source indisponible");
    const source = await response.json();
    const existing = await getAllCards();
    const buckets = new Map();
    existing.forEach(card => {
      const key = makeFingerprint(card);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(card);
    });

    const reordered = [];
    for (const raw of source) {
      const key = makeFingerprint(raw);
      const match = buckets.get(key)?.shift();
      if (match) reordered.push({ ...match, active: true });
    }

    const used = new Set(reordered.map(card => card.id));
    existing
      .filter(card => !used.has(card.id))
      .sort((a, b) => a.position - b.position)
      .forEach(card => reordered.push({ ...card, active: true }));

    normalizePositions(reordered);
    await saveAllCards(reordered);
    await refreshCards();
    ratingRevealed = false;
    render();
  } catch (error) {
    alert("Impossible de réinitialiser depuis cards.json. Connecte-toi puis réessaie.");
  }
}
async function shuffleCards() {
  if (cards.length < 2) return;

  // Mélange de Fisher-Yates.
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }

  normalizePositions(cards);
  await saveActiveCards(cards);

  ratingRevealed = false;
  render();
}

async function removeCurrentCard() {
  if (!currentCard) return;

  const removedId = currentCard.id;

  const all = await getAllCards();
  const updated = all.map(card =>
    card.id === removedId
      ? { ...card, active: false }
      : card
  );

  await saveAllCards(updated);
  await refreshCards();

  ratingRevealed = false;
  render();
}

function registerEvents() {
  $("#card").addEventListener("click", flipCard);
  $("#card").addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      flipCard();
    }
  });

  document.querySelectorAll("[data-level]").forEach(button => {
    button.addEventListener("click", () => rateCurrentCard(Number(button.dataset.level)));
  });

  $("#reset-button").addEventListener("click", resetPile);
  $("#shuffle-button").addEventListener("click", shuffleCards);
  $("#remove-button").addEventListener("click", removeCurrentCard);
}

async function init() {
  registerEvents();

  try {
    db = await openDatabase();
    await syncSourceCards();
    await refreshCards();
    render();
  } catch (error) {
    console.error(error);
    $("#pile-count").textContent = "Erreur de chargement";
    // $("#status").textContent = "Vérifie le fichier cards.json et recharge la page.";
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(console.warn);
  }
}

init();
