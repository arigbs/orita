const HOLD_MS = 600;
const STORE_INDEX = "ko_yoruba_index";
const STORE_VOLUME = "ko_yoruba_volume";
const STORE_PRACTICE = "ko_yoruba_practice";
const STORE_WORDBAR = "ko_yoruba_wordbar";
const STORE_VISITS_OK = "orita_visits_ok";

const ENGLISH_ALIASES = {
  airplane: "aeroplane",
  plane: "aeroplane",
  automobile: "car",
  auto: "car",
  vehicle: "car",
  bike: "bicycle",
  mom: "mother",
  mum: "mother",
  mommy: "mother",
  dad: "father",
  daddy: "father",
  kid: "child",
  kids: "child",
  store: "shop",
  movie: "film",
  tv: "film",
  television: "film",
  cellphone: "telephone",
  mobile: "telephone",
  "cell phone": "telephone",
  restroom: "bathroom",
  toilet: "bathroom",
  couch: "sofa",
  pants: "trousers",
  sweater: "jumper",
  apartment: "dwelling",
  vacation: "holiday",
  sick: "ill",
  photo: "photograph",
  pic: "picture",
};

const SHEETS = [
  { id: 1, name: "First words", start: 1, end: 200 },
  { id: 2, name: "Everyday life", start: 201, end: 400 },
  { id: 3, name: "Out and about", start: 401, end: 600 },
  { id: 4, name: "Ideas and feelings", start: 601, end: 800 },
  { id: 5, name: "The wider world", start: 801, end: 1000 },
];

const progressEl = document.getElementById("progress");
const clusterEl = document.getElementById("cluster");
const yorubaEl = document.getElementById("yoruba");
const englishEl = document.getElementById("english");
const actionEl = document.getElementById("action");
const player = document.getElementById("player");
const menuButton = document.getElementById("menuButton");
const menuEl = document.getElementById("menu");
const practiceSelect = document.getElementById("practiceSelect");
const volumeRange = document.getElementById("volumeRange");
const wordbarToggle = document.getElementById("wordbarToggle");
const wordbarEl = document.getElementById("wordbar");
const wordbarGroups = document.getElementById("wordbarGroups");
const wordRange = document.getElementById("wordRange");
const wordbarNow = document.getElementById("wordbarNow");
const tabPractice = document.getElementById("tabPractice");
const tabSearch = document.getElementById("tabSearch");
const tabAbout = document.getElementById("tabAbout");
const panelPractice = document.getElementById("panelPractice");
const panelSearch = document.getElementById("panelSearch");
const panelAbout = document.getElementById("panelAbout");
const searchInput = document.getElementById("searchInput");
const searchNote = document.getElementById("searchNote");
const searchResults = document.getElementById("searchResults");
const visitOptStatus = document.getElementById("visitOptStatus");
const visitOptToggle = document.getElementById("visitOptToggle");
const visitNoticeAbout = document.getElementById("visitNoticeAbout");
const visitNoticePopup = document.getElementById("visitNoticePopup");
const visitNoticeTemplate = document.getElementById("visitNoticeTemplate");
const visitPopup = document.getElementById("visitPopup");
const visitPopupContinue = document.getElementById("visitPopupContinue");
const visitPopupOptOut = document.getElementById("visitPopupOptOut");

let items = [];
let index = 0;
let holdTimer = 0;
let held = false;
let pointerActive = false;
let practice = "all";
let wordbarOn = true;

function sheetOf(item) {
  return Math.ceil(item.serial / 200);
}

function sheetInfo(serial) {
  return SHEETS[Math.ceil(serial / 200) - 1];
}

function categories() {
  const seen = [];
  for (const item of items) {
    if (!seen.includes(item.category)) seen.push(item.category);
  }
  return seen;
}

function practiceItems() {
  if (practice === "all") return items;
  if (practice.startsWith("sheet:")) {
    const sheet = Number.parseInt(practice.slice(6), 10);
    return items.filter((item) => sheetOf(item) === sheet);
  }
  if (practice.startsWith("category:")) {
    const category = practice.slice(9);
    return items.filter((item) => item.category === category);
  }
  return items;
}

