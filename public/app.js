const $ = (q) => document.querySelector(q);
const $$ = (q) => Array.from(document.querySelectorAll(q));

const state = {
  tab: "home", // home | movies | series | mylist
  files: [],
  query: "",
  myList: new Set(JSON.parse(localStorage.getItem("homeflix_mylist") || "[]")),
  lastPlayed: JSON.parse(localStorage.getItem("homeflix_lastplayed") || "null"),
  hero: null,
};

let active = null;

init();

function init(){
  // Nav functionality
  $("#nav").addEventListener("click", (e) => {
    const a = e.target.closest("a[data-tab]");
    if(!a) return;
    e.preventDefault();
    $$("#nav a").forEach(x => x.classList.remove("active"));
    a.classList.add("active");
    state.tab = a.dataset.tab;
    updateHeroForTab();
    render();
  });

  $("#btnRefresh").addEventListener("click", refresh);
  $("#search").addEventListener("input", (e) => {
    state.query = e.target.value.trim().toLowerCase();
    render();
  });

  $("#fileInput").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if(!files.length) return;

    toast(`Uploading ${files.length} file(s)…`);
    for(const f of files){
      const form = new FormData();
      form.append("file", f);
      const res = await fetch("/api/upload", { method:"POST", body: form });
      if(!res.ok){
        toast(`Upload failed: ${f.name}`);
        return;
      }
    }
    $("#fileInput").value = "";
    toast("Upload complete");
    await refresh();
  });

  // Modal controls
  $("#btnClose").addEventListener("click", closeModal);
  $("#modalBackdrop").addEventListener("click", closeModal);
  $("#btnDownload").addEventListener("click", downloadActive);
  $("#btnDelete").addEventListener("click", deleteActive);

  // Hero buttons
  $("#heroPlay").addEventListener("click", () => state.hero && play(state.hero));
  $("#heroInfo").addEventListener("click", () => {
    toast("Tip: best browser playback is MP4 (H.264/AAC).");
  });

  window.addEventListener("keydown", (e) => {
    if(e.key === "Escape") closeModal();
  });

  refresh();
}

/* ---------- classification ---------- */

// detects series patterns like S01E02, 1x02, Season 1 Episode 2
function parseEpisode(name){
  const base = (name || "").replace(/\.[^/.]+$/, "");
  const s1 = base.match(/s(\d{1,2})\s*e(\d{1,2})/i);
  if(s1) return { season: Number(s1[1]), episode: Number(s1[2]) };

  const s2 = base.match(/(\d{1,2})x(\d{1,2})/i);
  if(s2) return { season: Number(s2[1]), episode: Number(s2[2]) };

  const s3 = base.match(/season\s*(\d{1,2}).*episode\s*(\d{1,2})/i);
  if(s3) return { season: Number(s3[1]), episode: Number(s3[2]) };

  return null;
}

