/* Ôn tập lớp 4 – ứng dụng một trang, lưu tiến độ trên máy (localStorage). */
(() => {
'use strict';

const KEY = 'ontap4.v1';
const QUICK = !!window.QUICK; // bản Làm nhanh: bỏ kiến thức nền + mẹo, làm thẳng cả đề, có thưởng và đua xe
const REWARD = 10000;
const RIVALS = ['Khánh', 'Sang', 'Hưng', 'Mai'];
const AVATARS = ['🐰', '🐻', '🐱', '🐼', '🦊', '🐸', '🐥', '🐯', '🐨', '🐶', '🦄', '🐧'];
const AVA_BG = ['#FCE6CF', '#F1E0CC', '#FFE7B3', '#E8EEF0', '#FFDCC4', '#D7F1E7', '#FFF1B8', '#FFE1C2', '#E4E8EE', '#F6E3CF', '#EFE1FB', '#DDEBF8'];
const MASCOT = '🐢';
const CHEER = ['Giỏi quá!', 'Tuyệt vời!', 'Đúng rồi!', 'Con làm tốt lắm!', 'Hay quá!', 'Chính xác!'];
const SOFT = ['Không sao cả, mình thử lại nhé 💛', 'Gần đúng rồi, thử lại nha 💛', 'Sai một chút thôi, con làm lại được mà 💛'];
const LETTERS = 'ABCDEFGH';
const STEP_INFO = {
  recall: ['🔁', 'Nhớ lại bài cũ'],
  learn: ['📘', 'Kiến thức nền'],
  meo: ['💡', 'Mẹo làm bài'],
  do: ['✏️', 'Làm bài'],
  nho: ['⭐', 'Câu thần chú'],
};

/* ---------- dữ liệu ---------- */
let DB = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.profiles)) return d; } catch (e) { /* bỏ qua */ }
  return { profiles: [] };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* bộ nhớ đầy */ } }
const prof = () => DB.profiles.find(p => p.id === UI.pid);
const subj = id => SUBJECTS.find(s => s.id === id);
const de = (s, id) => s.des.find(d => d.id === id);
const vnd = n => (n || 0).toLocaleString('vi-VN') + 'đ';
const qid = (d, q) => d.id + '-' + (q.k || q.n); // k: mã cố định để giữ tiến độ khi sắp lại thứ tự
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = s => String(s).replace(/<br\s*\/?>/g, '. ').replace(/<[^>]+>/g, '').replace(/\[\[[^\]]*\]\]/g, '…');
const qlbl = q => q.lbl || ('Câu ' + q.n);
const totalStars = p => Object.values(p.done || {}).reduce((a, b) => a + b, 0) + (p.bonus || 0);
const avaBg = a => AVA_BG[Math.max(0, AVATARS.indexOf(a))];
const ava = (a, cls = '') => `<span class="ava ${cls}" style="--ac:${avaBg(a)}">${a}</span>`;

/* ---------- đọc to ---------- */
let SAY = [];
const sayBtn = (text, lang) => {
  SAY.push({ t: strip(text), lang: lang || 'vi' }); const i = SAY.length - 1;
  const b = `<button class="speak" data-act="say" data-i="${i}" aria-label="Đọc to">🔊</button>`;
  // Tiếng Anh: thêm nút 🐢 đọc chậm, rõ từng từ
  return lang === 'en' ? `<span class="spk2">${b}<button class="speak slow" data-act="sayslow" data-i="${i}" aria-label="Đọc chậm" title="Đọc chậm, rõ từng từ">🐢</button></span>` : b;
};
/* Ưu tiên giọng có sẵn trong máy. Laptop Windows/Chrome thường KHÔNG có giọng tiếng Việt
   → dùng giọng đọc trực tuyến (cần mạng). Chỉ gửi nội dung bài học, không gửi tên con. */