function practiceLabel() {
  if (practice === "all") return "All 1,000 words";
  if (practice.startsWith("sheet:")) {
    const sheet = SHEETS[Number.parseInt(practice.slice(6), 10) - 1];
    return sheet ? sheet.name : "All 1,000 words";
  }
  if (practice.startsWith("category:")) return practice.slice(9);
  return "All 1,000 words";
}

function currentItem() {
  return items[index];
}

function setIndex(nextIndex) {
  index = ((nextIndex % items.length) + items.length) % items.length;
  render();
}

function jumpToSerial(serial) {
  const next = items.findIndex((item) => item.serial === serial);
  if (next >= 0) setIndex(next);
}

function jumpAnywhere(serial) {
  const pool = practiceItems();
  if (!pool.some((item) => item.serial === serial)) {
    practice = "all";
    practiceSelect.value = practice;
    localStorage.setItem(STORE_PRACTICE, practice);
  }
  jumpToSerial(serial);
}

function ensurePracticeContainsCurrent() {
  const pool = practiceItems();
  if (!pool.length) {
    practice = "all";
    return;
  }
  if (!pool.some((item) => item.serial === currentItem().serial)) {
    jumpToSerial(pool[0].serial);
  }
}

function render() {
  const item = currentItem();
  const pool = practiceItems();
  const place = pool.findIndex((entry) => entry.serial === item.serial);
  const sheet = sheetInfo(item.serial);
  progressEl.textContent =
    practice === "all"
      ? `${item.serial} / ${items.length}`
      : `${place + 1} / ${pool.length} · ${item.serial} / ${items.length}`;
  clusterEl.textContent = `${practiceLabel()} · ${item.category} · ${sheet.name}`;
  yorubaEl.textContent = item.yoruba;
  englishEl.textContent = item.english;
  document.title = `Kọ́ Yorùbá · ${item.yoruba}`;
  wordRange.value = String(item.serial);
  wordbarNow.textContent = String(item.serial);
  for (const button of wordbarGroups.querySelectorAll(".wordbar-group")) {
    button.classList.toggle("current", Number(button.dataset.sheet) === sheet.id);
  }
  localStorage.setItem(STORE_INDEX, String(index));
}

function playCurrent() {
  const item = currentItem();
  player.pause();
  player.src = `assets/audio/${item.audio}`;
  player.currentTime = 0;
  const attempt = player.play();
  if (attempt && typeof attempt.catch === "function") {
    attempt.catch(() => {});
  }
}

function goNext() {
  const pool = practiceItems();
  const place = pool.findIndex((item) => item.serial === currentItem().serial);
  const next = pool[(place + 1 + pool.length) % pool.length];
  jumpToSerial(next.serial);
}

function goPrevious() {
  const pool = practiceItems();
  const place = pool.findIndex((item) => item.serial === currentItem().serial);
  const next = pool[(place - 1 + pool.length) % pool.length];
  jumpToSerial(next.serial);
}

function clearHold() {
  if (holdTimer) {
    window.clearTimeout(holdTimer);
    holdTimer = 0;
  }
  held = false;
  pointerActive = false;
  actionEl.classList.remove("holding");
  actionEl.textContent = "Play";
}

function startHold() {
  if (pointerActive) return;
  pointerActive = true;
  held = false;
  holdTimer = window.setTimeout(() => {
    held = true;
    actionEl.classList.add("holding");
    actionEl.textContent = "Next";
  }, HOLD_MS);
}

function endHold() {
  if (!pointerActive) return;
  const wasHeld = held;
  clearHold();
  if (wasHeld) {
    goNext();
  } else {
    playCurrent();
  }
}

function setMenuOpen(open) {
  menuEl.hidden = !open;
  menuButton.setAttribute("aria-expanded", open ? "true" : "false");
}

function setWordbar(on) {
  wordbarOn = on;
  wordbarEl.hidden = !on;
  document.body.classList.toggle("wordbar-on", on);
  wordbarToggle.checked = on;
  localStorage.setItem(STORE_WORDBAR, on ? "1" : "0");
}

function setVolume(percent) {
  const value = Math.min(100, Math.max(0, percent));
  volumeRange.value = String(value);
  player.volume = value / 100;
  localStorage.setItem(STORE_VOLUME, String(value));
}

function setPractice(nextPractice) {
  practice = nextPractice;
  practiceSelect.value = practice;
  localStorage.setItem(STORE_PRACTICE, practice);
  ensurePracticeContainsCurrent();
  render();
}

