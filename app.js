/* 디어스컴퍼니 비서실 — app.js
   로컬(localStorage) 기본 + 선택적 Supabase REST/Realtime 동기화 */

'use strict';

/* ─────────────────────────── 기본 설정 ─────────────────────────── */

const OWNER = '안지 대표님';

const CATS = {
  '져니': {
    name: '져니',
    coat: '치즈냥',
    coatDetail: '골든 오렌지 태비',
    role: '총괄',
    room: '지휘실',
    note: '일정·견적·정산을 총괄하는 비서실장. 대표님 바로 옆 지휘실에서 대기.',
    colors: { body: '#EFA35A', stripe: '#C97B33', muzzle: '#FFF4E2', inner: '#F2B6A2', eye: '#3C2A18' },
  },
  '뇽일': {
    name: '뇽일',
    coat: '크림냥',
    coatDetail: '크림 화이트 장모',
    role: '부업',
    room: '라운지',
    note: '부업 쪽 아이디어와 수익 정리. 라운지 소파에서 노트북 작업.',
    colors: { body: '#F6E8CE', stripe: '#E3CFAC', muzzle: '#FFFCF4', inner: '#F0C7B4', eye: '#4A3419' },
  },
  '뇽이': {
    name: '뇽이',
    coat: '턱시도냥',
    coatDetail: '블랙 & 화이트',
    role: '외주·마케팅',
    room: '대회의실',
    note: '거래처 미팅과 외주 섭외, 포트폴리오·SNS 마케팅 담당.',
    colors: { body: '#31303A', stripe: '#242430', muzzle: '#FFFDF7', inner: '#E5A6A2', eye: '#241F16' },
  },
  '뇽삼': {
    name: '뇽삼',
    coat: '회색냥',
    coatDetail: '러시안 블루',
    role: '스케줄',
    room: '지휘실',
    note: '촬영 일정과 납기, 미팅 시간을 관리. 데스크에서 캘린더를 붙잡고 있음.',
    colors: { body: '#9DA9B8', stripe: '#8492A3', muzzle: '#EDF1F6', inner: '#D7AEB2', eye: '#6E9B78' },
  },
};

const CAT_NAMES = Object.keys(CATS);
const OWNER_KEY = OWNER;

const ROOMS = {
  '대회의실': {
    emoji: '🎤',
    desc: '거래처·일정 이야기를 나누는 방',
    members: ['져니', '뇽이'],
  },
  '지휘실': {
    emoji: '🎬',
    desc: '촬영 진행과 하루 업무를 지휘하는 방',
    members: ['져니', '뇽삼'],
  },
  '라운지': {
    emoji: '☕',
    desc: '아이디어와 잡담, 부업 이야기',
    members: ['뇽일'],
  },
};
const ROOM_NAMES = Object.keys(ROOMS);

const STATUSES = ['대기', '진행중', '완료'];
const STATUS_CLASS = { '대기': 'st-wait', '진행중': 'st-doing', '완료': 'st-done' };

const LS = {
  messages: 'dears.v1.messages',
  tasks: 'dears.v1.tasks',
  memos: 'dears.v1.memos',
  db: 'dears.v1.db',
  seeded: 'dears.v1.seeded',
};

const TABLES = { messages: 'dears_messages', tasks: 'dears_tasks', memos: 'dears_memos' };

/* ─────────────────────────── 상태 ─────────────────────────── */

const DEFAULT_DB = {
  url: 'https://zzdaajqdklcfbvedqatn.supabase.co',
  key: 'sb_publishable_jDgAU1TZSj752nsDYsyfFA_ZYbnfG0u',
};

const state = {
  tab: 'map',
  room: '대회의실',
  sender: OWNER_KEY,
  catFilter: '전체',
  statusFilter: '전체',
  messages: [],
  tasks: [],
  memos: [],
  db: { url: DEFAULT_DB.url, key: DEFAULT_DB.key },
  live: false,
};

/* ─────────────────────────── 유틸 ─────────────────────────── */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTime(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (sameDay) return hh + ':' + mm;
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hh + ':' + mm;
}

function formatDay(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function sortByTime(list) {
  return list.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}

function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 1900);
}

/* ─────────────────────────── 고양이 아바타 SVG ─────────────────────────── */