// series title = filename without episode token
function seriesTitle(name){
  const base = (name || "").replace(/\.[^/.]+$/, "");
  let t = base
    .replace(/s\d{1,2}\s*e\d{1,2}/ig, "")
    .replace(/\d{1,2}x\d{1,2}/ig, "")
    .replace(/season\s*\d{1,2}.*episode\s*\d{1,2}/ig, "")
    .replace(/[_\-\.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t || base;
}

function kindOf(name){
  const n = (name || "").toLowerCase();
  if (n.match(/\.(mp4|webm|mov)$/)) return "video";
  if (n.match(/\.(png|jpg|jpeg|gif|webp)$/)) return "image";
  if (n.match(/\.(pdf|txt|md|doc|docx)$/)) return "doc";
  return "other";
}

function niceTitle(name){
  return name.replace(/\.[^/.]+$/, "").replace(/[_\-\.]+/g, " ").replace(/\s+/g, " ").trim();
}

function isSeries(item){
  return item.kind === "video" && !!item.episode;
}
function isMovie(item){
  return item.kind === "video" && !item.episode;
}

/* ---------- data ---------- */

async function refresh(){
  $("#status").textContent = "Loading…";
  try{
    const res = await fetch("/api/files");
    if(!res.ok) throw new Error("Failed /api/files");
    const list = await res.json();

    state.files = list.map(x => {
      const ep = parseEpisode(x.name);
      const kind = kindOf(x.name);
      return {
        ...x,
        kind,
        title: niceTitle(x.name),
        url: `/media/${encodeURIComponent(x.name)}`,
        episode: ep,                         // {season, episode} or null
        show: ep ? seriesTitle(x.name) : null // show title for grouping
      };
    });

    $("#status").textContent = `Loaded ${state.files.length} file(s)`;
    updateHeroForTab();
    render();
  }catch(err){
    console.error(err);
    $("#status").textContent = "Backend not reachable. Open this site via your server URL.";
    render();
  }
}

/* ---------- hero ---------- */

function updateHeroForTab(){
  const vids = state.files.filter(f => f.kind === "video");
  const movies = vids.filter(isMovie);
  const series = vids.filter(isSeries);

  let hero = null;

  // Prefer last played if it matches current tab
  if(state.lastPlayed){
    const lp = state.files.find(f => f.name === state.lastPlayed.name);
    if(lp && lp.kind === "video"){
      if(state.tab === "movies" && isMovie(lp)) hero = lp;
      else if(state.tab === "series" && isSeries(lp)) hero = lp;
      else if(state.tab === "home") hero = lp;
      else if(state.tab === "mylist" && state.myList.has(lp.name)) hero = lp;
    }
  }

  if(!hero){
    if(state.tab === "movies") hero = movies[0] || null;
    else if(state.tab === "series") hero = series[0] || null;
    else if(state.tab === "mylist") hero = state.files.find(f => state.myList.has(f.name)) || null;
    else hero = vids[0] || null;
  }

  state.hero = hero;

  const badgeMap = {
    home: "NOW AVAILABLE",
    movies: "MOVIES",
    series: "SERIES",
    mylist: "MY LIST"
  };
  $("#heroBadge").textContent = badgeMap[state.tab] || "NOW AVAILABLE";

  $("#heroTitle").textContent = hero ? (isSeries(hero) ? hero.show : hero.title) : "Your Home Library";

  const meta = hero
    ? (isSeries(hero)
        ? `S${String(hero.episode.season).padStart(2,"0")}E${String(hero.episode.episode).padStart(2,"0")} • ${fmtBytes(hero.size)} • local streaming`
        : `${fmtBytes(hero.size)} • local streaming`)
    : (state.tab === "movies" ? "Upload a movie to start watching."
      : state.tab === "series" ? "Upload episodes named like S01E01 to group series."
      : "Upload a video to start watching.");

  $("#heroMeta").textContent = meta;
  $("#heroPlay").disabled = !(hero && hero.kind === "video");
}

/* ---------- rendering ---------- */

function render(){
  const rows = $("#rows");
  rows.innerHTML = "";

  const q = state.query;

  const visible = state.files.filter(f => {
    if(q){
      const hay = `${f.name} ${f.title} ${f.show || ""}`.toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });

  const videos = visible.filter(f => f.kind === "video");
  const movies = videos.filter(isMovie);
  const seriesEpisodes = videos.filter(isSeries);

  if(state.tab === "home"){
    const continueWatching = buildContinueWatching(videos);
    const trending = shuffle(movies).slice(0, 16); // movie-ish trending

    addRow(rows, "Continue Watching", continueWatching, continueWatching.length ? "" : "Play something to see it here.");
    addRow(rows, "Trending in Your House", trending, trending.length ? "" : "Upload some videos to start.");
    addRow(rows, "My List", listFromMyList(visible), "Your list is empty. Click + on a title.");
    return;
  }

  if(state.tab === "movies"){
    addRow(rows, "Movies", movies.sort((a,b)=>b.mtime-a.mtime), "No movies found. (Series need S01E01-style names.)");
    return;
  }

  if(state.tab === "series"){
    // Group episodes by show
    const groups = groupBy(seriesEpisodes, x => x.show);
    const showCards = Object.keys(groups).sort().map(show => {
      const eps = groups[show].slice().sort(sortEpisodes);
      const first = eps[0];
      const last = eps[eps.length-1];
      // Create a "show card" that plays the first episode when clicked
      return {
        ...first,
        _isShow: true,
        show,
        title: show,
        _showCount: eps.length,
        _range: `${fmtEp(first)}–${fmtEp(last)}`,
        _episodes: eps,
      };
    });

    addRow(rows, "Series", showCards, "No series detected. Name files like: Show.Name.S01E01.mp4");
    return;
  }

  if(state.tab === "mylist"){
    const items = listFromMyList(visible).filter(x => x.kind === "video");
    addRow(rows, "My List", items, "Your list is empty. Click + on a title.");
    return;
  }
}

function addRow(root, title, items, emptyText){
  const row = document.createElement("div");
  row.className = "row";

  const head = document.createElement("div");
  head.className = "row-head";
  head.innerHTML = `
    <h2>${escapeHtml(title)}</h2>
    <div class="muted">${items.length ? `${items.length} item(s)` : escapeHtml(emptyText || "")}</div>
  `;

  const rail = document.createElement("div");
  rail.className = "rail";

  if(!items.length && emptyText){
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.style.padding = "8px 0 14px";
    empty.textContent = emptyText;
    rail.appendChild(empty);
  } else {
    for(const it of items) rail.appendChild(card(it));
  }

  row.appendChild(head);
  row.appendChild(rail);
  root.appendChild(row);
}

function card(it){
  const el = document.createElement("div");
  el.className = "card";

  const inList = state.myList.has(it.name);

  // Pill text
  let pill1 = it.kind.toUpperCase();
  let pill2 = "";
  let subtitleLeft = fmtBytes(it.size);
  let subtitleRight = new Date(it.mtime * 1000).toLocaleDateString();

  if(it._isShow){
    pill1 = "SERIES";
    pill2 = `${it._showCount} EP`;
    subtitleLeft = it._range;
    subtitleRight = "show";
  } else if(isSeries(it)){
    pill1 = "EPISODE";
    pill2 = fmtEp(it);
  }

  el.innerHTML = `
    <div class="poster"></div>
    <div class="pills">
      <div class="pill">${escapeHtml(pill1)}</div>
      ${pill2 ? `<div class="pill">${escapeHtml(pill2)}</div>` : ""}
      <div class="plus" title="${inList ? "Remove from My List" : "Add to My List"}">${inList ? "✓" : "+"}</div>
    </div>
    <div class="meta">
      <div class="title" title="${escapeHtml(it.title)}">${escapeHtml(it.title)}</div>
      <div class="sub">
        <span>${escapeHtml(subtitleLeft)}</span>
        <span>${escapeHtml(subtitleRight)}</span>
      </div>
    </div>
  `;

  el.addEventListener("click", (e) => {
    const plus = e.target.closest(".plus");
    if(plus){
      toggleMyList(it.name);
      e.stopPropagation();
      return;
    }
    // If it's a series show card, play first episode
    if(it._isShow){
      play(it._episodes[0]);
      return;
    }
    play(it);
  });

  return el;
}

/* ---------- interactions ---------- */

function buildContinueWatching(videos){
  const out = [];
  if(state.lastPlayed){
    const lp = videos.find(v => v.name === state.lastPlayed.name);
    if(lp) out.push(lp);
  }
  for(const v of videos){
    if(out.length >= 12) break;
    if(!out.find(x => x.name === v.name)) out.push(v);
  }
  return out;
}

function listFromMyList(visible){
  return Array.from(state.myList)
    .map(name => visible.find(f => f.name === name))
    .filter(Boolean);
}

function toggleMyList(name){
  if(state.myList.has(name)){
    state.myList.delete(name);
    toast("Removed from My List");
  }else{
    state.myList.add(name);
    toast("Added to My List");
  }
  localStorage.setItem("homeflix_mylist", JSON.stringify(Array.from(state.myList)));
  render();
  updateHeroForTab();
}

function play(it){
  if(it.kind !== "video"){
    window.open(it.url, "_blank");
    return;
  }

  active = it;
  state.lastPlayed = { name: it.name };
  localStorage.setItem("homeflix_lastplayed", JSON.stringify(state.lastPlayed));

  $("#modalTitle").textContent = isSeries(it) ? `${it.show} • ${fmtEp(it)}` : it.title;
  $("#modalNote").textContent = `Streaming: ${it.name} • Best playback: MP4 (H.264/AAC).`;

  const player = $("#player");
  player.src = it.url;
  player.load();
  player.play().catch(() => {});
  $("#modal").classList.remove("hidden");

  updateHeroForTab();
  render();
}

function closeModal(){
  const modal = $("#modal");
  if(modal.classList.contains("hidden")) return;

  modal.classList.add("hidden");
  const player = $("#player");
  player.pause();
  player.removeAttribute("src");
  player.load();
  active = null;
}

function downloadActive(){
  if(!active) return;
  const a = document.createElement("a");
  a.href = active.url;
  a.download = active.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast("Download started");
}

async function deleteActive(){
  if(!active) return;

  const ok = confirm(`Delete "${active.name}" from the server?`);
  if(!ok) return;

  // stop playback first (helps release locks)
  const player = $("#player");
  try{
    player.pause();
    player.removeAttribute("src");
    player.load();
  }catch{}

  // hide modal
  $("#modal").classList.add("hidden");
  await new Promise(r => setTimeout(r, 250));

  try{
    const res = await fetch(`/api/files/${encodeURIComponent(active.name)}`, { method: "DELETE" });

    // If your backend uses "scheduled delete", it will still be ok here
    if(!res.ok){
      const j = await res.json().catch(()=>null);
      toast(j?.detail || "Delete failed.");
      return;
    }

    toast("Deleted");
    // clean local state
    if(state.myList.has(active.name)){
      state.myList.delete(active.name);
      localStorage.setItem("homeflix_mylist", JSON.stringify(Array.from(state.myList)));
    }
    if(state.lastPlayed && state.lastPlayed.name === active.name){
      state.lastPlayed = null;
      localStorage.setItem("homeflix_lastplayed", "null");
    }
    active = null;

    await refresh();
  }catch(e){
    console.error(e);
    toast("Delete failed (backend not reachable).");
  }
}

/* ---------- helpers ---------- */

function fmtBytes(bytes){
  const units = ["B","KB","MB","GB","TB"];
  let b = Math.max(0, Number(bytes || 0));
  let i = 0;
  while(b >= 1024 && i < units.length-1){ b /= 1024; i++; }
  return `${b.toFixed(i===0 ? 0 : 1)} ${units[i]}`;
}

function escapeHtml(str){
  return String(str)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

function toast(msg){
  const t = $("#toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add("hidden"), 2200);
}

function shuffle(arr){
  return arr.slice().sort(() => Math.random() - 0.5);
}

function groupBy(arr, keyFn){
  const out = {};
  for(const x of arr){
    const k = keyFn(x);
    (out[k] ||= []).push(x);
  }
  return out;
}

function sortEpisodes(a,b){
  const sa = a.episode?.season ?? 0;
  const sb = b.episode?.season ?? 0;
  if(sa !== sb) return sa - sb;
  const ea = a.episode?.episode ?? 0;
  const eb = b.episode?.episode ?? 0;
  if(ea !== eb) return ea - eb;
  return (a.mtime||0) - (b.mtime||0);
}

function fmtEp(it){
  if(!it.episode) return "";
  const s = String(it.episode.season).padStart(2,"0");
  const e = String(it.episode.episode).padStart(2,"0");
  return `S${s}E${e}`;
}