function fillPracticeSelect() {
  practiceSelect.innerHTML = "";
  const all = document.createElement("option");
  all.value = "all";
  all.textContent = "All 1,000 words";
  practiceSelect.appendChild(all);

  const sheetGroup = document.createElement("optgroup");
  sheetGroup.label = "Five groups";
  for (const sheet of SHEETS) {
    const option = document.createElement("option");
    option.value = `sheet:${sheet.id}`;
    option.textContent = `${sheet.name} · ${sheet.start}–${sheet.end}`;
    sheetGroup.appendChild(option);
  }
  practiceSelect.appendChild(sheetGroup);

  const categoryGroup = document.createElement("optgroup");
  categoryGroup.label = "Word clusters";
  for (const category of categories()) {
    const option = document.createElement("option");
    option.value = `category:${category}`;
    option.textContent = category;
    categoryGroup.appendChild(option);
  }
  practiceSelect.appendChild(categoryGroup);
}

function normalizeSearch(text) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dist = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 0; i < rows; i += 1) dist[i][0] = i;
  for (let j = 0; j < cols; j += 1) dist[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(
        dist[i - 1][j] + 1,
        dist[i][j - 1] + 1,
        dist[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dist[i][j] = Math.min(dist[i][j], dist[i - 2][j - 2] + 1);
      }
    }
  }
  return dist[a.length][b.length];
}

function closestDistance(query, field) {
  if (!field) return Infinity;
  let distance = editDistance(query, field);
  for (const token of field.split(" ").filter(Boolean)) {
    distance = Math.min(distance, editDistance(query, token));
  }
  return distance;
}

function fieldScore(query, field) {
  if (!field) return 0;
  if (field === query) return 100;
  const tokens = field.split(" ").filter(Boolean);
  if (tokens.includes(query)) return 92;
  if (field.startsWith(query) || tokens.some((token) => token.startsWith(query))) return 80;
  if (field.includes(query)) return 64;
  if (query.length < 3) return 0;
  const distance = closestDistance(query, field);
  const limit = query.length <= 4 ? 1 : 2;
  if (distance <= limit) return 48 - distance * 8;
  return 0;
}

function looksYoruba(rawQuery) {
  return /[ẹọṣàáèéìíòóùúẹ́ẹ̀ọ́ọ̀ṣ]/i.test(rawQuery) || /[ẹọṣ]/i.test(rawQuery.normalize("NFD"));
}