let VOICES = [];
const loadVoices = () => { if (window.speechSynthesis) VOICES = speechSynthesis.getVoices(); };
if (window.speechSynthesis) { loadVoices(); speechSynthesis.addEventListener('voiceschanged', loadVoices); }
function pickVoice(en) {
  const re = en ? /^en[-_]US/i : /^vi/i;
  const vs = VOICES.filter(v => re.test(v.lang) || (!en && /vietnam|tiếng việt/i.test(v.name)));
  if (!vs.length && en) return VOICES.find(v => /^en/i.test(v.lang)) || null;
  return vs.find(v => /natural|online|google/i.test(v.name)) || vs[0] || null;
}
function chunks(t, max) {
  const out = []; let cur = '';
  for (const part of t.split(/(?<=[.!?;:…])\s+|\s*\n+\s*/)) {
    const words = part.split(/\s+/).filter(Boolean);
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > max && cur) { out.push(cur.trim()); cur = ''; }
      cur += ' ' + w;
    }
    if (cur.trim()) { out.push(cur.trim()); cur = ''; }
  }
  return out;
}
let speakId = 0, AUD = null;
function stopSpeak() {
  speakId++;
  if (window.speechSynthesis) speechSynthesis.cancel();
  if (AUD) { AUD.pause(); AUD = null; }
}
function speakNet(t, lang, id, slow) {
  const parts = slow ? slowParts(t) : chunks(t, 180); let i = 0;
  const next = () => {
    if (id !== speakId || i >= parts.length) return;
    const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + lang + '&ttsspeed=' + (slow ? '0.24' : '0.8') + '&q=' + encodeURIComponent(parts[i++]);
    AUD = new Audio(url); AUD.playbackRate = slow ? 0.9 : 0.95;
    AUD.onended = () => setTimeout(next, slow ? 600 : 0);
    AUD.onerror = () => { if (id === speakId) noVoice(); };
    AUD.play().catch(() => { if (id === speakId) noVoice(); });
  };
  next();
}
/* Đọc chậm tiếng Anh: câu ngắn → đọc từng từ, rồi cả câu thật chậm; câu dài → từng cụm, nghỉ giữa các cụm */
function slowParts(t) {
  const out = [];
  for (const c of t.split(/(?<=[.!?,;:])\s+/).map(x => x.trim()).filter(Boolean)) {
    const w = c.split(/\s+/);
    if (w.length > 1 && w.length <= 7) out.push(...w.map(x => x.replace(/[.!?,;:"“”]/g, '')).filter(Boolean));
    out.push(c);
  }
  return out;
}
function speakSlow(t) {
  stopSpeak(); const id = speakId;
  if (!VOICES.length) loadVoices();
  const v = window.speechSynthesis ? pickVoice(true) : null;
  if (!v) return speakNet(t, 'en', id, true);
  const parts = slowParts(t); let i = 0;
  const next = () => {
    if (id !== speakId || i >= parts.length) return;
    const u = new SpeechSynthesisUtterance(parts[i++]);
    u.lang = v.lang; u.voice = v; u.rate = 0.55;
    u.onend = () => setTimeout(next, 550);
    speechSynthesis.speak(u);
  };
  next();
}
function noVoice() {
  toast(navigator.onLine === false
    ? 'Máy chưa có mạng nên chưa đọc được. Con nhờ bố mẹ đọc giúp nhé.'
    : 'Máy này chưa đọc được tiếng Việt. Bố mẹ hãy mở app bằng trình duyệt Microsoft Edge nhé.');
}
function speak(t, lang) {
  stopSpeak(); const id = speakId;
  const en = lang === 'en';
  if (!VOICES.length) loadVoices();
  const v = window.speechSynthesis ? pickVoice(en) : null;
  if (!v) return speakNet(t, en ? 'en' : 'vi', id);
  // đọc từng câu: tránh lỗi Chrome tự ngắt khi câu dài
  chunks(t, 220).forEach(p => {
    const u = new SpeechSynthesisUtterance(p);
    u.lang = v.lang; u.voice = v; u.rate = en ? 0.8 : 0.85;
    speechSynthesis.speak(u);
  });
}

/* ---------- trạng thái giao diện + điều hướng ---------- */
const UI = { view: 'home', pid: null, sid: null, did: null, adding: false, manage: false, newAva: AVATARS[0] };
function go(nav, replace) {
  Object.assign(UI, nav);
  const st = { view: UI.view, pid: UI.pid, sid: UI.sid, did: UI.did };
  replace ? history.replaceState(st, '') : history.pushState(st, '');
  render(); window.scrollTo(0, 0);
}
window.addEventListener('popstate', e => {
  stopSpeak();
  const st = e.state || { view: 'home' };
  Object.assign(UI, st);
  if (UI.view === 'lesson' || UI.view === 'quiz' || UI.view === 'reward') UI.view = UI.sid ? 'path' : 'subjects';
  if (UI.view === 'race' && !G) UI.view = 'subjects';
  if (UI.view !== 'race') G = null;
  if (UI.view !== 'home' && !prof()) UI.view = 'home';
  render(); window.scrollTo(0, 0);
});

let toastT;
function toast(msg) {
  let el = document.querySelector('.toastmsg');
  if (!el) { el = document.createElement('div'); el.className = 'toastmsg'; document.body.appendChild(el); }
  el.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);background:#2B1D14;color:#fff;padding:10px 16px;border-radius:14px;font-weight:800;z-index:60;max-width:90%;text-align:center';
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2600);
}

/* =========================================================
   MÀN HÌNH
   ========================================================= */
const app = document.getElementById('app');
function render() {
  SAY = [];
  const v = UI.view;
  let html = '';
  if (UI.gate) html = vGate();
  else if (UI.parent) html = vParent();
  else if (isLocked()) html = vLock();
  else if (v === 'home') html = vHome();
  else if (v === 'subjects') html = vSubjects();
  else if (v === 'path') html = vPath();
  else if (v === 'cards') html = vCards();
  else if (v === 'lesson') html = vLesson();
  else if (v === 'quiz') html = vQuiz();
  else if (v === 'reward') html = vReward();
  else if (v === 'race') html = vRace();
  app.innerHTML = html;
  if (UI.view === 'race' && !isLocked() && !UI.gate && !UI.parent) raceBind();
  const f = app.querySelector('[autofocus]'); if (f) f.focus();
}

function say(text) { return `<div class="say"><span class="mascot">${MASCOT}</span><div class="bubble">${text}</div></div>`; }

/* ----- Trang chủ: chọn tên ----- */
function vHome() {
  const ps = DB.profiles;
  const form = UI.adding || !ps.length;
  return `<div class="hero"><div style="font-size:64px;line-height:1">${MASCOT}</div>
    <h1 class="brand">Ôn tập <b>lớp 4</b></h1>
    <p class="muted" style="font-weight:700">Cuối học kì I · 5 môn${QUICK ? ' · <span style="color:var(--jade)">⚡ Bản Làm nhanh</span>' : ''}</p></div>
  ${form ? vAddForm(ps.length) : `
    ${say('Chào con! Bấm vào <b>hình của con</b> để vào học nhé.')}
    <div class="profiles">
      ${ps.map(p => `<button class="prof" data-act="${UI.manage ? 'noop' : 'enter'}" data-id="${p.id}">${UI.manage ? `<span class="del" data-act="del" data-id="${p.id}" aria-label="Xóa">✕</span>` : ''}${ava(p.ava)}<span>${esc(p.name)}</span><span class="pill gold">${QUICK ? '💰 ' + vnd(p.money) : '⭐ ' + totalStars(p)}</span></button>`).join('')}
      <button class="prof add" data-act="adding"><span class="ava" style="--ac:transparent;border:3px dashed var(--line)">＋</span><span>Thêm bạn</span></button>
    </div>
    <div class="center"><button class="linkbtn" data-act="manage">${UI.manage ? 'Xong' : 'Xóa tên'}</button> · <button class="linkbtn" data-act="gate" data-for="settings">⚙️ Dành cho bố mẹ</button></div>
    <div class="center" style="margin-top:8px">${QUICK ? '<a class="linkbtn" href="../">📚 Sang bản Học kĩ (có kiến thức nền)</a>' : '<a class="linkbtn" href="quick/">⚡ Sang bản Làm nhanh (làm đề, có thưởng)</a>'}</div>`}`;
}
function vAddForm(hasProfiles) {
  return `${say('Con tên là gì? Gõ tên rồi chọn một bạn thú nhé. <b>Không cần mật khẩu</b>.')}
  <form class="card stack" data-form="add">
    <input class="input" name="name" maxlength="20" placeholder="Tên của con" autocomplete="off" ${hasProfiles ? 'autofocus' : ''} aria-label="Tên của con">
    <div class="avpick">${AVATARS.map(a => `<button type="button" class="${UI.newAva === a ? 'on' : ''}" data-act="ava" data-a="${a}" aria-label="Chọn ${a}">${a}</button>`).join('')}</div>
    <button class="btn block" type="submit">Vào học thôi! 🚀</button>
    ${hasProfiles ? '<button type="button" class="btn ghost block" data-act="cancelAdd">Quay lại</button>' : ''}
  </form>`;
}

function topbar(back) {
  const p = prof();
  return `<div class="topbar">
    ${back ? `<button class="iconbtn" data-act="back" aria-label="Quay lại">⬅️</button>` : ''}
    ${ava(p.ava, 'sm')}<div class="who"><b>${esc(p.name)}</b></div>
    <span class="statpill">${QUICK ? '💰 ' + vnd(p.money) : '⭐ ' + totalStars(p)}</span>
    <button class="iconbtn" data-act="home" aria-label="Đổi bạn">🏠</button></div>`;
}

/* ----- Chọn môn ----- */
function subjProgress(p, s) {
  let all = 0, done = 0;
  s.des.forEach(d => d.qs.forEach(q => { all++; if (p.done[qid(d, q)]) done++; }));
  return [done, all];
}
function vSubjects() {
  if (QUICK) return vSubjectsQ();
  const p = prof();
  const last = p.last && subj(p.last.sid) && de(subj(p.last.sid), p.last.did);
  return `${topbar(false)}
  ${say(`Chào <b>${esc(p.name)}</b>! Hôm nay mình học <b>từ từ, chắc chắn</b> nhé. Chọn một môn nào.`)}
  ${last ? `<button class="btn gold block" data-act="openPath" data-sid="${p.last.sid}" data-did="${p.last.did}">▶ Học tiếp: ${esc(subj(p.last.sid).name)} · ${esc(de(subj(p.last.sid), p.last.did).name)}</button>` : ''}
  <div class="stack">
  ${SUBJECTS.map(s => {
    if (s.soon) return `<div class="subj soon" style="--c:${s.c}"><span class="ic">${s.ic}</span><span class="tx"><b>${s.name}</b><span class="small muted">Sắp có</span></span></div>`;
    const [d, a] = subjProgress(p, s);
    return `<button class="subj" style="--c:${s.c}" data-act="openPath" data-sid="${s.id}"><span class="ic">${s.ic}</span>
      <span class="tx"><b>${s.name}</b><span class="small muted">${s.des.length} đề · đã học ${d}/${a} câu</span><span class="bar"><i style="width:${a ? d / a * 100 : 0}%"></i></span></span><span class="go">›</span></button>`;
  }).join('')}
  </div>`;
}

/* ----- Lộ trình 1 môn ----- */
function nextQ(p, d) { return d.qs.find(q => !p.done[qid(d, q)]); }
function vPath() {
  if (QUICK) return vPathQ();
  const p = prof(), s = subj(UI.sid);
  const d = de(s, UI.did) || s.des[0];
  UI.did = d.id;
  const nx = nextQ(p, d);
  const xs = [0, 55, 75, 40, -20, -70, -55, -10];
  const nodes = d.qs.map((q, i) => {
    const st = p.done[qid(d, q)] || 0;
    const isNext = nx === q;
    const ic = { mcq: '🔘', tf: '✔️', fill: '✍️', match: '🔗', open: '📝', order: '🧩' }[q.type];
    return `<button class="node ${st ? 'done' : ''} ${isNext ? 'next' : ''}" style="--x:${xs[i % xs.length]}" data-act="start" data-n="${q.n}">
      <span class="disc">${isNext ? '<span class="here">Học tiếp nào!</span>' : ''}${st ? '✅' : ic}</span>
      <span class="lbl">${qlbl(q)}</span><span class="sub">${TYPE_NAME[q.type]}</span>
      <span class="st">${st ? '⭐'.repeat(st) : ''}</span></button>`;
  }).join('');
  const done = d.qs.filter(q => p.done[qid(d, q)]).length;
  return `${topbar(true)}
  <div class="world" style="--c:${s.c}"><span class="big">${s.ic}</span><div style="flex:1"><div class="t">${s.name}</div><div class="s">${d.name}: đã học ${done}/${d.qs.length} câu</div></div></div>
  ${s.des.length > 1 ? `<div class="tabs" style="--c:${s.c}">${s.des.map(x => {
    const dd = x.qs.filter(q => p.done[qid(x, q)]).length;
    return `<button class="${x.id === d.id ? 'on' : ''}" data-act="tab" data-did="${x.id}">${x.name}<small>${dd}/${x.qs.length}</small></button>`;
  }).join('')}</div>` : ''}
  ${say(nx ? `Mỗi câu mình học <b>kiến thức nền</b> trước, rồi mới làm bài. Bấm vào <b>${qlbl(nx)}</b> nhé!` : `Con đã học hết ${d.name}! 🎉 Mình <b>ôn lại</b> cho nhớ lâu nhé.`)}
  <div class="path" style="--c:${s.c}">${nodes}
    <button class="node review" data-act="review"><span class="disc">🔁</span><span class="lbl">Ôn lại ${d.name}</span><span class="sub">Hỏi nhanh thẻ nhớ</span></button>
  </div>
  ${d.note ? `<p class="note">${d.note}</p>` : ''}
  <button class="btn sky block" data-act="cards">📒 Xem thẻ nhớ môn ${s.name}</button>`;
}

/* ----- Thẻ nhớ ----- */
function knOfSubject(s) {
  const ids = [];
  s.des.forEach(d => d.qs.forEach(q => q.kn.forEach(k => { if (!ids.includes(k)) ids.push(k); })));
  return ids;
}
function knCard(id, opts = {}) {
  const k = KN[id];
  return `<div class="kncard ${opts.mini ? 'mini' : ''}">
    <div class="hd"><span class="ic">${k.ic}</span><b>${k.t}</b>${sayBtn(k.t + '. ' + k.lines.join(' ') + ' Ghi nhớ: ' + k.nho)}</div>
    <ul>${k.lines.map(l => `<li>${l}</li>`).join('')}</ul>
    ${k.en ? `<div class="muted small" style="font-weight:700;margin:4px 16px 0">Bấm 🔊 nghe thường · bấm 🐢 nghe chậm, rõ từng từ</div><div class="enlist">${k.en.map(e => `<div class="en"><span>${e}</span>${sayBtn(e, 'en')}</div>`).join('')}</div>` : ''}
    <div class="nho"><span>⭐</span><span>${k.nho}</span></div>
    ${opts.seen != null ? `<div class="center seen" style="margin:-6px 0 10px">${opts.seen ? `<span class="pill jade">Đã gặp ${opts.seen} lần</span>` : '<span class="pill">Chưa học</span>'}</div>` : ''}
  </div>`;
}
function vCards() {
  const p = prof(), s = subj(UI.sid);
  const ids = knOfSubject(s);
  return `${topbar(true)}
  ${say('Đây là các <b>thẻ nhớ</b>. Mỗi ngày con đọc to vài thẻ, bấm 🔊 để nghe nhé. <b>Mưa dầm thấm lâu!</b>')}
  <div class="cardlist">${ids.map(id => knCard(id, { seen: (p.seen[id] || {}).c || 0 })).join('')}</div>`;
}

/* =========================================================
   BÀI HỌC (1 câu trong đề)
   ========================================================= */
let L = null; // bài đang học
function startLesson(n) {
  const p = prof(), s = subj(UI.sid), d = de(s, UI.did);
  const q = d.qs.find(x => x.n === n);
  const steps = [];
  const rc = recallFor(p, s, q);
  if (rc) steps.push({ k: 'recall', kn: rc, opts: shuffle([0, 1]) });
  q.kn.forEach(k => steps.push({ k: 'learn', kn: k }));
  steps.push({ k: 'meo' });
  steps.push({ k: 'do' });
  steps.push({ k: 'nho', reads: 0 });
  L = { s, d, q, steps, i: 0, miss: 0, st: initDo(q), finished: false };
  p.last = { sid: s.id, did: d.id }; save();
  go({ view: 'lesson' });
}
/* Chọn 1 thẻ cũ để nhắc lại: thẻ đã học, lâu chưa gặp nhất, ưu tiên cùng môn */
function recallFor(p, s, q) {
  const own = knOfSubject(s);
  const cands = Object.keys(p.seen || {}).filter(k => KN[k] && !q.kn.includes(k));
  if (!cands.length) return null;
  cands.sort((a, b) => (own.includes(b) - own.includes(a)) || (p.seen[a].t - p.seen[b].t));
  return cands[0];
}
function initDo(q) {
  if (q.type === 'mcq') return { wrong: [], solved: false, msg: null };
  if (q.type === 'tf') return { ans: q.items.map(() => null), wrong: q.items.map(() => []), msg: null };
  if (q.type === 'fill') {
    const blanks = []; const re = /\[\[(.+?)\]\]/g; let m;
    while ((m = re.exec(q.text))) { const [body, g] = m[1].split('#'); blanks.push({ acc: body.split('|'), g: g || null }); }
    return { blanks, vals: [], cur: 0, tries: 0, bad: null, msg: null };
  }
  if (q.type === 'match') return { done: q.left.map(() => null), sel: 0, tries: 0, bad: null, msg: null };
  if (q.type === 'order') return { tiles: shuffle(q.words.map((_, i) => i)), built: [], usedT: [], tries: 0, bad: null, msg: null };
  if (q.type === 'open') return { order: shuffle(q.ideas.map((_, i) => i)), ok: [], no: [], phase: 'pick', msg: null };
}
function doSolved() {
  const q = L.q, st = L.st;
  if (q.type === 'mcq') return st.solved;
  if (q.type === 'tf') return st.ans.every(a => a !== null);
  if (q.type === 'fill') return st.cur >= st.blanks.length;
  if (q.type === 'match') return st.done.every(x => x !== null);
  if (q.type === 'order') return st.built.length >= q.ans[0].length;
  if (q.type === 'open') return st.phase === 'model';
}

function vLesson() {
  if (!L) return vPath();
  if (L.finished) return vFinish();
  const step = L.steps[L.i];
  setTimeout(() => { if (L) L.anim = L.i; });
  const [ic, name] = STEP_INFO[step.k];
  const pct = L.quick ? (L.qi / L.d.qs.length) * 100 : (L.i / L.steps.length) * 100;
  let body = '', foot = '';
  const nextBtn = (txt = 'Tiếp tục ➜', cls = '') => `<button class="btn block ${cls}" data-act="next">${txt}</button>`;

  if (step.k === 'recall') {
    const k = KN[step.kn];
    if (step.ans == null) {
      body = `${say('Trước khi học câu mới, mình <b>nhớ lại bài cũ</b> một chút nhé!')}
      <div class="card stack"><div class="row"><span style="font-size:36px">${k.ic}</span><b class="h3" style="flex:1">${k.quick[0]}</b>${sayBtn(k.quick[0], k.qlang)}</div>
      <div class="opts">${step.opts.map(o => `<button class="opt" data-act="recall" data-o="${o}"><span class="L">${o === step.opts[0] ? 'A' : 'B'}</span><span>${k.quick[o + 1]}</span></button>`).join('')}</div></div>`;
    } else {
      body = `${say(step.ans ? `<b>${pick(CHEER)}</b> Con vẫn nhớ bài cũ đấy!` : 'Không sao cả! Mình cùng <b>đọc lại</b> thẻ này nhé 💛')}
      ${knCard(step.kn, { mini: true })}`;
      foot = nextBtn();
    }
  }
  else if (step.k === 'learn') {
    const p = prof(); const c = (p.seen[step.kn] || {}).c || 0;
    body = `${say(c ? `Thẻ này con đã gặp <b>${c} lần</b> rồi. Đọc lại thêm lần nữa cho thật nhớ nhé!` : 'Đọc thật chậm thẻ này nhé. Bấm 🔊 để nghe đọc.')}
    ${knCard(step.kn)}`;
    foot = nextBtn('Con hiểu rồi 👍');
  }
  else if (step.k === 'meo') {
    const q = L.q;
    body = `${say(`${qlbl(q)} là dạng <b>${TYPE_NAME[q.type]}</b>. Nhớ mẹo này nhé!`)}
    <div class="meo"><div class="row between"><span class="typebadge">💡 Mẹo làm bài ${TYPE_NAME[q.type]}</span>${sayBtn(MEO[q.type].join(' '))}</div>
    <ol>${MEO[q.type].map(m => `<li>${m}</li>`).join('')}</ol></div>
`;
    foot = nextBtn('Làm bài thôi ✏️');
  }
  else if (step.k === 'do') {
    body = vDo();
    if (doSolved()) foot = L.quick
      ? `<div class="msg">🎉 Xong ${qlbl(L.q)} rồi!</div>${L.qi + 1 >= L.d.qs.length ? nextBtn('Nộp bài, nhận thưởng 🎁', 'gold') : nextBtn('Câu tiếp ➜')}`
      : `<div class="msg">🎉 Xong ${qlbl(L.q)} rồi!</div>${nextBtn()}`;
  }
  else if (step.k === 'nho') {
    const ks = L.q.kn;
    body = `${say('Cuối cùng: <b>đọc to câu thần chú 3 lần</b>. Mỗi lần đọc xong, chạm 1 vòng tròn.')}
    <div class="stack">${ks.map(k => `<div class="kncard mini"><div class="hd"><span class="ic">${KN[k].ic}</span><b>${KN[k].nho}</b>${sayBtn(KN[k].nho)}</div></div>`).join('')}</div>
    <div class="reads">${[1, 2, 3].map(i => `<button class="${step.reads >= i ? 'on' : ''}" data-act="read" data-i="${i}">${step.reads >= i ? '✓' : i}</button>`).join('')}</div>
    ${L.q.why ? `<div class="helpbox info">📌 ${L.q.why}</div>` : ''}`;
    foot = nextBtn(step.reads >= 3 ? 'Hoàn thành 🎉' : 'Xong rồi ➜', step.reads >= 3 ? 'gold' : '');
  }

  return `<div class="ptop"><button class="x" data-act="quit" aria-label="Thoát">✕</button><div class="prog"><i style="width:${pct}%"></i></div></div>
  <div class="steplbl"><span class="dot">${ic}</span>${L.quick ? `Câu ${L.qi + 1}/${L.d.qs.length} · ${L.s.name} · ${L.d.name}` : `${name} · ${L.d.name} · ${qlbl(L.q)}`}</div>
  <div class="stack ${L.anim !== L.i ? 'rise' : ''}">${body}</div>
  ${foot ? `<div class="footer ${step.k === 'do' ? 'ok' : ''}"><div class="in">${foot}</div></div>` : ''}`;
}

function hintBox(msg) {
  if (!msg) return '';
  if (msg.kind === 'good') return `<div class="helpbox good">${msg.text}</div>`;
  const q = L.q;
  return `<div class="helpbox">${msg.text}
    <div style="margin-top:6px">💡 <b>Nhớ lại:</b> ${q.kn.filter(k => k !== 'tat_ca' || q.type === 'mcq').map(k => KN[k].nho).join(' ')}</div>
    ${msg.hint && q.hint ? `<div style="margin-top:6px">👉 ${q.hint}</div>` : ''}</div>`;
}

function vDo() {
  const q = L.q, st = L.st;
  const head = `<div class="qbox"><div class="row between"><span class="qno">${L.s.name} · ${L.d.name} · ${qlbl(q)}</span>${sayBtn(q.q + (q.type === 'mcq' ? ' ' + q.opts.map((o, i) => (q.lang ? '' : LETTERS[i] + '. ') + o).join(q.lang ? ', ' : ' ') : ''), q.lang)}</div>
    <div class="qtext">${q.q}</div></div>${q.audio ? `<div class="listen"><div class="row between"><b>🎧 Bấm 🔊 để nghe (nghe 2–3 lần). Nghe chưa rõ thì bấm 🐢.</b>${sayBtn(q.audio, 'en')}</div>${doSolved() ? `<div class="small" style="margin-top:6px">📝 Lời nghe: <i>${esc(q.audio)}</i></div>` : ''}</div>` : ''}`;

  if (q.type === 'mcq') {
    return `${head}<div class="opts">${q.opts.map((o, i) => {
      const cls = st.solved && i === q.ans ? 'ok' : st.wrong.includes(i) ? 'no' : '';
      return `<button class="opt ${cls}" data-act="mcq" data-i="${i}" ${st.solved || st.wrong.includes(i) ? 'disabled' : ''}><span class="L">${LETTERS[i]}</span><span>${o}</span></button>`;
    }).join('')}</div>${hintBox(st.msg)}`;
  }
  if (q.type === 'tf') {
    const TL = q.tfl || ['Đ', 'S'];
    const cur = st.ans.findIndex(a => a === null);
    return `${head}<div class="stack">${q.items.map(([t, v], i) => {
      const done = st.ans[i] !== null;
      return `<div class="tfitem ${done ? 'ok' : i === cur ? 'cur' : ''}"><div class="t"><span class="L">${LETTERS[i]}.</span><span>${t}</span></div>
        ${done ? `<div class="tfres">${v ? TL[0] + ' – Đúng ✓' : TL[1] + ' – Sai ✓'}</div>` : `<div class="tfbtns">
          <button class="${st.wrong[i].includes(true) ? 'no' : ''}" data-act="tf" data-i="${i}" data-v="1" ${st.wrong[i].includes(true) ? 'disabled' : ''}>${TL[0]}</button>
          <button class="${st.wrong[i].includes(false) ? 'no' : ''}" data-act="tf" data-i="${i}" data-v="0" ${st.wrong[i].includes(false) ? 'disabled' : ''}>${TL[1]}</button></div>`}
        ${st.msg && st.msg.i === i ? hintBox(st.msg) : ''}</div>`;
    }).join('')}</div>`;
  }
  if (q.type === 'fill') {
    let bi = 0;
    const txt = q.text.replace(/\[\[(.+?)\]\]/g, () => {
      const i = bi++;
      if (i < st.cur) return `<span class="blank ok">${esc(st.vals[i])}</span>`;
      if (i === st.cur) return `<span class="blank cur">${i + 1} ?</span>`;
      return `<span class="blank">${i + 1}</span>`;
    }).replace(/\n/g, '<br>');
    const need = {}; st.blanks.forEach(b => { b.g ? b.acc.forEach(w => { need[w] = 1; }) : need[b.acc[0]] = (need[b.acc[0]] || 0) + 1; });
    const used = {}; st.vals.forEach(v => { used[v] = (used[v] || 0) + 1; });
    const solved = st.cur >= st.blanks.length;
    return `${head}<div class="filltext">${txt}</div>
      ${solved ? hintBox(st.msg) : `<p class="small muted center" style="font-weight:700">Chạm vào từ để điền vào ô <b>số ${st.cur + 1}</b> (ô màu xanh)</p>
      <div class="bank">${q.bank.map(w => `<button class="tile ${(used[w] || 0) >= (need[w] || 1) ? 'used' : ''} ${st.bad === w ? 'no' : ''}" data-act="fill" data-w="${esc(w)}">${esc(w)}</button>`).join('')}</div>${hintBox(st.msg)}`}`;
  }
  if (q.type === 'match') {
    const R = q.right;
    const solved = st.done.every(x => x !== null);
    const lab = j => R[j].match(/^([A-Za-z])[).]/) ? R[j].match(/^([A-Za-z])/)[1] : LETTERS[j];
    return `${head}
      <p class="small muted" style="font-weight:700">${solved ? 'Con đã nối xong!' : 'Bước 1: Chạm 1 ý ở <b>cột A</b> (ô xanh). Bước 2: Chọn ý hợp với nó ở <b>cột B</b>.'}</p>
      <div class="mleft">${q.left.map((t, i) => `<button class="mitem ${st.done[i] !== null ? 'ok' : i === st.sel ? 'cur' : ''}" data-act="msel" data-i="${i}" ${st.done[i] !== null ? 'disabled' : ''}><span>${t}</span>${st.done[i] !== null ? `<span class="pair">→ ${lab(st.done[i])}</span>` : ''}</button>`).join('')}</div>
      ${solved ? '' : `<div class="marrow">⬇ Cột B: ý ${st.sel + 1} nối với…</div>
      <div class="opts">${R.map((t, j) => {
        const used = st.done.includes(j);
        return `<button class="opt ${used ? 'ok' : ''} ${st.bad === j ? 'no' : ''}" data-act="mpick" data-j="${j}" ${used ? 'disabled' : ''}><span>${t}</span></button>`;
      }).join('')}</div>`}
      ${hintBox(st.msg)}`;
  }
  if (q.type === 'order') {
    const solved = st.built.length >= q.ans[0].length;
    const sent = st.built.join(' ').replace(/ ([.?])/g, '$1');
    return `${head}
      <div class="tray ${solved ? 'ok' : ''}">${st.built.length ? `<span class="sent">${esc(sent)}</span>${solved ? sayBtn(sent, 'en') : ''}` : '<span class="muted small" style="font-weight:700">Chạm các thẻ bên dưới theo đúng thứ tự…</span>'}</div>
      ${solved ? hintBox(st.msg) : `<div class="bank">${st.tiles.map(i => `<button class="tile ${st.usedT.includes(i) ? 'used' : ''} ${st.bad === i ? 'no' : ''}" data-act="ord" data-i="${i}" ${st.usedT.includes(i) ? 'disabled' : ''}>${esc(q.words[i])}</button>`).join('')}</div>${hintBox(st.msg)}`}`;
  }
  if (q.type === 'open') {
    const nOk = q.ideas.filter(x => x[1]).length;
    if (st.phase === 'pick') {
      const left = nOk - st.ok.length;
      return `${head}${say(`Bài tự luận nhé! Trước hết, chạm vào những <b>ý ĐÚNG</b>. Có <b>${nOk} ý đúng</b>, con còn tìm <b>${left}</b> ý nữa.`)}
        <div class="ideas">${st.order.map(i => {
          const [t] = q.ideas[i]; const ok = st.ok.includes(i), no = st.no.includes(i);
          return `<button class="idea ${ok ? 'ok' : no ? 'no' : ''}" data-act="idea" data-i="${i}" ${ok || no ? 'disabled' : ''}><span class="ck">${ok ? '✓' : no ? '✕' : ''}</span><span>${t}</span></button>`;
        }).join('')}</div>${hintBox(st.msg)}`;
    }
    return `${head}${say('Con tìm đủ ý rồi! Đây là <b>bài mẫu</b>. Con đọc to, rồi <b>chép vào vở 1 lần</b> nhé ✍️')}
      <div class="mo">✏️ Cách mở đầu: <i>${q.mo}</i></div>
      <div class="mau"><div class="row between" style="margin-bottom:6px"><b>📄 Bài mẫu</b>${sayBtn(q.mau)}</div>${q.mau}</div>`;
  }
  return head;
}

function vFinish() {
  const stars = L.stars;
  return `<div class="result">
    <div class="stars3">${[1, 2, 3].map(i => `<span class="${i <= stars ? '' : 'off'}">⭐</span>`).join('')}</div>
    <h2 class="h1">${stars === 3 ? 'Xuất sắc!' : stars === 2 ? 'Làm tốt lắm!' : 'Con đã cố gắng rồi!'}</h2>
    ${say(stars === 3 ? `Con làm ${qlbl(L.q)} đúng ngay từ đầu. Giỏi quá!` : `Con đã hoàn thành ${qlbl(L.q)}. Lần sau làm lại sẽ <b>nhớ hơn nữa</b>! Mưa dầm thấm lâu mà 🌧️`)}
    <div class="stack" style="width:100%">
      ${L.nextN ? `<button class="btn block" data-act="start" data-n="${L.nextN}">Học ${qlbl(L.d.qs.find(x => x.n === L.nextN))} ➜</button>` : `<button class="btn gold block" data-act="review">🔁 Ôn lại ${L.d.name}</button>`}
      <button class="btn ghost block" data-act="back">Về lộ trình</button>
    </div></div>`;
}

function finishLesson() {
  if (L.quick) return finishQuick();
  const p = prof();
  const stars = L.miss === 0 ? 3 : L.miss <= 2 ? 2 : 1;
  const id = qid(L.d, L.q);
  p.done[id] = Math.max(p.done[id] || 0, stars);
  const now = Date.now();
  L.q.kn.forEach(k => { const s = p.seen[k] || { c: 0 }; p.seen[k] = { c: s.c + 1, t: now }; });
  save();
  L.stars = stars; L.finished = true;
  if (CLK().used >= DB.cfg.limit * 60 && DB.cfg.limit) lockNow();
  const idx = L.d.qs.indexOf(L.q);
  const nx = L.d.qs.slice(idx + 1).find(q => !p.done[qid(L.d, q)]) || L.d.qs[idx + 1];
  L.nextN = nx ? nx.n : null;
  render(); window.scrollTo(0, 0);
}

/* ---------- xử lí câu trả lời ---------- */
function wrong(st, hintNow) {
  L.miss++;
  st.msg = { text: pick(SOFT), hint: hintNow };
}
function onMcq(i) {
  const q = L.q, st = L.st;
  if (i === q.ans) { st.solved = true; st.msg = { kind: 'good', text: `✅ <b>${pick(CHEER)}</b> ${q.why || ''}` }; return; }
  st.wrong.push(i); wrong(st, true);
  if (st.wrong.length >= Math.min(2, q.opts.length - 1)) {
    st.solved = true;
    st.msg = { kind: 'good', text: `👉 Đáp án đúng là <b>${LETTERS[q.ans]}</b>. ${q.why || ''} Lần sau con sẽ nhớ!` };
  }
}
function onTf(i, v) {
  const q = L.q, st = L.st, right = q.items[i][1];
  st.ans[i] = right; // chỉ có 2 lựa chọn: sai thì hiện luôn đáp án đúng kèm lời nhắc
  if (v === right) { st.msg = null; return; }
  st.wrong[i].push(v); L.miss++;
  st.msg = { i, text: `Chưa đúng rồi 💛 Ý ${q.tfl ? i + 1 : LETTERS[i]} là <b>${right ? 'ĐÚNG (' + (q.tfl || 'Đ')[0] + ')' : 'SAI (' + (q.tfl || ['', 'S'])[1] + ')'}</b>.`, hint: true };
}
function onFill(w) {
  const st = L.st, b = st.blanks[st.cur];
  const usedInGroup = b.g ? st.vals.filter((v, k) => st.blanks[k].g === b.g) : [];
  if (b.acc.includes(w) && !usedInGroup.includes(w)) {
    st.vals.push(w); st.cur++; st.tries = 0; st.bad = null; st.msg = null;
  } else {
    st.tries++; st.bad = w; wrong(st, st.tries >= 2);
    if (st.tries >= 3) {
      const right = b.acc.find(a => !usedInGroup.includes(a));
      st.vals.push(right); st.cur++; st.tries = 0; st.bad = null;
      st.msg = { kind: 'good', text: `👉 Ô này điền <b>${esc(right)}</b>. Con đọc lại câu đó nhé!` };
    }
  }
}
function onMatch(j) {
  const q = L.q, st = L.st, i = st.sel;
  if (q.pairs[i] === j) {
    st.done[i] = j; st.tries = 0; st.bad = null; st.msg = null;
    const n = st.done.findIndex(x => x === null); st.sel = n < 0 ? 0 : n;
  } else {
    st.tries++; st.bad = j; wrong(st, true);
    if (st.tries >= 2) {
      st.done[i] = q.pairs[i]; st.tries = 0; st.bad = null;
      st.msg = { kind: 'good', text: `👉 Ý ${i + 1} nối với <b>${esc(q.right[q.pairs[i]])}</b>.` };
      const n = st.done.findIndex(x => x === null); st.sel = n < 0 ? 0 : n;
    }
  }
}
function onOrder(i) {
  const q = L.q, st = L.st, w = q.words[i], k = st.built.length;
  const fits = q.ans.filter(a => a.slice(0, k).every((x, j) => x === st.built[j]));
  if (fits.some(a => a[k] === w)) { st.built.push(w); st.usedT.push(i); st.tries = 0; st.bad = null; st.msg = null; return; }
  st.tries++; st.bad = i; wrong(st, st.tries >= 2);
  if (st.tries >= 3) {
    const need = fits[0][k];
    const j = q.words.findIndex((x, idx) => x === need && !st.usedT.includes(idx));
    st.built.push(need); st.usedT.push(j); st.tries = 0; st.bad = null;
    st.msg = { kind: 'good', text: `👉 Thẻ tiếp theo là <b>${esc(need)}</b>.` };
  }
}
function onIdea(i) {
  const q = L.q, st = L.st;
  if (q.ideas[i][1]) {
    st.ok.push(i); st.msg = null;
    if (st.ok.length === q.ideas.filter(x => x[1]).length) st.phase = 'model';
  } else { st.no.push(i); L.miss++; st.msg = { text: 'Ý này <b>chưa đúng</b>, con chọn ý khác nhé 💛' }; }
}

/* =========================================================
   ÔN NHANH (hỏi 2 lựa chọn từ thẻ nhớ)
   ========================================================= */
let Q = null;
function startQuiz() {
  const s = subj(UI.sid), d = de(s, UI.did);
  const ids = [];
  d.qs.forEach(q => q.kn.forEach(k => { if (!ids.includes(k) && k !== 'tat_ca') ids.push(k); }));
  Q = { list: shuffle(ids).slice(0, 8).map(k => ({ k, opts: shuffle([0, 1]), ans: null })), i: 0, right: 0, d };
  go({ view: 'quiz' });
}
function vQuiz() {
  if (!Q) return vPath();
  if (Q.i >= Q.list.length) {
    return `<div class="result"><div class="bigemoji">🏆</div><h2 class="h1">Ôn xong rồi!</h2>
      ${say(`Con nhớ được <b>${Q.right}/${Q.list.length}</b> thẻ và được thêm <b>${Q.right} ⭐</b>. Ngày mai mình ôn tiếp nhé, mỗi ngày một chút là nhớ lâu!`)}
      <div class="stack" style="width:100%"><button class="btn block" data-act="review">🔁 Ôn thêm lượt nữa</button><button class="btn ghost block" data-act="back">Về lộ trình</button></div></div>`;
  }
  const it = Q.list[Q.i], k = KN[it.k];
  const pct = Q.i / Q.list.length * 100;
  let body;
  if (it.ans == null) {
    body = `<div class="card stack"><div class="row"><span style="font-size:40px">${k.ic}</span><b class="h3" style="flex:1">${k.quick[0]}</b>${sayBtn(k.quick[0], k.qlang)}</div>
      <div class="opts">${it.opts.map((o, x) => `<button class="opt" data-act="qz" data-o="${o}"><span class="L">${LETTERS[x]}</span><span>${k.quick[o + 1]}</span></button>`).join('')}</div></div>`;
  } else {
    body = `${say(it.ans ? `<b>${pick(CHEER)}</b> +1 ⭐` : 'Không sao! Cùng đọc lại thẻ này nhé 💛')}${knCard(it.k, { mini: true })}`;
  }
  return `<div class="ptop"><button class="x" data-act="back" aria-label="Thoát">✕</button><div class="prog"><i style="width:${pct}%"></i></div></div>
    <div class="steplbl"><span class="dot">🔁</span>Ôn lại ${Q.d.name} · ${Q.i + 1}/${Q.list.length}</div>
    <div class="stack rise">${body}</div>
    ${it.ans != null ? `<div class="footer"><div class="in"><button class="btn block" data-act="qnext">Tiếp tục ➜</button></div></div>` : ''}`;
}

/* =========================================================
   HẸN GIỜ NGHỈ: học quá giới hạn → màn hình khóa "Nghỉ ngơi"
   (lưu trong máy, tải lại trang hay đổi tên bạn vẫn bị khóa)
   ========================================================= */
DB.cfg = Object.assign({ limit: 30, rest: 15 }, DB.cfg || {});
const CLK = () => (DB.clock = DB.clock || { used: 0, lockUntil: 0, warned: false });
const isLocked = () => CLK().lockUntil > Date.now();
const GRACE = 5 * 60; // làm nốt câu đang dở, tối đa 5 phút
function lockNow() {
  const c = CLK(), r = DB.cfg.rest;
  let until;
  if (r > 0) until = Date.now() + r * 60000;
  else { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(6, 0, 0, 0); until = d.getTime(); }
  c.lockUntil = until; c.used = 0; c.warned = false; save();
  stopSpeak();
  L = null; Q = null; UI.view = UI.pid ? 'subjects' : 'home';
  history.replaceState({ view: UI.view, pid: UI.pid, sid: UI.sid, did: UI.did }, '');
  render(); window.scrollTo(0, 0);
}
function unlock() { const c = CLK(); c.lockUntil = 0; c.used = 0; c.warned = false; save(); }
let lastTick = Date.now(), wasLocked = isLocked(), saveCount = 0;
setInterval(() => {
  const now = Date.now(), dt = Math.min(now - lastTick, 5000) / 1000; lastTick = now;
  const c = CLK();
  if (isLocked()) { if (!UI.gate && !UI.parent) { const el = document.getElementById('lockleft'); if (el) el.textContent = fmtLeft(c.lockUntil - now); } wasLocked = true; return; }
  if (wasLocked) { wasLocked = false; c.used = 0; save(); render(); return; }
  if (!DB.cfg.limit || document.visibilityState !== 'visible' || UI.parent || UI.gate) return;
  c.used += dt;
  if (++saveCount % 10 === 0) save();
  const lim = DB.cfg.limit * 60;
  if (!c.warned && c.used >= lim - 300 && lim > 300) { c.warned = true; save(); toast('⏳ Còn 5 phút nữa là đến giờ nghỉ nhé!'); }
  const inLesson = UI.view === 'lesson' && L && !L.finished;
  if (c.used >= lim && (!inLesson || c.used >= lim + GRACE)) lockNow();
  else if (c.used >= lim && inLesson && !document.querySelector('.overtime')) {
    const t = document.querySelector('.ptop'); if (t) t.insertAdjacentHTML('afterend', '<div class="helpbox info overtime">⏰ Đã đủ ' + DB.cfg.limit + ' phút rồi! Con làm nốt câu này rồi nghỉ nhé.</div>');
  }
}, 1000);
window.addEventListener('storage', e => { if (e.key === KEY) { const d = load(); DB.clock = d.clock; DB.cfg = Object.assign(DB.cfg, d.cfg || {}); render(); } });

function fmtLeft(ms) {
  const m = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(m / 3600), mm = Math.floor(m % 3600 / 60), ss = m % 60;
  return h ? `${h} giờ ${mm} phút` : `${mm}:${String(ss).padStart(2, '0')}`;
}
function vLock() {
  const c = CLK();
  const tomorrow = DB.cfg.rest === 0;
  return `<div class="result lock">
    <div class="bigemoji">😴${MASCOT}</div>
    <h2 class="h1">Giờ nghỉ rồi!</h2>
    ${say(`Con đã học <b>${DB.cfg.limit} phút</b> rồi, giỏi lắm! Bây giờ mình <b>nghỉ ngơi</b> cho mắt và đầu óc thư giãn nhé.`)}
    <div class="card stack center"><span class="muted" style="font-weight:800">${tomorrow ? 'Con học tiếp vào sáng mai nhé' : 'Con học tiếp được sau'}</span>
      <span class="lockleft" id="lockleft">${tomorrow ? '' : fmtLeft(c.lockUntil - Date.now())}</span></div>
    <div class="card stack" style="text-align:left">
      <b class="h3">Trong lúc nghỉ, con hãy:</b>
      <div>👀 Nhìn ra xa (cây xanh, bầu trời) một lúc</div>
      <div>💧 Uống một cốc nước</div>
      <div>🤸 Đứng dậy vươn vai, đi lại</div>
      <div>🗣️ Đọc to cho bố mẹ nghe 1 câu thần chú vừa học</div>
    </div>
    <button class="linkbtn" data-act="gate" data-for="unlock">🔓 Bố mẹ mở khóa</button>
  </div>`;
}
function newGate(f) { const a = 12 + Math.floor(Math.random() * 18), b = 12 + Math.floor(Math.random() * 7); return { a, b, for: f }; }
function vGate() {
  const g = UI.gate;
  return `<div class="hero"><div style="font-size:56px">👨‍👩‍👧</div><h2 class="h2">Phần dành cho bố mẹ</h2></div>
  <form class="card stack" data-form="gate">
    <p style="font-weight:700">Để tiếp tục, bố mẹ hãy tính:</p>
    <div class="center h1">${g.a} × ${g.b} = ?</div>
    <input class="input center" name="ans" inputmode="numeric" pattern="[0-9]*" autocomplete="off" autofocus aria-label="Kết quả">
    ${g.err ? '<div class="helpbox">Chưa đúng, bố mẹ thử phép tính mới nhé.</div>' : ''}
    <button class="btn block" type="submit">Xác nhận</button>
    <button class="btn ghost block" type="button" data-act="gateCancel">Quay lại</button>
  </form>`;
}
function vParent() {
  const c = CLK(), cfg = DB.cfg;
  const chip = (act, v, cur, lbl) => `<button class="chip ${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${lbl}</button>`;
  return `<div class="hero"><div style="font-size:56px">⚙️</div><h2 class="h2">Cài đặt cho bố mẹ</h2></div>
  <div class="card stack">
    <b class="h3">⏱️ Mỗi lượt học tối đa</b>
    <div class="chips">${[15, 20, 30, 45, 60].map(v => chip('cfgLimit', v, cfg.limit, v + ' phút')).join('')}${chip('cfgLimit', 0, cfg.limit, 'Không giới hạn')}</div>
    <p class="small muted">Chỉ tính lúc app đang mở trên màn hình. Trước 5 phút, app nhắc con. Nếu đang làm dở một câu, con được làm nốt (tối đa thêm 5 phút) rồi mới khóa.</p>
  </div>
  <div class="card stack">
    <b class="h3">😴 Sau đó nghỉ</b>
    <div class="chips">${[10, 15, 30, 60].map(v => chip('cfgRest', v, cfg.rest, v + ' phút')).join('')}${chip('cfgRest', 0, cfg.rest, 'Đến sáng mai')}</div>
  </div>
  <div class="card stack">
    <div>Lượt này con đã học: <b>${Math.floor(c.used / 60)} phút</b>${isLocked() ? ' · <b>đang khóa</b>' : ''}</div>
    <button class="btn ghost block" data-act="cfgReset">${isLocked() ? '🔓 Mở khóa ngay' : '↺ Đặt lại giờ (bắt đầu lượt mới)'}</button>
  </div>
  ${QUICK || DB.profiles.some(p => p.money) ? `<div class="card stack">
    <b class="h3">💰 Tiền thưởng (bản Làm nhanh)</b>
    <p class="small muted">Mỗi đề con làm xong lần đầu được ${vnd(REWARD)} và 1 lượt đua xe. Làm lại đề cũ chỉ được thêm lượt đua xe.</p>
    ${DB.profiles.map(p => `<div class="row between"><span>${ava(p.ava, 'sm')} <b>${esc(p.name)}</b>: <b>${vnd(p.money)}</b> · 🏎️ ${p.tickets || 0} lượt</span>${p.money ? `<button class="chip" data-act="payOut" data-id="${p.id}">Đã trả, về 0</button>` : ''}</div>`).join('')}
  </div>` : ''}
  <button class="btn block" data-act="parentDone">Xong</button>`;
}

/* =========================================================
   BẢN LÀM NHANH: làm thẳng cả đề → thưởng 10.000đ → đua xe
   ========================================================= */
const qdone = (p, d) => d.qs.filter(q => (p.qd || {})[qid(d, q)]).length;
function vSubjectsQ() {
  const p = prof();
  return `${topbar(false)}
  ${say(`Chào <b>${esc(p.name)}</b>! Chọn môn rồi <b>làm đề luôn</b> nhé. Làm xong mỗi đề con được thưởng <b>💰 ${vnd(REWARD)}</b> và chơi <b>đua xe 🏎️</b>!`)}
  ${(p.tickets || 0) > 0 ? `<button class="btn gold block" data-act="raceGo">🏎️ Chơi đua xe (còn ${p.tickets} lượt)</button>` : ''}
  <div class="stack">
  ${SUBJECTS.map(s => {
    const fin = s.des.filter(d => (p.paid || {})[d.id]).length;
    return `<button class="subj" style="--c:${s.c}" data-act="openPath" data-sid="${s.id}"><span class="ic">${s.ic}</span>
      <span class="tx"><b>${s.name}</b><span class="small muted">${s.des.length} đề · đã xong ${fin}/${s.des.length} đề</span><span class="bar"><i style="width:${fin / s.des.length * 100}%"></i></span></span><span class="go">›</span></button>`;
  }).join('')}
  </div>`;
}
function vPathQ() {
  const p = prof(), s = subj(UI.sid);
  const d = de(s, UI.did) || s.des[0];
  UI.did = d.id;
  const at = ((p.qrun || {})[d.id]) || 0;
  const paid = (p.paid || {})[d.id];
  return `${topbar(true)}
  <div class="world" style="--c:${s.c}"><span class="big">${s.ic}</span><div style="flex:1"><div class="t">${s.name}</div><div class="s">${d.name}: ${d.qs.length} câu</div></div></div>
  ${s.des.length > 1 ? `<div class="tabs" style="--c:${s.c}">${s.des.map(x => `<button class="${x.id === d.id ? 'on' : ''}" data-act="tab" data-did="${x.id}">${x.name}<small>${(p.paid || {})[x.id] ? '✅ xong' : x.qs.length + ' câu'}</small></button>`).join('')}</div>` : ''}
  <div class="card stack center">
    <div style="font-size:44px">${paid ? '✅' : '🎁'}</div>
    <b class="h3">${paid ? `Con đã làm xong ${d.name} và nhận ${vnd(REWARD)} rồi!` : `Làm xong ${d.name}: thưởng 💰 ${vnd(REWARD)} + 1 lượt đua xe 🏎️`}</b>
    ${paid ? '<p class="small muted">Làm lại để nhớ lâu hơn, xong vẫn được thêm 1 lượt đua xe nhé.</p>' : ''}
    ${at > 0 && at < d.qs.length
      ? `<button class="btn block" data-act="qstart" data-i="${at}">▶ Làm tiếp từ câu ${at + 1}/${d.qs.length}</button>
         <button class="btn ghost block" data-act="qstart" data-i="0">↺ Làm lại từ câu 1</button>`
      : `<button class="btn block" data-act="qstart" data-i="0">▶ Bắt đầu làm ${d.name}</button>`}
  </div>
  ${d.note ? `<p class="note">${d.note}</p>` : ''}`;
}
function startQuick(i) {
  const p = prof(), s = subj(UI.sid), d = de(s, UI.did);
  const q = d.qs[i];
  L = { s, d, q, qi: i, quick: true, steps: [{ k: 'do' }], i: 0, miss: 0, st: initDo(q), finished: false };
  p.last = { sid: s.id, did: d.id }; p.qrun = p.qrun || {}; p.qrun[d.id] = i; save();
  if (UI.view === 'lesson') { L.anim = -1; render(); window.scrollTo(0, 0); } else go({ view: 'lesson' });
}
let RW = null; // phần thưởng vừa nhận
function finishQuick() {
  const p = prof(), d = L.d;
  p.qd = p.qd || {}; p.qd[qid(d, L.q)] = 1;
  const n = L.qi + 1;
  if (n < d.qs.length) { p.qrun[d.id] = n; save(); return startQuick(n); }
  p.qrun[d.id] = 0; p.paid = p.paid || {};
  const first = !p.paid[d.id];
  if (first) { p.paid[d.id] = 1; p.money = (p.money || 0) + REWARD; }
  p.tickets = (p.tickets || 0) + 1;
  save();
  RW = { first, s: L.s, d };
  L = null;
  history.replaceState({ view: 'reward', pid: UI.pid, sid: UI.sid, did: UI.did }, '');
  UI.view = 'reward';
  if (CLK().used >= DB.cfg.limit * 60 && DB.cfg.limit) lockNow();
  render(); window.scrollTo(0, 0);
}
function vReward() {
  const p = prof();
  if (!RW) return vPathQ();
  return `<div class="result">
    <div class="bigemoji">${RW.first ? '💰' : '🏁'}</div>
    <h2 class="h1">${RW.first ? `Con được thưởng ${vnd(REWARD)}!` : 'Con làm xong đề rồi!'}</h2>
    ${say(RW.first
      ? `Con đã làm xong <b>${RW.s.name} · ${RW.d.name}</b>. Giỏi quá! Tiền thưởng của con bây giờ là <b>${vnd(p.money)}</b>. Nhớ khoe bố mẹ nhé!`
      : `Con đã làm lại <b>${RW.s.name} · ${RW.d.name}</b>. Đề này con đã nhận thưởng rồi, lần này con được thêm <b>1 lượt đua xe</b>!`)}
    <div class="stack" style="width:100%">
      <button class="btn gold block" data-act="raceGo">🏎️ Chơi đua xe ngay!</button>
      <button class="btn ghost block" data-act="back">Để sau, về chọn đề</button>
    </div></div>`;
}

/* ----- Game đua xe 2D (con luôn về nhất) ----- */
const TRACKS = [
  { name: 'Phố phường', ic: '🏙️', road: '#5B5F66', edge: '#F2C94C', side: '#8BC34A', sky: '#BFE3FF', deco: ['🏢', '🌳', '🏠', '🌳', '🏫', '🚦'] },
  { name: 'Sa mạc', ic: '🏜️', road: '#B98B57', edge: '#FFF3D6', side: '#F3D9A4', sky: '#FFE4B0', deco: ['🌵', '🐪', '🪨', '🌵', '🌴', '☀️'] },
  { name: 'Đường tuyết', ic: '❄️', road: '#8FA6BD', edge: '#FFFFFF', side: '#F4F8FB', sky: '#DDEBF8', deco: ['🌲', '⛄', '🌲', '🏔️', '🎄', '❄️'] },
];
const CAR_COL = ['#E74C3C', '#3498DB', '#9B59B6', '#F39C12'];
const RACE_LEN = 2600;
let G = null;
function vRace() {
  const p = prof();
  if (!G) G = { phase: 'pick' };
  if (G.phase === 'pick') {
    const t = p.tickets || 0;
    return `${topbar(true)}
    ${say(t ? `Con có <b>${t} lượt</b> đua xe. Chọn một đường đua nhé! Đua cùng <b>${RIVALS.join(', ')}</b>.` : 'Con hết lượt đua rồi. <b>Làm xong một đề</b> để có thêm lượt nhé!')}
    <div class="stack">${TRACKS.map((tr, i) => `<button class="subj" style="--c:${['#5B5F66', '#C08A3E', '#4A8FD0'][i]}" data-act="track" data-t="${i}" ${t ? '' : 'disabled'}><span class="ic">${tr.ic}</span><span class="tx"><b>${tr.name}</b><span class="small muted">${['Đường phố, nhà cao tầng', 'Cát vàng, xương rồng, lạc đà', 'Tuyết trắng, cây thông'][i]}</span></span><span class="go">›</span></button>`).join('')}</div>`;
  }
  if (G.phase === 'done') {
    return `<div class="result"><div class="bigemoji">🏆</div><h2 class="h1">${esc(p.name)} về NHẤT!</h2>
      <div class="card stack" style="width:100%">${G.rank.map((n, i) => `<div class="row between rankrow ${i === 0 ? 'me' : ''}"><b>${['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i]} ${esc(n)}</b><span class="small muted">${i === 0 ? 'Vô địch!' : 'Về thứ ' + (i + 1)}</span></div>`).join('')}</div>
      ${say(`Con lái giỏi quá! ${(p.tickets || 0) ? `Con còn <b>${p.tickets} lượt</b> đua nữa.` : 'Làm xong đề tiếp theo để có thêm lượt đua nhé!'}`)}
      <div class="stack" style="width:100%">
        ${(p.tickets || 0) ? '<button class="btn gold block" data-act="racePick">🏁 Đua tiếp</button>' : ''}
        <button class="btn block" data-act="home2">📚 Làm đề tiếp</button>
      </div></div>`;
  }
  return `<div class="racewrap">
    <div class="racehud"><b>${TRACKS[G.t].ic} ${TRACKS[G.t].name}</b><span id="rcpos"></span></div>
    <canvas id="rc"></canvas>
    <button class="btn gold block gas" data-hold="1">🚀 Giữ để TĂNG TỐC</button>
    <p class="small muted center" style="font-weight:700">Giữ nút (hoặc phím cách / mũi tên ➜) để xe chạy nhanh hơn</p></div>`;
}
function raceStart(t) {
  const p = prof();
  if (!(p.tickets > 0)) return;
  p.tickets--; save();
  const deco = [];
  for (let x = -300; x < RACE_LEN + 1200; x += 90 + Math.random() * 120) deco.push({ x, top: Math.random() < 0.5, e: TRACKS[t].deco[Math.floor(Math.random() * TRACKS[t].deco.length)] });
  G = {
    phase: 'count', t, t0: performance.now(), last: 0, boost: false, deco,
    me: { pos: 0, v: 0 },
    opp: (rk => RIVALS.map((n, i) => ({ name: n, pos: 0, v: 0, col: CAR_COL[i], rk: rk[i], base: 118 + Math.random() * 18, ph: Math.random() * 6 })))(shuffle([0, 1, 2, 3])),
  };
  render();
}
function raceBind() {
  if (!G || (G.phase !== 'count' && G.phase !== 'run')) return;
  if (!G.loop) { G.loop = true; G.last = performance.now(); requestAnimationFrame(raceTick); }
}
function raceTick(now) {
  if (!G || !G.loop) return;
  const cv = document.getElementById('rc');
  if (!cv || UI.view !== 'race') { G.loop = false; return; }
  const dt = Math.min(0.05, (now - G.last) / 1000); G.last = now;
  const cnt = 3 - (now - G.t0) / 1000;
  if (G.phase === 'count' && cnt <= 0) G.phase = 'run';
  if (G.phase === 'run') raceStep(dt, now);
  raceDraw(cv, cnt);
  if (G.phase === 'done') { G.loop = false; setTimeout(() => { if (UI.view === 'race') { render(); window.scrollTo(0, 0); } }, 900); return; }
  requestAnimationFrame(raceTick);
}
function raceStep(dt, now) {
  const me = G.me;
  const target = G.boost ? 175 : 105;
  me.v += (target - me.v) * Math.min(1, dt * 2.5);
  me.pos += me.v * dt;
  const prog = Math.min(1, me.pos / RACE_LEN);
  G.opp.forEach(o => {
    o.v = o.base + Math.sin(now / 900 + o.ph) * 22;
    o.pos += o.v * dt;
    // giữ cuộc đua hấp dẫn nhưng con luôn thắng: đối thủ có thể dẫn lúc đầu, về cuối luôn ở phía sau
    const lead = (1 - prog) * 140 - prog * (25 + o.rk * 22);
    o.pos = Math.min(o.pos, me.pos + lead);
    o.pos = Math.max(o.pos, me.pos - 70 - o.rk * 28); // bám sát để cuộc đua luôn gay cấn
  });
  if (me.pos >= RACE_LEN) {
    G.phase = 'done';
    const others = G.opp.slice().sort((a, b) => b.pos - a.pos).map(o => o.name);
    G.rank = [prof().name, ...others];
  }
}
function raceDraw(cv, cnt) {
  const W = Math.min(560, cv.parentElement.clientWidth), H = Math.round(W * 0.72);
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tr = TRACKS[G.t], me = G.me;
  const S = W / 420; // tỉ lệ vẽ
  const cam = me.pos - W * 0.3 / S;
  const X = wx => (wx - cam) * S;
  const top = H * 0.2, bot = H * 0.86, lanes = 5, lh = (bot - top) / lanes;
  c.fillStyle = tr.sky; c.fillRect(0, 0, W, top);
  c.fillStyle = tr.side; c.fillRect(0, top - 8 * S, W, 8 * S); c.fillRect(0, bot, W, H - bot);
  c.fillStyle = tr.road; c.fillRect(0, top, W, bot - top);
  c.fillStyle = tr.edge; c.fillRect(0, top, W, 3 * S); c.fillRect(0, bot - 3 * S, W, 3 * S);
  // vạch chia làn
  c.fillStyle = 'rgba(255,255,255,.55)';
  for (let l = 1; l < lanes; l++) for (let x = Math.floor(cam / 60) * 60; x < cam + W / S + 60; x += 60) c.fillRect(X(x), top + l * lh - 1.5 * S, 30 * S, 3 * S);
  // vạch xuất phát và đích (ô cờ)
  [[0, false], [RACE_LEN + 60, true]].forEach(([wx, fin]) => {
    const x0 = X(wx), sq = 8 * S;
    if (x0 < -40 || x0 > W + 40) return;
    for (let y = top, k = 0; y < bot; y += sq, k++) for (let j = 0; j < (fin ? 3 : 1); j++) { c.fillStyle = (k + j) % 2 ? '#111' : '#fff'; c.fillRect(x0 + j * sq, y, sq, sq); }
  });
  // cảnh hai bên
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `${Math.round(26 * S)}px sans-serif`;
  G.deco.forEach(d => { const x = (d.x - cam * 0.9) * S; if (x > -40 && x < W + 40) c.fillText(d.e, x, d.top ? top - 22 * S : bot + (H - bot) / 2); });
  // xe: Khánh, Sang, CON, Hưng, Mai
  const order = [G.opp[0], G.opp[1], null, G.opp[2], G.opp[3]];
  order.forEach((o, l) => {
    const isMe = !o, pos = isMe ? me.pos : o.pos;
    const cx = X(pos + 60), cy = top + lh * (l + 0.5);
    raceCar(c, cx, cy, S, isMe ? '#1F9E78' : o.col, isMe ? prof().name : o.name, isMe, G.phase === 'run' ? (isMe ? me.v : o.v) : 0);
  });
  // bản đồ nhỏ
  const mx = 12, mw = W - 24, my = 10 * S;
  c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(mx, my - 4, mw, 8);
  [...G.opp.map(o => [o.pos, o.col]), [me.pos, '#1F9E78']].forEach(([ps, col]) => {
    c.fillStyle = col; c.beginPath(); c.arc(mx + mw * Math.min(1, ps / RACE_LEN), my, col === '#1F9E78' ? 7 : 5, 0, 7); c.fill();
  });
  c.font = `${Math.round(14 * S)}px sans-serif`; c.fillText('🏁', mx + mw - 4, my + 14 * S);
  const pl = 1 + G.opp.filter(o => o.pos > me.pos).length;
  const hud = document.getElementById('rcpos'); if (hud) hud.textContent = G.phase === 'run' ? `Hạng ${pl}/5` : '';
  if (G.phase === 'count') {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff'; c.font = `800 ${Math.round(90 * S)}px "Baloo 2", sans-serif`;
    c.fillText(cnt > 0 ? String(Math.ceil(cnt)) : 'GO!', W / 2, H / 2);
  }
}
function raceCar(c, x, y, S, col, name, isMe, v) {
  const w = 58 * S, h = 26 * S;
  if (v > 120) { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2 * S; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - w / 2 - 8 * S - k * 6 * S, y - 8 * S + k * 8 * S); c.lineTo(x - w / 2 - 26 * S - k * 6 * S, y - 8 * S + k * 8 * S); c.stroke(); } }
  c.fillStyle = '#222';
  [[-w * 0.3, -h / 2], [w * 0.3, -h / 2], [-w * 0.3, h / 2], [w * 0.3, h / 2]].forEach(([dx, dy]) => { c.beginPath(); c.ellipse(x + dx, y + dy, 7 * S, 4 * S, 0, 0, 7); c.fill(); });
  c.fillStyle = col; rr(c, x - w / 2, y - h / 2, w, h, 9 * S); c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)'; rr(c, x - 2 * S, y - h / 2 + 4 * S, 16 * S, h - 8 * S, 5 * S); c.fill();
  c.fillStyle = '#FFE066'; c.fillRect(x + w / 2 - 4 * S, y - h / 2 + 3 * S, 4 * S, 5 * S); c.fillRect(x + w / 2 - 4 * S, y + h / 2 - 8 * S, 4 * S, 5 * S);
  c.font = `800 ${Math.round(12 * S)}px "Nunito", sans-serif`;
  const label = isMe ? '⭐ ' + name : name;
  const tw = c.measureText(label).width + 10 * S;
  c.fillStyle = isMe ? '#1F9E78' : 'rgba(0,0,0,.55)'; rr(c, x - tw / 2, y - h / 2 - 17 * S, tw, 15 * S, 7 * S); c.fill();
  c.fillStyle = '#fff'; c.fillText(label, x, y - h / 2 - 9.5 * S);
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const holdOn = e => { if (G && e.target.closest && e.target.closest('[data-hold], #rc')) { G.boost = true; e.preventDefault(); } };
const holdOff = () => { if (G) G.boost = false; };
document.addEventListener('pointerdown', holdOn);
document.addEventListener('pointerup', holdOff);
document.addEventListener('pointercancel', holdOff);
document.addEventListener('keydown', e => { if (G && UI.view === 'race' && (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'ArrowUp')) { G.boost = true; e.preventDefault(); } });
document.addEventListener('keyup', e => { if (G && (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'ArrowUp')) G.boost = false; });
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('[data-hold]')) e.preventDefault(); });

/* =========================================================
   SỰ KIỆN
   ========================================================= */
app.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.dataset.form === 'gate') {
    const v = parseInt(new FormData(e.target).get('ans'), 10);
    const g = UI.gate;
    if (v !== g.a * g.b) { UI.gate = newGate(g.for); UI.gate.err = true; render(); return; }
    UI.gate = null;
    if (g.for === 'unlock') { unlock(); toast('Đã mở khóa. Lượt học mới bắt đầu.'); }
    else UI.parent = true;
    render(); return;
  }
  const name = (new FormData(e.target).get('name') || '').toString().trim();
  if (!name) { toast('Con gõ tên vào ô trống nhé!'); return; }
  const p = { id: 'p' + Date.now().toString(36), name: name.slice(0, 20), ava: UI.newAva, done: {}, seen: {}, bonus: 0, last: null };
  DB.profiles.push(p); save();
  UI.adding = false;
  go({ view: 'subjects', pid: p.id });
});

app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'del') { e.stopPropagation(); }
  switch (a) {
    case 'gate': UI.gate = newGate(b.dataset.for); render(); return;
    case 'gateCancel': UI.gate = null; render(); return;
    case 'cfgLimit': DB.cfg.limit = +b.dataset.v; save(); render(); return;
    case 'cfgRest': DB.cfg.rest = +b.dataset.v; save(); render(); return;
    case 'cfgReset': unlock(); toast('Đã đặt lại: bắt đầu lượt học mới.'); render(); return;
    case 'parentDone': UI.parent = false; render(); return;
    case 'payOut': { const p = DB.profiles.find(x => x.id === b.dataset.id); if (p) { p.money = 0; save(); toast('Đã đặt lại tiền thưởng về 0đ.'); } render(); return; }
  }
  if (isLocked() || UI.gate || UI.parent) return;
  switch (a) {
    case 'say': { const x = SAY[+b.dataset.i]; speak(x.t, x.lang); return; }
    case 'sayslow': { const x = SAY[+b.dataset.i]; speakSlow(x.t); return; }
    case 'noop': return;
    case 'adding': UI.adding = true; UI.manage = false; render(); return;
    case 'cancelAdd': UI.adding = false; render(); return;
    case 'ava': { const inp = app.querySelector('input[name=name]'); const v = inp ? inp.value : ''; UI.newAva = b.dataset.a; render(); const i2 = app.querySelector('input[name=name]'); if (i2) i2.value = v; return; }
    case 'manage': UI.manage = !UI.manage; render(); return;
    case 'del': {
      const p = DB.profiles.find(x => x.id === b.dataset.id);
      if (p && confirm(`Xóa tên "${p.name}" và toàn bộ sao, tiến độ học? (Không lấy lại được)`)) { DB.profiles = DB.profiles.filter(x => x !== p); save(); if (!DB.profiles.length) UI.manage = false; render(); }
      return;
    }
    case 'enter': go({ view: 'subjects', pid: b.dataset.id }); return;
    case 'home': go({ view: 'home', pid: null, sid: null, did: null, manage: false, adding: false }); return;
    case 'back': stopSpeak(); history.back(); return;
    case 'openPath': {
      const s = subj(b.dataset.sid), p = prof();
      const keep = p.last && p.last.sid === s.id && de(s, p.last.did) ? p.last.did : s.des[0].id;
      go({ view: 'path', sid: s.id, did: b.dataset.did || keep }); return;
    }
    case 'tab': UI.did = b.dataset.did; history.replaceState({ view: UI.view, pid: UI.pid, sid: UI.sid, did: UI.did }, ''); prof().last = { sid: UI.sid, did: UI.did }; save(); render(); return;
    case 'cards': go({ view: 'cards' }); return;
    case 'start':
      if (UI.view === 'lesson') { history.replaceState({ view: 'path', pid: UI.pid, sid: UI.sid, did: UI.did }, ''); UI.view = 'path'; }
      startLesson(+b.dataset.n); return;
    case 'review':
      if (UI.view === 'lesson' || UI.view === 'quiz') { history.replaceState({ view: 'path', pid: UI.pid, sid: UI.sid, did: UI.did }, ''); UI.view = 'path'; }
      startQuiz(); return;
    case 'qstart': startQuick(+b.dataset.i); return;
    case 'raceGo': G = null; go({ view: 'race' }); return;
    case 'track': raceStart(+b.dataset.t); return;
    case 'racePick': G = { phase: 'pick' }; render(); return;
    case 'home2': G = null; go({ view: 'subjects' }); return;
    case 'quit': stopSpeak(); L = null; if (DB.cfg.limit && CLK().used >= DB.cfg.limit * 60) lockNow(); history.back(); return;
  }
  /* trong bài học */
  if (UI.view === 'lesson' && L) {
    const step = L.steps[L.i];
    if (a === 'next') {
      stopSpeak();
      if (L.i + 1 >= L.steps.length) return finishLesson();
      L.i++; render(); window.scrollTo(0, 0); return;
    }
    if (a === 'recall') { step.ans = +b.dataset.o === 0; const p = prof(); const s = p.seen[step.kn]; if (s) { s.c++; s.t = Date.now(); save(); } render(); return; }
    if (a === 'read') { step.reads = Math.max(step.reads, +b.dataset.i); render(); return; }
    if (a === 'mcq') onMcq(+b.dataset.i);
    else if (a === 'tf') onTf(+b.dataset.i, b.dataset.v === '1');
    else if (a === 'fill') onFill(b.dataset.w);
    else if (a === 'msel') { L.st.sel = +b.dataset.i; L.st.bad = null; L.st.tries = 0; }
    else if (a === 'mpick') onMatch(+b.dataset.j);
    else if (a === 'idea') onIdea(+b.dataset.i);
    else if (a === 'ord') onOrder(+b.dataset.i);
    else return;
    render();
    if (doSolved() && L.st.msg == null) { const f = app.querySelector('.footer'); if (f) f.scrollIntoView({ block: 'end' }); }
    return;
  }
  if (UI.view === 'quiz' && Q) {
    if (a === 'qz') { const it = Q.list[Q.i]; it.ans = +b.dataset.o === 0; if (it.ans) { Q.right++; const p = prof(); p.bonus = (p.bonus || 0) + 1; } const s = prof().seen[it.k]; if (s) { s.c++; s.t = Date.now(); } save(); render(); return; }
    if (a === 'qnext') { Q.i++; render(); window.scrollTo(0, 0); return; }
  }
});

/* khởi động */
history.replaceState({ view: 'home' }, '');
render();
})();