function catSVG(name) {
  const c = CATS[name] ? CATS[name].colors : { body: '#ddd', stripe: '#bbb', muzzle: '#fff', inner: '#e9b', eye: '#333' };
  let extra = '';
  if (name === '져니') {
    extra = `
      <path d="M26 18 q3 4 0 8" stroke="${c.stripe}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M32 17 q3 4 0 9" stroke="${c.stripe}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M38 18 q3 4 0 8" stroke="${c.stripe}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  } else if (name === '뇽이') {
    extra = `<path d="M32 20 q5 6 0 13 q-5 -7 0 -13" fill="${c.muzzle}" opacity="0.96"/>`;
  } else if (name === '뇽삼') {
    extra = `
      <path d="M27 19 q2.5 3.5 0 7" stroke="${c.stripe}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M37 19 q2.5 3.5 0 7" stroke="${c.stripe}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  } else if (name === '뇽일') {
    extra = `<ellipse cx="32" cy="37" rx="23" ry="21" fill="none" stroke="${c.stripe}" stroke-width="2.4" opacity="0.55"/>`;
  }

  return `
  <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeHtml(name)} 고양이">
    <rect width="64" height="64" fill="#FFFBF3"/>
    <path d="M13 26 L9.5 9 L26 17.5 Z" fill="${c.body}"/>
    <path d="M51 26 L54.5 9 L38 17.5 Z" fill="${c.body}"/>
    <path d="M15.5 23 L13.5 13.5 L23 18.5 Z" fill="${c.inner}"/>
    <path d="M48.5 23 L50.5 13.5 L41 18.5 Z" fill="${c.inner}"/>
    <ellipse cx="32" cy="37" rx="22.5" ry="20.5" fill="${c.body}"/>
    ${extra}
    <ellipse cx="24" cy="35" rx="3.5" ry="4.3" fill="${c.eye}"/>
    <ellipse cx="40" cy="35" rx="3.5" ry="4.3" fill="${c.eye}"/>
    <circle cx="25.2" cy="33.5" r="1.25" fill="#FFFFFF" opacity="0.92"/>
    <circle cx="41.2" cy="33.5" r="1.25" fill="#FFFFFF" opacity="0.92"/>
    <ellipse cx="32" cy="45.5" rx="9.5" ry="7.5" fill="${c.muzzle}"/>
    <path d="M32 42.4 L29.6 44.7 H34.4 Z" fill="#E08A8A"/>
    <path d="M32 45 q-2.8 3.2 -5.2 0.4" stroke="#C9A88C" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <path d="M32 45 q2.8 3.2 5.2 0.4" stroke="#C9A88C" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function avatarHTML(name) {
  if (name === OWNER_KEY) return '<span class="owner-face">👩🏻‍🎨</span>';
  return catSVG(name);
}

/* ─────────────────────────── 저장소 ─────────────────────────── */

function lsGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function lsSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    /* 저장 공간 부족 등은 조용히 무시 */
  }
}

function loadLocal() {
  state.messages = lsGet(LS.messages, []);
  state.tasks = lsGet(LS.tasks, []);
  state.memos = lsGet(LS.memos, []);
}

function saveLocal() {
  lsSet(LS.messages, state.messages);
  lsSet(LS.tasks, state.tasks);
  lsSet(LS.memos, state.memos);
}

/* ─────────────────────────── Supabase REST ─────────────────────────── */

function sbReady() {
  return !!(state.db.url && state.db.key);
}

function sbHeaders() {
  return {
    apikey: state.db.key,
    Authorization: 'Bearer ' + state.db.key,
    'Content-Type': 'application/json',
  };
}

function sbUrl(path) {
  return state.db.url.replace(/\/+$/, '') + '/rest/v1/' + path;
}

async function sbSelect(table) {
  const res = await fetch(sbUrl(table + '?select=*&order=created_at.asc&limit=1000'), {
    headers: sbHeaders(),
  });
  if (!res.ok) throw new Error('select ' + table + ' ' + res.status);
  return res.json();
}

async function sbInsert(table, row) {
  const res = await fetch(sbUrl(table), {
    method: 'POST',
    headers: Object.assign(sbHeaders(), { Prefer: 'return=representation' }),
    body: JSON.stringify(row),
  });
  if (!res.ok) {
    let detail = '';
    try {
      const j = await res.json();
      detail = j.message || j.hint || '';
    } catch (e) { /* ignore */ }
    throw new Error('insert ' + table + ' ' + res.status + (detail ? ' · ' + detail : ''));
  }
  const rows = await res.json();
  return Array.isArray(rows) ? rows[0] : rows;
}

async function sbPatch(table, id, patch) {
  const res = await fetch(sbUrl(table + '?id=eq.' + encodeURIComponent(id)), {
    method: 'PATCH',
    headers: Object.assign(sbHeaders(), { Prefer: 'return=representation' }),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('patch ' + table + ' ' + res.status);
}

async function sbDelete(table, id) {
  const res = await fetch(sbUrl(table + '?id=eq.' + encodeURIComponent(id)), {
    method: 'DELETE',
    headers: sbHeaders(),
  });
  if (!res.ok) throw new Error('delete ' + table + ' ' + res.status);
}

/* ─────────────────────────── Realtime ─────────────────────────── */

const realtime = {
  ws: null,
  ref: 0,
  retry: 0,
  timer: null,
  closedByUs: false,

  connect() {
    if (!sbReady()) return;
    this.disconnect(true);
    this.closedByUs = false;
    const base = state.db.url.replace(/\/+$/, '').replace(/^http/, 'ws');
    const url = base + '/realtime/v1/websocket?apikey=' + encodeURIComponent(state.db.key) + '&vsn=1.0.0';
    let ws;
    try {
      ws = new WebSocket(url);
    } catch (e) {
      this.scheduleRetry();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.retry = 0;
      this.joinAll();
      setDbPill('live');
    };

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg.event === 'postgres_changes' || msg.event === ' INSERT' || msg.event === 'UPDATE' || msg.event === 'DELETE') {
        scheduleRefresh();
      }
    };

    ws.onclose = () => {
      if (this.closedByUs) return;
      setDbPill('error', '실시간 재연결 중');
      this.scheduleRetry();
    };

    ws.onerror = () => { /* onclose가 이어서 처리 */ };
  },

  joinAll() {
    Object.keys(TABLES).forEach((key) => {
      this.join('realtime:public:' + TABLES[key]);
    });
  },

  join(topic) {
    if (!this.ws || this.ws.readyState !== 1) return;
    this.ref += 1;
    this.ws.send(JSON.stringify({
      topic: topic,
      event: 'phx_join',
      payload: {
        config: {
          broadcast: { self: false },
          presence: { key: '' },
          postgres_changes: [{ event: '*', schema: 'public', table: topic.split(':').pop() }],
        },
        access_token: state.db.key,
      },
      ref: String(this.ref),
    }));
  },

  scheduleRetry() {
    clearTimeout(this.timer);
    const wait = Math.min(30000, 1500 * Math.pow(1.6, this.retry));
    this.retry += 1;
    this.timer = setTimeout(() => this.connect(), wait);
  },

  disconnect(silent) {
    this.closedByUs = true;
    clearTimeout(this.timer);
    if (this.ws) {
      try { this.ws.close(); } catch (e) { /* ignore */ }
      this.ws = null;
    }
    if (!silent) setDbPill('local');
  },
};

let refreshTimer = null;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { syncDown().catch(() => {}); }, 350);
}

/* ─────────────────────────── 동기화 ─────────────────────────── */

async function syncDown() {
  if (!sbReady()) return;
  try {
    const [messages, tasks, memos] = await Promise.all([
      sbSelect(TABLES.messages),
      sbSelect(TABLES.tasks),
      sbSelect(TABLES.memos),
    ]);
    state.messages = messages;
    state.tasks = tasks;
    state.memos = memos;
    state.live = true;
    setDbPill('live');
    renderAll();
  } catch (e) {
    state.live = false;
    setDbPill('error', '연결 확인 필요');
  }
}

let pollTimer = null;
function startPolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(() => {
    if (sbReady() && (!realtime.ws || realtime.ws.readyState !== 1)) syncDown().catch(() => {});
  }, 12000);
}

function setDbPill(mode, text) {
  const pill = $('#dbPill');
  const label = $('#dbPillText');
  if (!pill || !label) return;
  pill.classList.remove('local', 'live', 'error');
  pill.classList.add(mode);
  if (mode === 'live') label.textContent = text || '실시간 DB 연결';
  else if (mode === 'error') label.textContent = text || '연결 오류';
  else label.textContent = text || '로컬 모드';
}

/* ─────────────────────────── 초기 데이터 ─────────────────────────── */

function seedIfEmpty() {
  loadLocal();
  const seen = lsGet(LS.seeded, false);
  if (seen) return;
  lsSet(LS.seeded, true);

  if (!state.tasks.length) {
    const now = Date.now();
    state.tasks = [
      { id: uid(), title: '12월 시즌 화보 견적서 정리', cat: '져니', status: '진행중', due: addDays(2), created_at: new Date(now - 86400000 * 3).toISOString() },
      { id: uid(), title: '무신사 납기 일정 확인 · 촬영 캘린더 업데이트', cat: '뇽일', status: '대기', due: addDays(1), created_at: new Date(now - 86400000 * 2).toISOString() },
      { id: uid(), title: '신규 거래처(브랜드 A) 미팅 자료 준비', cat: '뇽이', status: '대기', due: addDays(4), created_at: new Date(now - 86400000).toISOString() },
      { id: uid(), title: '11월 촬영 원본 백업 · 누끼컷 1차 납품', cat: '져니', status: '완료', due: addDays(-1), created_at: new Date(now - 86400000 * 5).toISOString() },
      { id: uid(), title: '부업 채널 12월 콘텐츠 소재 정리', cat: '뇽삼', status: '진행중', due: addDays(6), created_at: new Date(now - 86400000 * 2).toISOString() },
    ];
  }

  if (!state.messages.length) {
    const now = Date.now();
    state.messages = [
      { id: uid(), room: '대회의실', sender: '져니', body: '대표님, 12월 촬영 견적 3건 초안 정리해 두었습니다. 확인만 부탁드려요.', created_at: new Date(now - 3600000 * 5).toISOString() },
      { id: uid(), room: '대회의실', sender: '뇽이', body: '브랜드 A 쪽에서 다음 주 화요일 미팅 가능하다고 연락 왔어요. @져니 일정 확인 부탁해요!', created_at: new Date(now - 3600000 * 4).toISOString() },
      { id: uid(), room: '대회의실', sender: OWNER_KEY, body: '화요일 오후로 잡아줘. 견적서는 미팅 전까지 보내고.', created_at: new Date(now - 3600000 * 3).toISOString() },
      { id: uid(), room: '지휘실', sender: '뇽일', body: '이번 주 촬영 3건, 보정 마감은 금요일까지로 잡혀 있어요. 무리 없습니다.', created_at: new Date(now - 3600000 * 20).toISOString() },
      { id: uid(), room: '라운지', sender: '뇽삼', body: '부업 사진 소스 정리하다가 좋은 아이디어 하나 나왔어요. 나중에 공유할게요 ☕', created_at: new Date(now - 3600000 * 26).toISOString() },
    ];
  }

  saveLocal();
}

function addDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/* ─────────────────────────── 렌더: 탭 ─────────────────────────── */

function switchTab(tab) {
  state.tab = tab;
  $$('.tab').forEach((btn) => {
    const on = btn.dataset.tab === tab;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  $$('.panel').forEach((panel) => {
    const on = panel.id === 'panel-' + tab;
    panel.classList.toggle('is-active', on);
    panel.hidden = !on;
  });
  if (tab === 'chat') scrollMessagesToEnd();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ─────────────────────────── 렌더: 오피스 맵 ─────────────────────────── */

function tasksOf(cat) {
  return state.tasks.filter((t) => t.cat === cat);
}

function countStatus(list, status) {
  return list.filter((t) => t.status === status).length;
}

function renderMap() {
  // 아바타 주입
  $$('.pin-avatar').forEach((el) => {
    const name = el.dataset.avatar;
    if (name && CATS[name]) el.innerHTML = catSVG(name);
  });

  const doing = countStatus(state.tasks, '진행중');
  const waiting = countStatus(state.tasks, '대기');
  const msgs = state.messages.length;

  const chips = $('#mapChips');
  if (chips) {
    chips.innerHTML =
      '<span class="mini-chip">📋 진행중 <b>' + doing + '건</b></span>' +
      '<span class="mini-chip">⏳ 대기 <b>' + waiting + '건</b></span>' +
      '<span class="mini-chip">💬 메시지 <b>' + msgs + '개</b></span>' +
      '<span class="mini-chip">🐾 비서 <b>4명</b></span>';
  }

  const grid = $('#memberGrid');
  if (!grid) return;
  grid.innerHTML = CAT_NAMES.map((name) => {
    const c = CATS[name];
    const list = tasksOf(name);
    const doingN = countStatus(list, '진행중');
    const waitN = countStatus(list, '대기');
    return `
      <button type="button" class="member-card" data-goto-cat="${name}">
        <div class="member-top">
          <div class="member-avatar">${catSVG(name)}</div>
          <div>
            <div class="member-name">${c.name}</div>
            <div class="member-role">${c.role} · ${ROOMS[c.room].emoji} ${c.room}</div>
          </div>
        </div>
        <span class="member-coat">${c.coat} · ${c.coatDetail}</span>
        <div class="member-foot">
          <span>진행 <b>${doingN}</b> · 대기 <b>${waitN}</b></span>
          <span>${doingN > 0 ? '일하는 중' : '대기 중'}</span>
        </div>
      </button>`;
  }).join('');
}

/* ─────────────────────────── 렌더: 회의실 ─────────────────────────── */

function messagesIn(room) {
  return sortByTime(state.messages.filter((m) => m.room === room));
}

function renderRoomTabs() {
  const wrap = $('#roomTabs');
  if (!wrap) return;
  wrap.innerHTML = ROOM_NAMES.map((room) => {
    const n = messagesIn(room).length;
    return `<button type="button" class="room-tab${room === state.room ? ' is-active' : ''}" data-room="${room}">
      ${ROOMS[room].emoji} ${room}${n ? `<span class="count">${n}</span>` : ''}
    </button>`;
  }).join('');
}

function highlightMentions(text) {
  return escapeHtml(text).replace(/@(all|져니|뇽일|뇽이|뇽삼)/g, '<span class="mention">@$1</span>');
}

function renderChat() {
  renderRoomTabs();

  const room = ROOMS[state.room];
  const title = $('#roomTitle');
  const desc = $('#roomDesc');
  if (title) title.textContent = room.emoji + ' ' + state.room;
  if (desc) desc.textContent = room.desc;

  const people = $('#roomPeople');
  if (people) {
    people.innerHTML = room.members
      .map((n) => `<span class="tiny-avatar" title="${n}">${catSVG(n)}</span>`)
      .join('');
  }

  // 멘션 칩
  const mention = $('#mentionChips');
  if (mention && !mention.dataset.built) {
    mention.dataset.built = '1';
    const names = ['all'].concat(CAT_NAMES);
    mention.innerHTML = names
      .map((n) => `<button type="button" class="chip small" data-mention="${n}">@${n}</button>`)
      .join('');
  }

  // 보내는 사람 칩
  const sender = $('#senderChips');
  if (sender && !sender.dataset.built) {
    sender.dataset.built = '1';
    sender.innerHTML = [OWNER_KEY].concat(CAT_NAMES)
      .map((n) => `<button type="button" class="chip small${n === state.sender ? ' is-active' : ''}" data-sender="${n}">${n === OWNER_KEY ? '👩🏻‍🎨 ' + n : n}</button>`)
      .join('');
  }
  if (sender) {
    $$('#senderChips .chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.sender === state.sender);
    });
  }

  // 메시지
  const list = $('#messageList');
  if (!list) return;
  const msgs = messagesIn(state.room);
  if (!msgs.length) {
    list.innerHTML = `<div class="empty-hint"><span class="big">${room.emoji}</span>${state.room}이 조용해요.<br/>첫 메시지를 남겨 보세요.</div>`;
    return;
  }

  list.innerHTML = msgs.map((m) => {
    const mine = m.sender === OWNER_KEY;
    return `
      <div class="msg${mine ? ' is-mine' : ''}">
        <div class="msg-avatar${mine ? ' is-owner' : ''}">${avatarHTML(m.sender)}</div>
        <div class="msg-body">
          <div class="msg-meta">
            <span class="msg-name">${escapeHtml(m.sender)}</span>
            <span>${formatTime(m.created_at)}</span>
          </div>
          <div class="bubble">${highlightMentions(m.body)}</div>
        </div>
      </div>`;
  }).join('');

  scrollMessagesToEnd();
}

function scrollMessagesToEnd() {
  const list = $('#messageList');
  if (list) list.scrollTop = list.scrollHeight;
}

/* ─────────────────────────── 렌더: 작업실 ─────────────────────────── */

function renderTaskFilters() {
  const catWrap = $('#catFilters');
  if (catWrap) {
    const cats = ['전체'].concat(CAT_NAMES);
    catWrap.innerHTML = cats
      .map((c) => `<button type="button" class="chip${c === state.catFilter ? ' is-active' : ''}" data-filter-cat="${c}">${c === '전체' ? '👥 전체' : c}</button>`)
      .join('');
  }
  const stWrap = $('#statusFilters');
  if (stWrap) {
    const sts = ['전체'].concat(STATUSES);
    stWrap.innerHTML = sts
      .map((s) => `<button type="button" class="chip${s === state.statusFilter ? ' is-active' : ''}" data-filter-status="${s}">${s}</button>`)
      .join('');
  }
}

function renderTasks() {
  renderTaskFilters();

  const sel = $('#taskCat');
  if (sel && !sel.dataset.built) {
    sel.dataset.built = '1';
    sel.innerHTML = CAT_NAMES.map((n) => `<option value="${n}">${n} · ${CATS[n].role}</option>`).join('');
  }

  const list = $('#taskList');
  if (!list) return;

  const filtered = state.tasks
    .filter((t) => state.catFilter === '전체' || t.cat === state.catFilter)
    .filter((t) => state.statusFilter === '전체' || t.status === state.statusFilter)
    .sort((a, b) => {
      const order = { '진행중': 0, '대기': 1, '완료': 2 };
      const d = (order[a.status] != null ? order[a.status] : 3) - (order[b.status] != null ? order[b.status] : 3);
      if (d !== 0) return d;
      return new Date(a.created_at) - new Date(b.created_at);
    });

  if (!filtered.length) {
    list.innerHTML = '<div class="empty-hint" style="padding:26px 0">조건에 맞는 일거리가 없어요.<br/>아래에서 새 일거리를 추가해 보세요.</div>';
    return;
  }

  list.innerHTML = filtered.map((t) => {
    const today = new Date().toISOString().slice(0, 10);
    const soon = t.due && t.status !== '완료' && t.due <= today;
    const dueTxt = t.due ? (soon ? '⏰ 마감 ' + t.due : '마감 ' + t.due) : '';
    return `
      <div class="task-card${t.status === '완료' ? ' is-done' : ''}" data-task="${t.id}">
        <div class="task-avatar">${catSVG(t.cat)}</div>
        <div class="task-main">
          <div class="task-title">${escapeHtml(t.title)}</div>
          <div class="task-meta">
            <span class="who">${escapeHtml(t.cat)} · ${CATS[t.cat] ? CATS[t.cat].role : ''}</span>
            ${dueTxt ? `<span class="task-due${soon ? ' is-soon' : ''}">${dueTxt}</span>` : ''}
          </div>
        </div>
        <button type="button" class="status-btn ${STATUS_CLASS[t.status] || 'st-wait'}" data-cycle="${t.id}" title="눌러서 상태 변경">${t.status}</button>
        <button type="button" class="del-btn" data-del-task="${t.id}" aria-label="삭제">✕</button>
      </div>`;
  }).join('');
}

/* ─────────────────────────── 렌더: 비서현황 ─────────────────────────── */

function renderStaff() {
  const stat = $('#statRow');
  const total = state.tasks.length;
  if (stat) {
    stat.innerHTML = `
      <div class="stat-card"><div class="stat-num">${total}</div><div class="stat-label">전체 일거리</div></div>
      <div class="stat-card"><div class="stat-num">${countStatus(state.tasks, '대기')}</div><div class="stat-label">대기</div></div>
      <div class="stat-card"><div class="stat-num">${countStatus(state.tasks, '진행중')}</div><div class="stat-label">진행중</div></div>
      <div class="stat-card"><div class="stat-num">${countStatus(state.tasks, '완료')}</div><div class="stat-label">완료</div></div>`;
  }

  const list = $('#staffList');
  if (!list) return;
  list.innerHTML = CAT_NAMES.map((name) => {
    const c = CATS[name];
    const mine = tasksOf(name);
    const doing = countStatus(mine, '진행중');
    const wait = countStatus(mine, '대기');
    const done = countStatus(mine, '완료');
    const msgs = state.messages.filter((m) => m.sender === name).length;
    let statusText = '대기 중';
    let statusClass = 'idle';
    if (doing > 0) { statusText = '작업중'; statusClass = 'busy'; }
    else if (mine.length > 0 && wait === 0) { statusText = '완료'; statusClass = 'done-all'; }

    return `
      <div class="staff-card">
        <div class="staff-head">
          <div class="staff-avatar">${catSVG(name)}</div>
          <div>
            <div class="staff-name">${c.name}</div>
            <div class="staff-sub">${c.coat} · ${c.coatDetail} · ${c.role}</div>
          </div>
          <span class="staff-status ${statusClass}">${statusText}</span>
        </div>
        <div class="staff-detail">
          <div class="staff-cell"><b>${wait}</b><span>대기</span></div>
          <div class="staff-cell"><b>${doing}</b><span>진행중</span></div>
          <div class="staff-cell"><b>${done}</b><span>완료</span></div>
        </div>
        <div class="staff-note">${c.note}${msgs ? ' · 남긴 메시지 ' + msgs + '개' : ''}</div>
      </div>`;
  }).join('');
}

/* ─────────────────────────── 렌더: 메모 ─────────────────────────── */

function renderMemos() {
  const list = $('#memoList');
  if (!list) return;
  const memos = state.memos.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  if (!memos.length) {
    list.innerHTML = '<div class="empty-hint" style="padding:22px 0">아직 메모가 없어요.<br/>촬영 메모·정산 메모를 남겨 보세요.</div>';
    return;
  }
  list.innerHTML = memos.map((m) => `
    <div class="memo-card" data-memo="${m.id}">
      <div style="flex:1 1 auto">
        <div class="memo-text">${escapeHtml(m.body)}</div>
        <div class="memo-time">${formatDay(m.created_at)}</div>
      </div>
      <button type="button" class="del-btn" data-del-memo="${m.id}" aria-label="삭제">✕</button>
    </div>`).join('');
}

function renderAll() {
  renderMap();
  renderChat();
  renderTasks();
  renderStaff();
  renderMemos();
}

/* ─────────────────────────── 동작: 메시지 ─────────────────────────── */

async function sendMessage() {
  const input = $('#messageInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  const row = {
    room: state.room,
    sender: state.sender,
    body: text,
    created_at: new Date().toISOString(),
  };

  input.value = '';
  autoGrow(input);

  if (sbReady()) {
    const temp = Object.assign({ id: uid(), _pending: true }, row);
    state.messages.push(temp);
    renderChat();
    try {
      const saved = await sbInsert(TABLES.messages, row);
      if (saved && saved.id) {
        state.messages = state.messages.filter((m) => m.id !== temp.id).concat([saved]);
        renderAll();
      }
    } catch (e) {
      state.messages = state.messages.filter((m) => m.id !== temp.id);
      renderChat();
      toast('메시지 전송 실패 · DB 설정을 확인해 주세요');
    }
  } else {
    state.messages.push(Object.assign({ id: uid() }, row));
    saveLocal();
    renderAll();
  }
}

function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(120, el.scrollHeight) + 'px';
}

/* ─────────────────────────── 동작: 작업 ─────────────────────────── */

async function addTask(title, cat, status, due) {
  const row = {
    title: title,
    cat: cat,
    status: status,
    due: due || null,
    created_at: new Date().toISOString(),
  };

  if (sbReady()) {
    try {
      const saved = await sbInsert(TABLES.tasks, row);
      if (saved) state.tasks.push(saved);
      renderAll();
      toast('일거리를 추가했어요');
    } catch (e) {
      toast('추가 실패 · DB 설정을 확인해 주세요');
      return false;
    }
  } else {
    state.tasks.push(Object.assign({ id: uid() }, row));
    saveLocal();
    renderAll();
    toast('일거리를 추가했어요');
  }
  return true;
}

async function cycleTask(id) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  const next = STATUSES[(STATUSES.indexOf(task.status) + 1) % STATUSES.length];
  const prev = task.status;
  task.status = next;
  renderAll();

  if (sbReady()) {
    try {
      await sbPatch(TABLES.tasks, id, { status: next });
    } catch (e) {
      task.status = prev;
      renderAll();
      toast('상태 변경 실패');
    }
  } else {
    saveLocal();
  }
}

async function removeTask(id) {
  const idx = state.tasks.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const backup = state.tasks[idx];
  state.tasks.splice(idx, 1);
  renderAll();

  if (sbReady()) {
    try {
      await sbDelete(TABLES.tasks, id);
    } catch (e) {
      state.tasks.splice(idx, 0, backup);
      renderAll();
      toast('삭제 실패');
    }
  } else {
    saveLocal();
  }
  toast('삭제했어요');
}

/* ─────────────────────────── 동작: 메모 ─────────────────────────── */

async function addMemo(body) {
  const row = { body: body, created_at: new Date().toISOString() };

  if (sbReady()) {
    try {
      const saved = await sbInsert(TABLES.memos, row);
      if (saved) state.memos.push(saved);
      renderMemos();
      toast('메모를 저장했어요');
    } catch (e) {
      toast('메모 저장 실패');
      return false;
    }
  } else {
    state.memos.push(Object.assign({ id: uid() }, row));
    saveLocal();
    renderMemos();
    toast('메모를 저장했어요');
  }
  return true;
}

async function removeMemo(id) {
  const idx = state.memos.findIndex((m) => m.id === id);
  if (idx < 0) return;
  const backup = state.memos[idx];
  state.memos.splice(idx, 1);
  renderMemos();

  if (sbReady()) {
    try {
      await sbDelete(TABLES.memos, id);
    } catch (e) {
      state.memos.splice(idx, 0, backup);
      renderMemos();
      toast('삭제 실패');
    }
  } else {
    saveLocal();
  }
}

/* ─────────────────────────── DB 설정 ─────────────────────────── */

function openSettings() {
  const urlInput = $('#supabaseUrl');
  const keyInput = $('#supabaseKey');
  if (urlInput) urlInput.value = state.db.url || '';
  if (keyInput) keyInput.value = state.db.key || '';
  const result = $('#dbResult');
  if (result) { result.textContent = ''; result.className = 'db-result'; }
  const modal = $('#settingsModal');
  if (modal) modal.hidden = false;
}

function closeSettings() {
  const modal = $('#settingsModal');
  if (modal) modal.hidden = true;
}

function setDbResult(text, kind) {
  const el = $('#dbResult');
  if (!el) return;
  el.textContent = text;
  el.className = 'db-result' + (kind ? ' ' + kind : '');
}

async function testAndSaveDb() {
  const url = ($('#supabaseUrl').value || '').trim();
  const key = ($('#supabaseKey').value || '').trim();

  if (!url || !key) {
    setDbResult('URL과 anon key를 모두 입력해 주세요.', 'err');
    return;
  }
  if (!/^https?:\/\//.test(url)) {
    setDbResult('URL은 https:// 로 시작해야 해요.', 'err');
    return;
  }

  const prev = Object.assign({}, state.db);
  state.db = { url: url, key: key };
  setDbResult('연결 확인 중…');

  try {
    await Promise.all([
      sbSelect(TABLES.messages),
      sbSelect(TABLES.tasks),
      sbSelect(TABLES.memos),
    ]);
  } catch (e) {
    state.db = prev;
    setDbResult('연결 실패: ' + e.message + ' — 테이블이 만들어졌는지, 키가 anon public key인지 확인해 주세요.', 'err');
    return;
  }

  lsSet(LS.db, state.db);
  await syncDown();
  realtime.connect();
  startPolling();
  setDbResult('연결됐어요. 이제 이 기기와 다른 기기가 실시간으로 함께 씁니다.', 'ok');
  toast('실시간 DB에 연결됐어요');
  setTimeout(closeSettings, 900);
}

function clearDb() {
  state.db = { url: '', key: '' };
  state.live = false;
  lsSet(LS.db, state.db);
  realtime.disconnect(true);
  setDbPill('local');
  setDbResult('연결을 해제했어요. 이 브라우저에만 저장되는 로컬 모드입니다.');
  loadLocal();
  renderAll();
}

/* ─────────────────────────── 이벤트 바인딩 ─────────────────────────── */

function bind() {
  // 탭
  $$('.tab').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

  // 오피스 맵: 방 배지 / 고양이 핀 / 멤버 카드
  $$('.room-badge').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.room = btn.dataset.room;
      switchTab('chat');
      renderChat();
    });
  });

  $$('.cat-pin').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.cat;
      state.room = CATS[name].room;
      switchTab('chat');
      renderChat();
      toast(name + ' · ' + state.room + '으로 이동했어요');
    });
  });

  $('#memberGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-goto-cat]');
    if (!card) return;
    const name = card.dataset.gotoCat;
    state.room = CATS[name].room;
    switchTab('chat');
    renderChat();
  });

  // 회의실: 방 탭
  $('#roomTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-room]');
    if (!btn) return;
    state.room = btn.dataset.room;
    renderChat();
  });

  // 멘션 칩
  $('#mentionChips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-mention]');
    if (!chip) return;
    const input = $('#messageInput');
    const mention = '@' + chip.dataset.mention + ' ';
    const start = input.selectionStart != null ? input.selectionStart : input.value.length;
    const end = input.selectionEnd != null ? input.selectionEnd : input.value.length;
    input.value = input.value.slice(0, start) + mention + input.value.slice(end);
    input.focus();
    const pos = start + mention.length;
    input.setSelectionRange(pos, pos);
    autoGrow(input);
  });

  // 보내는 사람 칩
  $('#senderChips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-sender]');
    if (!chip) return;
    state.sender = chip.dataset.sender;
    $$('#senderChips .chip').forEach((b) => b.classList.toggle('is-active', b === chip));
    const input = $('#messageInput');
    if (input) {
      input.placeholder = state.sender === OWNER_KEY
        ? '대표님으로 보냅니다 (Enter 전송)'
        : state.sender + '(으)로 테스트 메시지를 보냅니다';
      input.focus();
    }
  });

  // 메시지 입력
  const input = $('#messageInput');
  if (input) {
    input.addEventListener('input', () => autoGrow(input));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
  }
  $('#sendBtn').addEventListener('click', sendMessage);

  // 작업실 필터
  $('#catFilters').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter-cat]');
    if (!chip) return;
    state.catFilter = chip.dataset.filterCat;
    renderTasks();
  });
  $('#statusFilters').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter-status]');
    if (!chip) return;
    state.statusFilter = chip.dataset.filterStatus;
    renderTasks();
  });

  // 작업 상태 변경 / 삭제
  $('#taskList').addEventListener('click', (e) => {
    const cycle = e.target.closest('[data-cycle]');
    if (cycle) { cycleTask(cycle.dataset.cycle); return; }
    const del = e.target.closest('[data-del-task]');
    if (del) { removeTask(del.dataset.delTask); return; }
  });

  // 일거리 추가
  $('#taskForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = $('#taskTitle').value.trim();
    if (!title) return;
    const ok = await addTask(title, $('#taskCat').value, $('#taskStatus').value, $('#taskDue').value);
    if (ok) {
      $('#taskForm').reset();
      $('#taskCat').value = CAT_NAMES[0];
    }
  });

  // 메모
  $('#memoForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = $('#memoInput').value.trim();
    if (!body) return;
    const ok = await addMemo(body);
    if (ok) $('#memoInput').value = '';
  });

  $('#memoList').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del-memo]');
    if (del) removeMemo(del.dataset.delMemo);
  });

  // DB 설정 모달
  $('#openSettings').addEventListener('click', openSettings);
  $('#dbPill').addEventListener('click', openSettings);
  $$('[data-close]').forEach((el) => el.addEventListener('click', closeSettings));
  $('#saveDb').addEventListener('click', testAndSaveDb);
  $('#clearDb').addEventListener('click', clearDb);

  const sql = SCHEMA_SQL();
  $('#schemaSql').textContent = sql;
  $('#copySql').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(sql);
      toast('SQL을 복사했어요');
    } catch (e) {
      toast('복사가 막혔어요. 길게 눌러 복사해 주세요');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSettings();
  });

  // 탭 되돌아왔을 때 최신화
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && sbReady()) syncDown().catch(() => {});
  });
}

function SCHEMA_SQL() {
  return [
    '-- 디어스컴퍼니 비서실 테이블 (Supabase SQL Editor에 붙여넣고 RUN)',
    'create extension if not exists pgcrypto;',
    '',
    'create table if not exists public.dears_messages (',
    '  id uuid primary key default gen_random_uuid(),',
    '  room text not null,',
    '  sender text not null,',
    '  body text not null,',
    '  created_at timestamptz not null default now()',
    ');',
    '',
    'create table if not exists public.dears_tasks (',
    '  id uuid primary key default gen_random_uuid(),',
    '  title text not null,',
    "  cat text not null default '져니',",
    "  status text not null default '대기',",
    '  due date,',
    '  created_at timestamptz not null default now()',
    ');',
    '',
    'create table if not exists public.dears_memos (',
    '  id uuid primary key default gen_random_uuid(),',
    '  body text not null,',
    '  created_at timestamptz not null default now()',
    ');',
    '',
    'alter table public.dears_messages enable row level security;',
    'alter table public.dears_tasks enable row level security;',
    'alter table public.dears_memos enable row level security;',
    '',
    'drop policy if exists dears_all_messages on public.dears_messages;',
    'create policy dears_all_messages on public.dears_messages for all to anon using (true) with check (true);',
    'drop policy if exists dears_all_tasks on public.dears_tasks;',
    'create policy dears_all_tasks on public.dears_tasks for all to anon using (true) with check (true);',
    'drop policy if exists dears_all_memos on public.dears_memos;',
    'create policy dears_all_memos on public.dears_memos for all to anon using (true) with check (true);',
    '',
    'grant usage on schema public to anon, authenticated;',
    'grant select, insert, update, delete on public.dears_messages, public.dears_tasks, public.dears_memos to anon, authenticated;',
    '',
    'do $$ begin',
    '  alter publication supabase_realtime add table public.dears_messages;',
    '  alter publication supabase_realtime add table public.dears_tasks;',
    '  alter publication supabase_realtime add table public.dears_memos;',
    'exception when duplicate_object then null;',
    'end $$;',
  ].join('\n');
}

/* ─────────────────────────── 시작 ─────────────────────────── */

async function init() {
  seedIfEmpty();

  const saved = lsGet(LS.db, null);
  if (saved && saved.url && saved.key) {
    state.db = { url: saved.url, key: saved.key };
  }

  bind();
  renderAll();
  switchTab('map');
  setDbPill('local');

  if (sbReady()) {
    await syncDown();
    realtime.connect();
    startPolling();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