function searchItems(rawQuery) {
  const query = normalizeSearch(rawQuery);
  if (!query) return { results: [], nearest: false };
  function rankFor(term) {
    return items
      .map((item) => {
        const yoruba = normalizeSearch(item.yoruba);
        const english = normalizeSearch(item.english);
        const score = Math.max(fieldScore(term, yoruba), fieldScore(term, english));
        return { item, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.item.serial - b.item.serial);
  }

  const ranked = rankFor(query);
  const strong = ranked.filter((entry) => entry.score >= 64);
  if (strong.length) return { results: strong.slice(0, 16), nearest: false };

  const alias = ENGLISH_ALIASES[query];
  if (alias) {
    const aliasRanked = rankFor(normalizeSearch(alias));
    const aliasStrong = aliasRanked.filter((entry) => entry.score >= 92);
    if (aliasStrong.length) return { results: aliasStrong.slice(0, 16), nearest: true };
  }

  if (ranked.length) return { results: ranked.slice(0, 12), nearest: true };

  const preferYoruba = looksYoruba(rawQuery);
  return {
    nearest: true,
    results: items
      .map((item) => {
        const yoruba = normalizeSearch(item.yoruba);
        const english = normalizeSearch(item.english);
        const yorubaDistance = closestDistance(query, yoruba);
        const englishDistance = closestDistance(query, english);
        const distance = preferYoruba
          ? Math.min(yorubaDistance, englishDistance + 1)
          : Math.min(englishDistance, yorubaDistance + 2);
        return { item, score: 100 - distance, distance };
      })
      .sort((a, b) => a.distance - b.distance || a.item.serial - b.item.serial)
      .slice(0, 8),
  };
}

function renderSearch() {
  const query = searchInput.value;
  const found = searchItems(query);
  const results = found.results || [];
  searchResults.innerHTML = "";
  if (!normalizeSearch(query)) {
    searchNote.textContent = "Tone marks are optional. Click a result to hear it.";
    return;
  }
  if (!results.length) {
    searchNote.textContent = "No words found.";
    return;
  }
  searchNote.textContent = found.nearest
    ? "Nearest words in this list. Click a result to hear it."
    : "Click a result to hear it.";
  for (const entry of results) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "search-result";
    button.innerHTML = `<span class="search-result-yoruba"></span><span class="search-result-english"></span>`;
    button.querySelector(".search-result-yoruba").textContent = entry.item.yoruba;
    button.querySelector(".search-result-english").textContent = `${entry.item.english} · ${entry.item.serial}`;
    button.addEventListener("click", () => {
      jumpAnywhere(entry.item.serial);
      playCurrent();
      setMenuOpen(false);
    });
    searchResults.appendChild(button);
  }
}

function setMenuTab(name) {
  const tabs = [
    { name: "practice", tab: tabPractice, panel: panelPractice },
    { name: "search", tab: tabSearch, panel: panelSearch },
    { name: "about", tab: tabAbout, panel: panelAbout },
  ];
  for (const entry of tabs) {
    const on = entry.name === name;
    entry.tab.classList.toggle("current", on);
    entry.tab.setAttribute("aria-selected", on ? "true" : "false");
    entry.panel.hidden = !on;
  }
  if (name === "search") {
    window.setTimeout(() => searchInput.focus(), 0);
  }
}

function fillWordbarGroups() {
  wordbarGroups.innerHTML = "";
  for (const sheet of SHEETS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `wordbar-group${sheet.id % 2 === 0 ? " alt" : ""}`;
    button.dataset.sheet = String(sheet.id);
    button.textContent = sheet.name;
    button.title = `${sheet.name} · ${sheet.start}–${sheet.end}`;
    button.addEventListener("click", () => jumpAnywhere(sheet.start));
    wordbarGroups.appendChild(button);
  }
}

actionEl.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  actionEl.setPointerCapture(event.pointerId);
  startHold();
});

actionEl.addEventListener("pointerup", (event) => {
  if (event.button !== 0) return;
  endHold();
});

actionEl.addEventListener("pointercancel", endHold);

menuButton.addEventListener("click", () => {
  setMenuOpen(menuEl.hidden);
});

tabPractice.addEventListener("click", () => setMenuTab("practice"));
tabSearch.addEventListener("click", () => setMenuTab("search"));
tabAbout.addEventListener("click", () => setMenuTab("about"));

visitOptToggle?.addEventListener("click", () => {
  if (visitsSkipped()) allowVisitCounting();
  else skipVisitCounting();
  renderVisitOpt();
});

visitPopupContinue?.addEventListener("click", () => {
  allowVisitCounting();
  hideVisitPopup();
  renderVisitOpt();
});

visitPopupOptOut?.addEventListener("click", () => {
  skipVisitCounting();
  hideVisitPopup();
  renderVisitOpt();
});

fillVisitNotices();
renderVisitOpt();
setupVisitCounting();

searchInput.addEventListener("input", renderSearch);

searchInput.addEventListener("keydown", (event) => {
  if (event.code !== "Enter") return;
  event.preventDefault();
  const first = searchResults.querySelector(".search-result");
  if (first) first.click();
});

practiceSelect.addEventListener("change", () => {
  setPractice(practiceSelect.value);
});

volumeRange.addEventListener("input", () => {
  setVolume(Number.parseInt(volumeRange.value, 10));
});

wordbarToggle.addEventListener("change", () => {
  setWordbar(wordbarToggle.checked);
});

wordRange.addEventListener("input", () => {
  jumpAnywhere(Number.parseInt(wordRange.value, 10));
});

document.addEventListener("click", (event) => {
  if (menuEl.hidden) return;
  if (menuEl.contains(event.target) || menuButton.contains(event.target)) return;
  setMenuOpen(false);
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (visitPopup && !visitPopup.hidden) return;
  if (event.code === "Escape") {
    setMenuOpen(false);
    return;
  }
  if (event.target && ["SELECT", "INPUT"].includes(event.target.tagName)) return;
  if (event.target && event.target.closest && event.target.closest(".menu")) return;
  if (event.code === "Space") {
    event.preventDefault();
    playCurrent();
  } else if (event.code === "ArrowRight" || event.code === "Enter") {
    event.preventDefault();
    goNext();
  } else if (event.code === "ArrowLeft") {
    event.preventDefault();
    goPrevious();
  }
});

function isHostedWebApp() {
  return location.protocol === "http:" || location.protocol === "https:";
}

function visitsSkipped() {
  try {
    return localStorage.getItem("skipgc") === "t";
  } catch {
    return false;
  }
}

function visitsContinued() {
  try {
    return localStorage.getItem(STORE_VISITS_OK) === "t";
  } catch {
    return false;
  }
}

function allowVisitCounting() {
  try {
    localStorage.removeItem("skipgc");
    localStorage.setItem(STORE_VISITS_OK, "t");
  } catch {}
  countVisitIfAllowed();
}

function skipVisitCounting() {
  try {
    localStorage.setItem("skipgc", "t");
  } catch {}
}

function fillVisitNotices() {
  if (!visitNoticeTemplate) return;
  if (visitNoticeAbout) visitNoticeAbout.replaceChildren(visitNoticeTemplate.content.cloneNode(true));
  if (visitNoticePopup) visitNoticePopup.replaceChildren(visitNoticeTemplate.content.cloneNode(true));
}

function hideVisitPopup() {
  if (visitPopup) visitPopup.hidden = true;
}

function showVisitPopup() {
  if (visitPopup) visitPopup.hidden = false;
}

function countVisitIfAllowed() {
  if (!isHostedWebApp() || visitsSkipped() || !visitsContinued()) return;
  const send = () => {
    if (!window.goatcounter || typeof window.goatcounter.count !== "function") return false;
    window.goatcounter.count();
    return true;
  };
  if (send()) return;
  const timer = window.setInterval(() => {
    if (send()) window.clearInterval(timer);
  }, 50);
  window.setTimeout(() => window.clearInterval(timer), 5000);
}

function setupVisitCounting() {
  if (!isHostedWebApp()) {
    hideVisitPopup();
    return;
  }
  if (!visitsSkipped() && !visitsContinued()) {
    showVisitPopup();
    return;
  }
  hideVisitPopup();
  countVisitIfAllowed();
}

function renderVisitOpt() {
  const popupStatus = document.getElementById("visitPopupStatus");
  if (!visitOptStatus || !visitOptToggle) return;
  if (!isHostedWebApp()) {
    visitOptStatus.textContent = "The downloadable desktop app is not counted.";
    visitOptToggle.hidden = true;
    return;
  }
  visitOptToggle.hidden = false;
  if (visitsSkipped()) {
    visitOptStatus.textContent = "This browser is not being counted.";
    if (popupStatus) popupStatus.textContent = "This browser is not being counted.";
    visitOptToggle.textContent = "Count my visits again";
  } else {
    visitOptStatus.textContent = "This browser is being counted.";
    if (popupStatus) popupStatus.textContent = "This browser is being counted.";
    visitOptToggle.textContent = "Do not count my visits";
  }
}

function showVersion() {
  const version = window.APP_VERSION || "0.0.0.1";
  const label = `v.${version}`;
  document.querySelectorAll("[data-app-version]").forEach((node) => {
    node.textContent = label;
  });
  document.title = `Kọ́ Yorùbá ${label}`;
}

function start() {
  showVersion();
  items = window.INVENTORY || [];
  if (!items.length) {
    yorubaEl.textContent = "Could not load words";
    englishEl.textContent = "The word list is missing.";
    return;
  }

  fillPracticeSelect();
  fillWordbarGroups();

  const savedIndex = Number.parseInt(localStorage.getItem(STORE_INDEX) || "0", 10);
  index = Number.isFinite(savedIndex)
    ? ((savedIndex % items.length) + items.length) % items.length
    : 0;

  const savedPractice = localStorage.getItem(STORE_PRACTICE) || "all";
  practice = savedPractice;
  if (![...practiceSelect.options].some((option) => option.value === practice)) {
    practice = "all";
  }
  practiceSelect.value = practice;

  const savedVolume = Number.parseInt(localStorage.getItem(STORE_VOLUME) || "100", 10);
  setVolume(Number.isFinite(savedVolume) ? savedVolume : 100);

  const savedWordbar = localStorage.getItem(STORE_WORDBAR);
  setWordbar(savedWordbar !== "0");

  ensurePracticeContainsCurrent();
  render();
}

start();
