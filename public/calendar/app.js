/**
 * 我们的小日历 · 私密隐藏版 (/calendar/)
 * - 进入前需输入密码 520 解锁
 * - 初始标记与日程全部清空，零预设演示数据
 * - 线上自动通过 /api/calendar/ 增量合并双人记录（免填令牌），同时保留自定义 GitHub / 本地降级
 * - 日历格子纯日期 + 纯手绘图案（无文字）；点选图案后点「记住这天」自动生成分隔图案名日程记录
 */

const STORAGE_DATA_KEY = 'our_mini_calendar_data_v2';
const LEGACY_DATA_KEY = 'shared_desk_calendar_data_v1';
const STORAGE_GH_KEY = 'our_mini_calendar_github_v2';
const STORAGE_UI_KEY = 'our_mini_calendar_ui_v2';
const SESSION_PASSCODE_KEY = 'our_mini_calendar_passcode_v1';
const LOCAL_FALLBACK_PASSCODE = '520';

// 清理旧版残留测试数据
try {
  localStorage.removeItem(LEGACY_DATA_KEY);
} catch {}

const EN_MONTHS = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];
const CN_WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const STAMPS = [
  { id: 'drop', name: '水滴', aria: '水滴', file: './assets/icons/drop.png' },
  { id: 'circle', name: '圈圈', aria: '圈圈', file: './assets/icons/circle.png' },
  { id: 'heart', name: '爱心', aria: '爱心', file: './assets/icons/heart.png' },
  { id: 'holdhands', name: '牵手', aria: '牵手', file: './assets/icons/holdhands.png' },
  { id: 'highlighter', name: '荧光线条记号', aria: '荧光线条记号', file: './assets/icons/highlighter.png' },
  { id: 'star', name: '五角星', aria: '五角星', file: './assets/icons/star.png' },
  { id: 'wave', name: '波浪线', aria: '波浪线', file: './assets/icons/wave.png' },
  { id: 'square', name: '方块', aria: '方块', file: './assets/icons/square.png' },
];

const STAMP_MAP = Object.fromEntries(STAMPS.map((s) => [s.id, s]));
const STAMP_NAME_SET = new Set(STAMPS.map((s) => s.name));
const FOOTER_STAMP_PRIORITY = [
  'circle',
  'heart',
  'holdhands',
  'star',
  'drop',
  'highlighter',
  'wave',
  'square',
];

const BRUSH_INKS = [
  { id: 'vermilion', hex: '#c04330', aria: '朱砂红' },
  { id: 'pine', hex: '#286451', aria: '松针绿' },
  { id: 'amber', hex: '#b6731e', aria: '琥珀金' },
  { id: 'ocean', hex: '#35658e', aria: '雾海蓝' },
  { id: 'plum', hex: '#754d84', aria: '烟梅紫' },
  { id: 'charcoal', hex: '#38332d', aria: '暖炭墨' },
];

const WRITER_DEFAULT_INK = {
  a: '#c04330',
  b: '#286451',
  both: '#b6731e',
};

const CELL_TINTS = [
  { id: '', preview: '#fcfaf6', aria: '默认纸白' },
  { id: 'rose', preview: '#fae8e5', aria: '雾粉笺' },
  { id: 'apricot', preview: '#fbeddb', aria: '暖杏笺' },
  { id: 'butter', preview: '#f9f2d2', aria: '奶黄笺' },
  { id: 'sage', preview: '#e4f1e8', aria: '青茗笺' },
  { id: 'mist', preview: '#e3edf7', aria: '晴岚蓝' },
  { id: 'lavender', preview: '#ede6f6', aria: '暮紫笺' },
];

const VALID_TINT_IDS = new Set(CELL_TINTS.map((t) => t.id));

const TRASH_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>`;

function renderMaskIcon(stampId, extraClass = '', inlineColor = '') {
  const def = STAMP_MAP[stampId];
  if (!def) return '';
  const colorStyle = inlineColor ? `color:${inlineColor};` : '';
  return `<span class="nb-mask-icon ${extraClass}" style="--mask-url:url('${def.file}');${colorStyle}" aria-hidden="true"></span>`;
}

/* ==========================================================================
   本地日期工具
   ========================================================================== */
function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatDateKey(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return { year: y, month: m, day: d };
}

function getTodayParts() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function getTodayKey() {
  const t = getTodayParts();
  return formatDateKey(t.year, t.month, t.day);
}

function addDaysToKey(dateKey, offsetDays) {
  const { year, month, day } = parseDateKey(dateKey);
  const dt = new Date(year, month - 1, day + offsetDays);
  return formatDateKey(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

function diffDays(fromKey, toKey) {
  if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
    return Temporal.PlainDate.from(toKey).since(Temporal.PlainDate.from(fromKey), {
      largestUnit: 'day',
    }).days;
  }
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86400000);
}

function getWeekdayIndex(year, month, day) {
  return new Date(year, month - 1, day).getDay();
}

function formatHumanDate(dateKey, includeYear = false) {
  const { year, month, day } = parseDateKey(dateKey);
  const wk = CN_WEEKDAYS[getWeekdayIndex(year, month, day)];
  return includeYear ? `${year} 年 ${month} 月 ${day} 日 · ${wk}` : `${month} 月 ${day} 日 · ${wk}`;
}

function formatRelativeDay(dateKey, todayKey) {
  const d = diffDays(todayKey, dateKey);
  if (d === 0) return '今天';
  if (d === 1) return '明天';
  if (d === 2) return '后天';
  if (d === -1) return '昨天';
  if (d === -2) return '前天';
  return d > 0 ? `${d} 天后` : `${Math.abs(d)} 天前`;
}

/* ==========================================================================
   干净空白初始数据与无冲突增量合并
   ========================================================================== */
function validOwner(owner) {
  return owner === 'a' || owner === 'b' || owner === 'both' ? owner : 'a';
}

function validHex(color, owner) {
  return typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)
    ? color
    : WRITER_DEFAULT_INK[validOwner(owner)];
}

function createEmptyCalendarData() {
  return {
    version: 2,
    meta: {
      title: '我们的小日历',
      personA: '我',
      personB: 'TA',
      weekStart: 1,
      togetherDate: '',
      footerStamps: [...FOOTER_STAMP_PRIORITY],
      updatedAt: 0,
    },
    days: {},
  };
}

function normalizeFooterStamps(rawList) {
  if (!Array.isArray(rawList)) return [...FOOTER_STAMP_PRIORITY];
  const validSet = new Set(rawList.filter((id) => typeof id === 'string' && Boolean(STAMP_MAP[id])));
  return FOOTER_STAMP_PRIORITY.filter((id) => validSet.has(id));
}

function normalizeData(raw) {
  const fallback = createEmptyCalendarData();
  if (!raw || typeof raw !== 'object') return fallback;

  const metaRaw = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
  let rawTitle = String(metaRaw.title || '').trim();
  if (!rawTitle || rawTitle === '我们的双人台历') {
    rawTitle = '我们的小日历';
  }

  const meta = {
    title: rawTitle.slice(0, 24),
    personA: String(metaRaw.personA || '我').slice(0, 10),
    personB: String(metaRaw.personB || 'TA').slice(0, 10),
    weekStart: Number(metaRaw.weekStart) === 0 ? 0 : 1,
    togetherDate:
      typeof metaRaw.togetherDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(metaRaw.togetherDate)
        ? metaRaw.togetherDate
        : '',
    footerStamps: normalizeFooterStamps(metaRaw.footerStamps),
    updatedAt: Number(metaRaw.updatedAt) || 0,
  };

  const days = {};
  const rawDays = raw.days && typeof raw.days === 'object' ? raw.days : {};
  for (const [dateKey, entry] of Object.entries(rawDays)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !entry || typeof entry !== 'object') continue;

    const cellColor = VALID_TINT_IDS.has(entry.cellColor) ? entry.cellColor : '';
    const cellColorUpdatedAt = Number(entry.cellColorUpdatedAt) || 0;

    const stamps = {};
    if (entry.stamps && typeof entry.stamps === 'object') {
      for (const [stampId, val] of Object.entries(entry.stamps)) {
        if (!STAMP_MAP[stampId]) continue;
        if (typeof val === 'string') {
          const ow = validOwner(val);
          stamps[stampId] = { owner: ow, color: WRITER_DEFAULT_INK[ow], active: true, updatedAt: 1 };
        } else if (val && typeof val === 'object') {
          const ow = validOwner(val.owner);
          stamps[stampId] = {
            owner: ow,
            color: validHex(val.color, ow),
            active: Boolean(val.active),
            updatedAt: Number(val.updatedAt) || 1,
          };
        }
      }
    }

    const notes = Array.isArray(entry.notes)
      ? entry.notes
          .filter((n) => n && typeof n === 'object' && typeof n.id === 'string')
          .map((n) => ({
            id: n.id,
            text: String(n.text || '').trim().slice(0, 80),
            desc: String(n.desc || '').trim().slice(0, 240),
            owner: validOwner(n.owner),
            done: Boolean(n.done),
            isStampRecord: Boolean(n.isStampRecord),
            deleted: Boolean(n.deleted),
            updatedAt: Number(n.updatedAt) || 1,
          }))
      : [];

    if (cellColor || Object.keys(stamps).length > 0 || notes.length > 0) {
      days[dateKey] = { cellColor, cellColorUpdatedAt, stamps, notes };
    }
  }

  return { version: 2, meta, days };
}

function mergeCalendarData(localRaw, remoteRaw) {
  const local = normalizeData(localRaw);
  const remote = normalizeData(remoteRaw);

  const meta =
    (remote.meta.updatedAt || 0) >= (local.meta.updatedAt || 0)
      ? { ...remote.meta }
      : { ...local.meta };

  const allKeys = new Set([...Object.keys(local.days), ...Object.keys(remote.days)]);
  const mergedDays = {};

  for (const key of allKeys) {
    const lDay = local.days[key] || { cellColor: '', cellColorUpdatedAt: 0, stamps: {}, notes: [] };
    const rDay = remote.days[key] || { cellColor: '', cellColorUpdatedAt: 0, stamps: {}, notes: [] };

    const useRemoteTint = (rDay.cellColorUpdatedAt || 0) >= (lDay.cellColorUpdatedAt || 0);
    const cellColor = useRemoteTint ? rDay.cellColor : lDay.cellColor;
    const cellColorUpdatedAt = Math.max(lDay.cellColorUpdatedAt || 0, rDay.cellColorUpdatedAt || 0);

    const stamps = {};
    for (const sid of new Set([...Object.keys(lDay.stamps), ...Object.keys(rDay.stamps)])) {
      const ls = lDay.stamps[sid];
      const rs = rDay.stamps[sid];
      stamps[sid] = ls && rs ? (rs.updatedAt >= ls.updatedAt ? { ...rs } : { ...ls }) : { ...(ls || rs) };
    }

    const noteMap = new Map();
    for (const n of lDay.notes) noteMap.set(n.id, { ...n });
    for (const rn of rDay.notes) {
      const ln = noteMap.get(rn.id);
      if (!ln || rn.updatedAt >= ln.updatedAt) {
        noteMap.set(rn.id, { ...rn });
      }
    }

    const notes = [...noteMap.values()].sort((a, b) => a.updatedAt - b.updatedAt);
    if (cellColor || Object.keys(stamps).length > 0 || notes.length > 0) {
      mergedDays[key] = { cellColor, cellColorUpdatedAt, stamps, notes };
    }
  }

  return { version: 2, meta, days: mergedDays };
}

/* ==========================================================================
   全局状态
   ========================================================================== */
const todayParts = getTodayParts();
const state = {
  unlocked: false,
  passcode: '',
  serverSyncAvailable: false,
  serverRepoLabel: '',
  data: loadLocalData(),
  ui: loadUiPrefs(),
  gh: loadGithubConfig(),
  viewYear: todayParts.year,
  viewMonth: todayParts.month,
  monthSlideDir: '',
  selectedDate: getTodayKey(),
  editingNoteId: '',
  editingOriginDate: '',
  mainView: 'calendar',
  scheduleLayout: 'list',
  calFilterOpen: false,
  streamFilterOpen: false,
  filterOwner: 'all',
  filterStamp: '',
  searchQuery: '',
  syncState: 'idle',
  autoSyncTimer: null,
};

function loadLocalData() {
  try {
    const raw = localStorage.getItem(STORAGE_DATA_KEY);
    if (raw) return normalizeData(JSON.parse(raw));
  } catch {}
  const empty = createEmptyCalendarData();
  saveLocalData(empty);
  return empty;
}

function saveLocalData(data = state.data) {
  try {
    localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(data));
  } catch {}
}

function loadUiPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_UI_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const writer = validOwner(parsed.currentWriter);
      return {
        currentWriter: writer,
        brushHex: validHex(parsed.brushHex, writer),
      };
    }
  } catch {}
  return { currentWriter: 'a', brushHex: WRITER_DEFAULT_INK.a };
}

function saveUiPrefs() {
  try {
    localStorage.setItem(STORAGE_UI_KEY, JSON.stringify(state.ui));
  } catch {}
}

function loadGithubConfig() {
  const defaults = {
    mode: 'auto', // 'auto' | 'repo' | 'gist' | 'local'
    owner: '',
    repo: '',
    branch: 'main',
    path: 'data/calendar.json',
    gistId: '',
    gistFilename: 'calendar.json',
    token: '',
    autoSync: true,
  };
  try {
    const raw = localStorage.getItem(STORAGE_GH_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {}
  return defaults;
}

function saveGithubConfig() {
  try {
    localStorage.setItem(STORAGE_GH_KEY, JSON.stringify(state.gh));
  } catch {}
}

/* ==========================================================================
   520 密码门禁校验 & /api/calendar 云端同步
   ========================================================================== */
async function callServerCalendarApi(method, passcode, bodyObj = null) {
  const endpoints = ['/api/calendar/', '/api/calendar'];
  let lastRes = null;

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, {
        method,
        headers: {
          'x-calendar-passcode': passcode,
          ...(bodyObj ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(bodyObj ? { body: JSON.stringify(bodyObj) } : {}),
      });
      if (res.status === 404 && ep === '/api/calendar/') {
        lastRes = res;
        continue;
      }
      const ct = res.headers.get('content-type') || '';
      const payload = ct.includes('application/json') ? await res.json().catch(() => ({})) : {};
      return { res, payload };
    } catch {
      // 网络或本地纯静态预览降级
    }
  }

  return { res: lastRes, payload: {} };
}

async function verifyPasscodeAndUnlock(rawPasscode, { silent = false } = {}) {
  const candidate = String(rawPasscode || '').trim();
  if (!candidate) return false;

  const submitBtn = document.getElementById('auth-submit-btn');
  const errEl = document.getElementById('auth-error-msg');
  errEl.textContent = '';

  if (submitBtn) submitBtn.disabled = true;

  try {
    if (location.protocol !== 'file:') {
      const { res, payload } = await callServerCalendarApi('GET', candidate);

      if (res && res.status === 401) {
        if (!silent) triggerAuthGateError(payload.error || '密码不对哦，再试一次');
        return false;
      }

      if (res && res.ok && payload.syncReady) {
        state.passcode = candidate;
        state.serverSyncAvailable = true;
        state.serverRepoLabel = payload.repo || '网站云端';
        if (payload.data) {
          state.data = mergeCalendarData(state.data, payload.data);
          saveLocalData();
        }
        state.syncState = 'online';
        completeUnlockTransition(candidate);
        return true;
      }

      if (res && res.ok && payload.authenticated && !payload.syncReady) {
        // 服务端已通过 520 校验，但暂未配置云端 Token -> 本地解锁
        state.passcode = candidate;
        state.serverSyncAvailable = false;
        completeUnlockTransition(candidate);
        if (isCustomGithubConfigured()) {
          syncNow({ pushChanges: false, silent: true });
        }
        return true;
      }
    }

    // 本地静态预览（无 /api/calendar 服务）时校验本地 520 密码
    if (candidate !== LOCAL_FALLBACK_PASSCODE) {
      if (!silent) triggerAuthGateError('密码不对哦，再试一次');
      return false;
    }

    state.passcode = candidate;
    state.serverSyncAvailable = false;
    completeUnlockTransition(candidate);
    if (isCustomGithubConfigured()) {
      syncNow({ pushChanges: false, silent: true });
    }
    return true;
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function triggerAuthGateError(msg) {
  const errEl = document.getElementById('auth-error-msg');
  const cardEl = document.getElementById('auth-card');
  const inputEl = document.getElementById('auth-passcode-input');
  errEl.textContent = msg;
  cardEl.classList.remove('is-shaking');
  void cardEl.offsetWidth;
  cardEl.classList.add('is-shaking');
  inputEl.select();
}

function completeUnlockTransition(passcode) {
  state.unlocked = true;
  try {
    sessionStorage.setItem(SESSION_PASSCODE_KEY, passcode);
  } catch {}

  const gate = document.getElementById('auth-gate');
  const shell = document.getElementById('app-shell');

  renderAll();
  gate.classList.add('is-unlocking');
  setTimeout(() => {
    gate.hidden = true;
    gate.classList.remove('is-unlocking');
    shell.hidden = false;
  }, 180);
}

function lockCalendar() {
  state.unlocked = false;
  state.passcode = '';
  try {
    sessionStorage.removeItem(SESSION_PASSCODE_KEY);
  } catch {}
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  document.getElementById('app-shell').hidden = true;
  const gate = document.getElementById('auth-gate');
  const input = document.getElementById('auth-passcode-input');
  document.getElementById('auth-error-msg').textContent = '';
  input.value = '';
  gate.hidden = false;
  input.focus();
}

/* ==========================================================================
   日程、画笔与格子底色操作
   ========================================================================== */
function getOwnerLabel(owner) {
  if (owner === 'a') return state.data.meta.personA;
  if (owner === 'b') return state.data.meta.personB;
  return '一起';
}

function getActiveStamps(dateKey) {
  const day = state.data.days[dateKey];
  if (!day || !day.stamps) return [];
  const list = [];
  for (const s of STAMPS) {
    const rec = day.stamps[s.id];
    if (rec && rec.active) {
      list.push({
        id: s.id,
        owner: rec.owner,
        color: validHex(rec.color, rec.owner),
        def: s,
      });
    }
  }
  return list;
}

function getVisibleNotes(dateKey) {
  const day = state.data.days[dateKey];
  if (!day || !Array.isArray(day.notes)) return [];
  return day.notes.filter((n) => !n.deleted && n.text.length > 0);
}

function getDayCellTint(dateKey) {
  const day = state.data.days[dateKey];
  return day && VALID_TINT_IDS.has(day.cellColor) ? day.cellColor : '';
}

function ensureDayRecord(dateKey) {
  if (!state.data.days[dateKey]) {
    state.data.days[dateKey] = { cellColor: '', cellColorUpdatedAt: 0, stamps: {}, notes: [] };
  }
  return state.data.days[dateKey];
}

function toggleStampOnDate(dateKey, stampId) {
  if (!STAMP_MAP[stampId]) return;
  const day = ensureDayRecord(dateKey);
  const existing = day.stamps[stampId];
  const writer = state.ui.currentWriter;
  const color = state.ui.brushHex;
  const now = Date.now();

  if (existing && existing.active) {
    if (existing.owner === writer && existing.color === color) {
      day.stamps[stampId] = { owner: writer, color, active: false, updatedAt: now };
    } else {
      day.stamps[stampId] = { owner: writer, color, active: true, updatedAt: now };
    }
  } else {
    day.stamps[stampId] = { owner: writer, color, active: true, updatedAt: now };
  }

  saveAndScheduleSync();
  renderAll();
}

function setDayCellTint(dateKey, tintId) {
  if (!VALID_TINT_IDS.has(tintId)) return;
  const day = ensureDayRecord(dateKey);
  day.cellColor = day.cellColor === tintId ? '' : tintId;
  day.cellColorUpdatedAt = Date.now();
  saveAndScheduleSync();
  renderAll();
}

function clearDayStamps(dateKey) {
  const day = state.data.days[dateKey];
  if (!day || !day.stamps) return;
  const now = Date.now();
  for (const [sid, rec] of Object.entries(day.stamps)) {
    if (rec && rec.active) {
      day.stamps[sid] = { ...rec, active: false, updatedAt: now };
    }
  }
  saveAndScheduleSync();
  renderAll();
}

function upsertNote({ targetDateKey, title, desc, editingId, originDateKey }) {
  let cleanTitle = title.trim();
  const cleanDesc = desc.trim();
  const activeStamps = getActiveStamps(targetDateKey);
  let isStampRecord = false;

  if (!cleanTitle && !editingId && activeStamps.length > 0) {
    cleanTitle = activeStamps.map((s) => s.def.name).join(' · ');
    isStampRecord = true;
  }

  if (!cleanTitle) return false;
  const now = Date.now();

  if (editingId && originDateKey) {
    const originDay = state.data.days[originDateKey];
    const oldNote = originDay?.notes?.find((n) => n.id === editingId && !n.deleted);

    if (oldNote && originDateKey === targetDateKey) {
      oldNote.text = cleanTitle;
      oldNote.desc = cleanDesc;
      oldNote.owner = state.ui.currentWriter;
      oldNote.isStampRecord = false;
      oldNote.updatedAt = now;
      saveAndScheduleSync();
      resetNoteForm();
      renderAll();
      return true;
    }

    if (oldNote && originDateKey !== targetDateKey) {
      oldNote.deleted = true;
      oldNote.updatedAt = now;
    }
    const destDay = ensureDayRecord(targetDateKey);
    destDay.notes.push({
      id: `n_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      text: cleanTitle,
      desc: cleanDesc,
      owner: state.ui.currentWriter,
      done: oldNote ? oldNote.done : false,
      isStampRecord: false,
      deleted: false,
      updatedAt: now,
    });
    saveAndScheduleSync();
    resetNoteForm();
    renderAll();
    return true;
  }

  const day = ensureDayRecord(targetDateKey);

  if (isStampRecord && !cleanDesc) {
    const existingStampNote = day.notes.find(
      (n) => !n.deleted && n.isStampRecord && !n.desc && n.owner === state.ui.currentWriter,
    );
    if (existingStampNote) {
      existingStampNote.text = cleanTitle;
      existingStampNote.updatedAt = now;
      saveAndScheduleSync();
      resetNoteForm();
      renderAll();
      return true;
    }
  }

  day.notes.push({
    id: `n_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    text: cleanTitle,
    desc: cleanDesc,
    owner: state.ui.currentWriter,
    done: false,
    isStampRecord,
    deleted: false,
    updatedAt: now,
  });
  saveAndScheduleSync();
  resetNoteForm();
  renderAll();
  return true;
}

function checkAllTasksCompletionToast(dateKey) {
  const dayNotes = getVisibleNotes(dateKey);
  if (dayNotes.length === 0 || !dayNotes.every((n) => n.done)) return;

  let totalPendingAnywhere = 0;
  for (const k of Object.keys(state.data.days)) {
    totalPendingAnywhere += getVisibleNotes(k).filter((n) => !n.done).length;
  }

  if (totalPendingAnywhere === 0) {
    showCornerToast('所有记下的事情都做完啦');
  } else {
    showCornerToast('这一天的事情都做完啦');
  }
}

function toggleNoteDone(dateKey, noteId) {
  const day = state.data.days[dateKey];
  if (!day) return;
  const target = day.notes.find((n) => n.id === noteId && !n.deleted);
  if (!target) return;
  target.done = !target.done;
  target.updatedAt = Date.now();
  saveAndScheduleSync();
  renderAll();

  if (target.done) {
    checkAllTasksCompletionToast(dateKey);
  }
}

function deleteNote(dateKey, noteId) {
  const day = state.data.days[dateKey];
  if (!day) return;
  const target = day.notes.find((n) => n.id === noteId && !n.deleted);
  if (!target) return;
  target.deleted = true;
  target.updatedAt = Date.now();
  if (state.editingNoteId === noteId) resetNoteForm();
  saveAndScheduleSync();
  renderAll();

  showCornerToast('已删除这条日程', {
    onUndo: () => {
      target.deleted = false;
      target.updatedAt = Date.now();
      saveAndScheduleSync();
      renderAll();
      showCornerToast('已恢复日程');
    },
  });
}

function clearEntireDay(dateKey) {
  const day = state.data.days[dateKey];
  if (!day) return;
  const prevTint = day.cellColor || '';
  const prevStamps = [];
  const prevNotes = [];
  const now = Date.now();

  if (prevTint) {
    day.cellColor = '';
    day.cellColorUpdatedAt = now;
  }

  for (const [sid, rec] of Object.entries(day.stamps || {})) {
    if (rec && rec.active) {
      prevStamps.push({ sid, owner: rec.owner, color: rec.color });
      day.stamps[sid] = { ...rec, active: false, updatedAt: now };
    }
  }

  for (const n of day.notes || []) {
    if (!n.deleted) {
      prevNotes.push(n);
      n.deleted = true;
      n.updatedAt = now;
    }
  }

  if (!prevTint && prevStamps.length === 0 && prevNotes.length === 0) return;
  resetNoteForm();
  saveAndScheduleSync();
  renderAll();

  showCornerToast('已清空这天的记录', {
    onUndo: () => {
      const restoreNow = Date.now();
      if (prevTint) {
        day.cellColor = prevTint;
        day.cellColorUpdatedAt = restoreNow;
      }
      for (const st of prevStamps) {
        day.stamps[st.sid] = { owner: st.owner, color: st.color, active: true, updatedAt: restoreNow };
      }
      for (const n of prevNotes) {
        n.deleted = false;
        n.updatedAt = restoreNow;
      }
      saveAndScheduleSync();
      renderAll();
      showCornerToast('已恢复这天的记录');
    },
  });
}

function clearCompletedNotes() {
  const deletedTargets = [];
  const now = Date.now();

  for (const day of Object.values(state.data.days)) {
    for (const n of day.notes || []) {
      if (!n.deleted && n.done) {
        n.deleted = true;
        n.updatedAt = now;
        deletedTargets.push(n);
      }
    }
  }

  if (deletedTargets.length === 0) return;
  saveAndScheduleSync();
  renderAll();

  showCornerToast(`已清理 ${deletedTargets.length} 条完成日程`, {
    onUndo: () => {
      const restoreNow = Date.now();
      for (const n of deletedTargets) {
        n.deleted = false;
        n.updatedAt = restoreNow;
      }
      saveAndScheduleSync();
      renderAll();
      showCornerToast('已恢复清理的日程');
    },
  });
}

function startEditingNote(dateKey, noteId) {
  const day = state.data.days[dateKey];
  const note = day?.notes?.find((n) => n.id === noteId && !n.deleted);
  if (!note) return;

  state.editingNoteId = note.id;
  state.editingOriginDate = dateKey;
  state.ui.currentWriter = note.owner;
  state.ui.brushHex = WRITER_DEFAULT_INK[note.owner];
  saveUiPrefs();

  document.getElementById('editing-note-id').value = note.id;
  document.getElementById('note-title-input').value = note.text;
  document.getElementById('note-desc-input').value = note.desc || '';
  document.getElementById('cancel-edit-note-btn').hidden = false;
  document.getElementById('save-note-btn').textContent = '保存修改';
  renderSecondaryEditor();
  document.getElementById('note-title-input').focus();
}

function resetNoteForm() {
  state.editingNoteId = '';
  state.editingOriginDate = '';
  document.getElementById('editing-note-id').value = '';
  document.getElementById('note-title-input').value = '';
  document.getElementById('note-desc-input').value = '';
  document.getElementById('cancel-edit-note-btn').hidden = true;
  document.getElementById('save-note-btn').textContent = '记住这天';
}

function renderFormattedNoteText(note) {
  const parts = note.text.split(/\s*·\s*/).filter(Boolean);
  const isAllStampNames = note.isStampRecord || (parts.length > 0 && parts.every((p) => STAMP_NAME_SET.has(p)));
  if (!isAllStampNames) {
    return escapeHtml(note.text);
  }
  return `<span class="stamp-name-tokens">${parts
    .map((p) => `<span class="stamp-name-token">${escapeHtml(p)}</span>`)
    .join('<span class="stamp-token-sep" aria-hidden="true">·</span>')}</span>`;
}

/* ==========================================================================
   同步调度（优先网站 /api/calendar 云端接口，其次自定义 GitHub / Gist）
   ========================================================================== */
function encodeBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function decodeBase64Utf8(base64) {
  const binary = atob(base64.replace(/\s/g, ''));
  return new TextDecoder('utf-8', { fatal: false }).decode(
    Uint8Array.from(binary, (c) => c.charCodeAt(0)),
  );
}

function isCustomGithubConfigured(cfg = state.gh) {
  if (!cfg.token) return false;
  if (cfg.mode === 'repo') return Boolean(cfg.owner && cfg.repo && cfg.path);
  if (cfg.mode === 'gist') return true;
  return false;
}

function isAnyCloudSyncActive() {
  if (state.gh.mode === 'local') return false;
  if (state.gh.mode === 'auto') return state.serverSyncAvailable;
  return isCustomGithubConfigured();
}

function saveAndScheduleSync(options = {}) {
  saveLocalData();
  if (!isAnyCloudSyncActive() || state.gh.autoSync === false) return;
  clearTimeout(state.autoSyncTimer);
  state.autoSyncTimer = setTimeout(() => {
    syncNow({ pushChanges: true, silent: true, replaceAll: Boolean(options.replaceAll) });
  }, 1100);
}

async function githubFetch(url, token, options = {}) {
  return fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    },
  });
}

async function syncNow({ pushChanges = true, silent = false, configOverride = null, replaceAll = false } = {}) {
  const cfg = configOverride || state.gh;

  // 模式 1：网站内置 /api/calendar 云端同步（由密码 520 保护，免填令牌）
  if (cfg.mode === 'auto') {
    if (!state.passcode) return { ok: false, message: '尚未输入密码解锁' };
    state.syncState = 'syncing';
    renderSyncStatus();

    try {
      const { res, payload } = pushChanges
        ? await callServerCalendarApi('PUT', state.passcode, { data: state.data, replaceAll })
        : await callServerCalendarApi('GET', state.passcode);

      if (!res || !res.ok || !payload.syncReady) {
        state.serverSyncAvailable = false;
        state.syncState = 'idle';
        renderSyncStatus();
        return { ok: false, message: payload?.error || '当前环境未启用云端接口，已保存在本地浏览器' };
      }

      state.serverSyncAvailable = true;
      if (payload.data) {
        state.data = replaceAll ? normalizeData(payload.data) : mergeCalendarData(state.data, payload.data);
        saveLocalData();
      }
      state.syncState = 'online';
      renderAll();
      if (!silent) showCornerToast('已云端同步');
      return { ok: true, message: '网站云端同步正常' };
    } catch (err) {
      state.syncState = 'error';
      renderSyncStatus();
      if (!silent) showCornerToast(`同步失败：${err.message}`, true);
      return { ok: false, message: err.message };
    }
  }

  // 模式 2：自定义 GitHub 仓库或 Gist
  if (!isCustomGithubConfigured(cfg)) {
    return { ok: false, message: '尚未填写完整的 GitHub 同步参数' };
  }

  state.syncState = 'syncing';
  renderSyncStatus();

  try {
    if (cfg.mode === 'repo') {
      const cleanPath = cfg.path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
      const branch = cfg.branch || 'main';
      const getUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cleanPath}?ref=${encodeURIComponent(branch)}`;

      const getRes = await githubFetch(getUrl, cfg.token);
      let remoteData = null;
      let sha = '';

      if (getRes.status === 200) {
        const body = await getRes.json();
        sha = body.sha || '';
        if (body.content) remoteData = JSON.parse(decodeBase64Utf8(body.content));
      } else if (getRes.status !== 404) {
        const errBody = await getRes.json().catch(() => ({}));
        throw new Error(errBody.message || `读取仓库失败 (HTTP ${getRes.status})`);
      }

      if (remoteData && !replaceAll) {
        state.data = mergeCalendarData(state.data, remoteData);
        saveLocalData();
      }

      if (pushChanges) {
        const putUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cleanPath}`;
        const payload = {
          message: `chore(calendar): update shared calendar (${getTodayKey()})`,
          content: encodeBase64Utf8(JSON.stringify(state.data, null, 2) + '\n'),
          branch,
        };
        if (sha) payload.sha = sha;

        const putRes = await githubFetch(putUrl, cfg.token, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (putRes.status === 409) {
          return await syncNow({ pushChanges: true, silent, configOverride: cfg, replaceAll });
        }
        if (!putRes.ok) {
          const errBody = await putRes.json().catch(() => ({}));
          throw new Error(errBody.message || `写入仓库失败 (HTTP ${putRes.status})`);
        }
      }
    } else if (cfg.mode === 'gist') {
      const filename = cfg.gistFilename || 'calendar.json';
      if (cfg.gistId) {
        const getRes = await githubFetch(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, cfg.token);
        if (!getRes.ok) throw new Error(`读取 Gist 失败 (HTTP ${getRes.status})`);
        const gist = await getRes.json();
        const fileObj = gist.files && gist.files[filename];
        if (fileObj && fileObj.content && !replaceAll) {
          state.data = mergeCalendarData(state.data, JSON.parse(fileObj.content));
          saveLocalData();
        }
        if (pushChanges) {
          const patchRes = await githubFetch(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, cfg.token, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ files: { [filename]: { content: JSON.stringify(state.data, null, 2) } } }),
          });
          if (!patchRes.ok) throw new Error(`更新 Gist 失败 (HTTP ${patchRes.status})`);
        }
      } else if (pushChanges) {
        const createRes = await githubFetch('https://api.github.com/gists', cfg.token, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: '我们的小日历共享数据',
            public: false,
            files: { [filename]: { content: JSON.stringify(state.data, null, 2) } },
          }),
        });
        if (!createRes.ok) throw new Error(`创建 Gist 失败 (HTTP ${createRes.status})`);
        const created = await createRes.json();
        cfg.gistId = created.id;
        state.gh.gistId = created.id;
        saveGithubConfig();
      }
    }

    const timeStr = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    state.syncState = 'online';
    renderAll();
    if (!silent) showCornerToast('已同步到 GitHub');
    return { ok: true, message: `已连接并同步（${timeStr}）` };
  } catch (err) {
    state.syncState = 'error';
    renderSyncStatus();
    if (!silent) showCornerToast(`同步失败：${err.message}`, true);
    return { ok: false, message: err.message };
  }
}

/* ==========================================================================
   右下角小弹窗 & iOS Sheet 顺滑收起
   ========================================================================== */
function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

let activeUndoHandler = null;

function showCornerToast(msg, options = false) {
  const isError = typeof options === 'boolean' ? options : Boolean(options?.isError);
  const onUndo = typeof options === 'object' && typeof options?.onUndo === 'function' ? options.onUndo : null;

  const toast = document.getElementById('corner-toast');
  const textEl = document.getElementById('corner-toast-text');
  const iconEl = document.getElementById('corner-toast-icon');
  const undoBtn = document.getElementById('corner-toast-undo-btn');

  activeUndoHandler = onUndo;
  textEl.textContent = msg;
  iconEl.textContent = isError ? '!' : '✓';
  toast.classList.toggle('is-error', isError);
  toast.dataset.hasAction = String(Boolean(onUndo));
  undoBtn.hidden = !onUndo;
  toast.dataset.visible = 'true';

  clearTimeout(showCornerToast._timer);
  showCornerToast._timer = setTimeout(() => {
    toast.dataset.visible = 'false';
    toast.dataset.hasAction = 'false';
    activeUndoHandler = null;
  }, onUndo ? 4200 : 2800);
}

function closeDialogSmoothly(dialog) {
  if (!dialog || !dialog.open || dialog.classList.contains('is-closing')) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    dialog.close();
    return;
  }
  dialog.classList.add('is-closing');
  const finish = () => {
    dialog.classList.remove('is-closing');
    if (dialog.open) dialog.close();
  };
  dialog.addEventListener('transitionend', finish, { once: true });
  setTimeout(finish, 340);
}

/* ==========================================================================
   界面渲染
   ========================================================================== */
function renderAll() {
  renderHeaderAndTabs();
  renderSyncStatus();
  renderPatternFilterBars();
  renderMonthCalendar();
  renderScheduleStream();
  renderSecondaryEditor();
  renderMemoryFooter();
}

function findTogetherDateKey() {
  const configured = state.data.meta?.togetherDate;
  if (typeof configured === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(configured)) {
    return configured;
  }

  for (const key of Object.keys(state.data.days).sort()) {
    const notes = getVisibleNotes(key);
    if (notes.some((n) => n.text.includes('在一起') || (n.desc && n.desc.includes('在一起')))) {
      return key;
    }
  }
  return '';
}

function getStampUsageStats() {
  const buckets = new Map();
  for (const id of FOOTER_STAMP_PRIORITY) {
    buckets.set(id, {
      id,
      def: STAMP_MAP[id],
      count: 0,
      colorCounts: new Map(),
      latestAt: 0,
      latestColor: WRITER_DEFAULT_INK.a,
    });
  }

  for (const day of Object.values(state.data.days)) {
    if (!day || !day.stamps) continue;
    for (const id of FOOTER_STAMP_PRIORITY) {
      const rec = day.stamps[id];
      if (!rec || !rec.active) continue;
      const b = buckets.get(id);
      const hex = validHex(rec.color, rec.owner).toLowerCase();
      b.count += 1;
      b.colorCounts.set(hex, (b.colorCounts.get(hex) || 0) + 1);
      const ts = Number(rec.updatedAt) || 0;
      if (ts >= b.latestAt) {
        b.latestAt = ts;
        b.latestColor = hex;
      }
    }
  }

  return FOOTER_STAMP_PRIORITY.map((id) => {
    const b = buckets.get(id);
    let dominantColor = b.latestColor;
    let bestFreq = 0;
    for (const [hex, freq] of b.colorCounts.entries()) {
      if (freq > bestFreq) {
        bestFreq = freq;
        dominantColor = hex;
      }
    }
    return {
      id,
      def: b.def,
      count: b.count,
      color: b.count > 0 ? dominantColor : '',
    };
  });
}

function sortFooterStampItems(items) {
  return [...items].sort((a, b) => {
    const aTop = a.id === 'circle' ? 0 : a.id === 'heart' ? 1 : 2;
    const bTop = b.id === 'circle' ? 0 : b.id === 'heart' ? 1 : 2;
    if (aTop !== bTop) return aTop - bTop;
    if (aTop === 2 && b.count !== a.count) return b.count - a.count;
    return FOOTER_STAMP_PRIORITY.indexOf(a.id) - FOOTER_STAMP_PRIORITY.indexOf(b.id);
  });
}

const countFormatter = new Intl.NumberFormat('zh-CN');

function renderMemoryFooter() {
  const footerEl = document.getElementById('app-memory-footer');
  const textEl = document.getElementById('app-memory-text');
  if (!footerEl || !textEl) return;

  const togetherKey = findTogetherDateKey();
  const allStats = getStampUsageStats();
  const totalAnyStamps = allStats.reduce((sum, s) => sum + s.count, 0);
  const enabledIds = normalizeFooterStamps(state.data.meta?.footerStamps);
  const enabledSet = new Set(enabledIds);

  const enabledStats = allStats.filter((s) => enabledSet.has(s.id));
  let displayStamps = sortFooterStampItems(enabledStats.filter((s) => s.count > 0));

  if (
    displayStamps.length === 0 &&
    enabledStats.length > 0 &&
    enabledStats.length < FOOTER_STAMP_PRIORITY.length &&
    totalAnyStamps > 0
  ) {
    displayStamps = sortFooterStampItems(enabledStats);
  }

  if (!togetherKey && displayStamps.length === 0) {
    footerEl.hidden = true;
    textEl.innerHTML = '';
    return;
  }

  let dayHtml = '';
  if (togetherKey) {
    const elapsed = diffDays(togetherKey, getTodayKey());
    dayHtml =
      elapsed >= 0
        ? `<span class="app-memory-clause">距离我们在一起已经 <strong class="app-memory-num">${countFormatter.format(elapsed)}</strong> 天</span>`
        : `<span class="app-memory-clause">距离我们在一起还有 <strong class="app-memory-num">${countFormatter.format(Math.abs(elapsed))}</strong> 天</span>`;
  }

  let stampHtml = '';
  if (displayStamps.length > 0) {
    const chipsHtml = displayStamps
      .map((item) => {
        const label = `${item.def.name} ${countFormatter.format(item.count)} 个`;
        return `<span class="app-memory-stamp-chip" title="${escapeHtml(item.def.name)}：${countFormatter.format(item.count)} 个" aria-label="${escapeHtml(label)}">${renderMaskIcon(item.id, 'app-memory-stamp-icon', item.color || WRITER_DEFAULT_INK.a)}<strong class="app-memory-stamp-count">${countFormatter.format(item.count)}</strong></span>`;
      })
      .join('');
    stampHtml = `<span class="app-memory-clause app-memory-stamps-wrap"><span>共留下了</span><span class="app-memory-stamp-list">${chipsHtml}</span></span>`;
  } else if (enabledStats.length > 0 && totalAnyStamps === 0 && togetherKey) {
    stampHtml = `<span class="app-memory-clause">还没有留下印章</span>`;
  }

  if (dayHtml && stampHtml) {
    textEl.innerHTML = `${dayHtml}<span class="app-memory-sep" aria-hidden="true">·</span>${stampHtml}`;
  } else {
    textEl.innerHTML = dayHtml || stampHtml;
  }

  footerEl.hidden = !(dayHtml || stampHtml);
}

function renderSettingsFooterStampPicker(selectedIds) {
  const container = document.getElementById('settings-footer-stamps');
  if (!container) return;
  const selectedSet = new Set(normalizeFooterStamps(selectedIds));
  const statsById = Object.fromEntries(getStampUsageStats().map((s) => [s.id, s]));

  container.innerHTML = FOOTER_STAMP_PRIORITY.map((id) => {
    const stat = statsById[id];
    const active = selectedSet.has(id);
    const countText = countFormatter.format(stat.count);
    const iconColor = stat.color || (active ? WRITER_DEFAULT_INK.a : '');
    return `
      <button
        type="button"
        class="settings-stamp-btn ${active ? 'is-selected' : ''}"
        data-settings-stamp="${id}"
        aria-pressed="${active}"
        title="${escapeHtml(stat.def.name)}（已留下 ${countText} 个）"
        aria-label="${escapeHtml(stat.def.name)}，已留下 ${countText} 个"
      >
        ${renderMaskIcon(id, 'settings-stamp-icon', iconColor)}
        <span class="settings-stamp-count">${countText}</span>
      </button>
    `;
  }).join('');
}

function renderHeaderAndTabs() {
  const { title, personA, personB } = state.data.meta;
  document.getElementById('calendar-title-display').textContent = title;
  document.title = title;

  for (const el of document.querySelectorAll('[data-role-name="a"]')) el.textContent = personA;
  for (const el of document.querySelectorAll('[data-role-name="b"]')) el.textContent = personB;
  for (const el of document.querySelectorAll('[data-role-name="both"]')) el.textContent = '一起';

  const isCal = state.mainView === 'calendar';
  document.getElementById('main-view-tabs').dataset.activeIndex = isCal ? '0' : '1';
  document.getElementById('view-calendar').hidden = !isCal;
  document.getElementById('view-overview').hidden = isCal;
  document.getElementById('tab-view-calendar').classList.toggle('is-active', isCal);
  document.getElementById('tab-view-calendar').setAttribute('aria-selected', String(isCal));
  document.getElementById('tab-view-overview').classList.toggle('is-active', !isCal);
  document.getElementById('tab-view-overview').setAttribute('aria-selected', String(!isCal));
}

function renderSyncStatus() {
  const dot = document.getElementById('sync-status-dot');
  const syncBtn = document.getElementById('sync-now-btn');

  dot.classList.remove('is-online', 'is-syncing', 'is-error');
  if (!isAnyCloudSyncActive()) {
    syncBtn.hidden = true;
    return;
  }
  syncBtn.hidden = false;
  if (state.syncState === 'syncing') dot.classList.add('is-syncing');
  else if (state.syncState === 'error') dot.classList.add('is-error');
  else dot.classList.add('is-online');
}

function renderPatternFilterBars() {
  const html = STAMPS.map((s) => {
    const active = state.filterStamp === s.id;
    return `
      <button
        type="button"
        class="pattern-filter-btn ${active ? 'is-active' : ''}"
        data-filter-stamp="${s.id}"
        aria-label="筛选${s.aria}"
        aria-pressed="${active}"
      >
        ${renderMaskIcon(s.id)}
      </button>
    `;
  }).join('');

  document.getElementById('cal-pattern-filter-bar').innerHTML = html;
  document.getElementById('stream-pattern-filter-bar').innerHTML = html;

  document.getElementById('cal-filter-drawer').dataset.open = String(state.calFilterOpen);
  document.getElementById('cal-filter-toggle-btn').setAttribute('aria-expanded', String(state.calFilterOpen));
  document.getElementById('cal-filter-dot').hidden = !state.filterStamp;

  const hasAnyStreamFilter =
    Boolean(state.filterStamp) ||
    state.filterOwner !== 'all' ||
    Boolean(state.searchQuery.trim()) ||
    state.scheduleLayout !== 'list';

  document.getElementById('stream-filter-drawer').dataset.open = String(state.streamFilterOpen);
  document.getElementById('stream-filter-toggle-btn').setAttribute('aria-expanded', String(state.streamFilterOpen));
  document.getElementById('stream-filter-dot').hidden = !hasAnyStreamFilter;
  document.getElementById('clear-all-filters-btn').hidden = !(
    state.filterStamp ||
    state.filterOwner !== 'all' ||
    state.searchQuery.trim()
  );
}

function renderMonthCalendar() {
  const { viewYear, viewMonth } = state;
  const weekStart = state.data.meta.weekStart;
  const todayKey = getTodayKey();

  document.getElementById('month-en-label').textContent = `${EN_MONTHS[viewMonth - 1]} ${viewYear}`;
  document.getElementById('month-cn-label').textContent = `${viewYear} 年 ${viewMonth} 月`;

  const order = weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  document.getElementById('weekday-row').innerHTML = order
    .map((wk) => `<div class="weekday-cell ${wk === 0 || wk === 6 ? 'is-weekend' : ''}" role="columnheader">${CN_WEEKDAYS[wk]}</div>`)
    .join('');

  const firstDayWk = getWeekdayIndex(viewYear, viewMonth, 1);
  const leading = (firstDayWk - weekStart + 7) % 7;
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  const totalCells = Math.ceil((leading + daysInMonth) / 7) * 7;

  const cellsHtml = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(viewYear, viewMonth - 1, 1 - leading + i);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    const d = dt.getDate();
    const key = formatDateKey(y, m, d);
    const wk = dt.getDay();

    const isCurrentMonth = y === viewYear && m === viewMonth;
    const isToday = key === todayKey;
    const isWeekend = wk === 0 || wk === 6;

    const tint = getDayCellTint(key);
    const stamps = getActiveStamps(key);
    const notes = getVisibleNotes(key);
    const stampById = Object.fromEntries(stamps.map((s) => [s.id, s]));
    const dimmedByFilter = Boolean(state.filterStamp && !stampById[state.filterStamp]);

    const highlighterHtml = stampById.highlighter
      ? renderMaskIcon('highlighter', 'cell-highlighter-mark', stampById.highlighter.color)
      : '';

    let frameHtml = '';
    if (stampById.circle) {
      frameHtml = renderMaskIcon('circle', 'cell-frame-mark', stampById.circle.color);
    } else if (stampById.square) {
      frameHtml = renderMaskIcon('square', 'cell-frame-mark', stampById.square.color);
    }

    const waveHtml = stampById.wave
      ? renderMaskIcon('wave', 'cell-wave-mark', stampById.wave.color)
      : '';

    const stageIds = ['drop', 'heart', 'holdhands', 'star'];
    if (stampById.circle && stampById.square) stageIds.push('square');

    const activeStageStamps = stageIds.filter((id) => stampById[id]).map((id) => stampById[id]);
    const stageIconsHtml = activeStageStamps
      .map((st) => renderMaskIcon(st.id, 'stage-stamp-item', st.color))
      .join('');

    const quietDotsHtml =
      stamps.length === 0 && notes.length > 0
        ? `<span class="cell-quiet-dots" aria-hidden="true">${notes
            .slice(0, 3)
            .map((n) => `<i class="quiet-note-dot ink-dot--${n.owner}"></i>`)
            .join('')}</span>`
        : '';

    const dayLabelText = !isCurrentMonth && d === 1 ? `${m}/${d}` : String(d);
    const ariaText = `${y}年${m}月${d}日${isToday ? '，今天' : ''}${stamps.length ? `，${stamps.length}个图案标记` : ''}${notes.length ? `，${notes.length}项日程` : ''}`;

    cellsHtml.push(`
      <button
        type="button"
        role="gridcell"
        class="day-cell ${isCurrentMonth ? '' : 'is-other-month'} ${isToday ? 'is-today' : ''} ${isWeekend ? 'is-weekend' : ''} ${dimmedByFilter ? 'is-filter-dimmed' : ''}"
        data-date-key="${key}"
        ${tint ? `data-cell-tint="${tint}"` : ''}
        aria-label="${escapeHtml(ariaText)}"
      >
        ${highlighterHtml}
        <div class="day-top-row">
          <div class="day-num-wrap">
            ${frameHtml}
            <span class="day-num">${dayLabelText}</span>
            ${isToday ? '<span class="today-dot" aria-hidden="true"></span>' : ''}
            ${waveHtml}
          </div>
        </div>
        <div class="cell-art-stage" data-count="${activeStageStamps.length}" data-dense="${activeStageStamps.length >= 3}">
          ${stageIconsHtml}
          ${quietDotsHtml}
        </div>
      </button>
    `);
  }

  const gridEl = document.getElementById('days-grid');
  gridEl.innerHTML = cellsHtml.join('');

  if (state.monthSlideDir) {
    const cls = state.monthSlideDir === 'next' ? 'anim-slide-next' : 'anim-slide-prev';
    state.monthSlideDir = '';
    gridEl.classList.remove('anim-slide-next', 'anim-slide-prev');
    void gridEl.offsetWidth;
    gridEl.classList.add(cls);
  }
}

function renderSecondaryEditor() {
  const key = state.selectedDate;
  const todayKey = getTodayKey();
  const writer = state.ui.currentWriter;
  const brushHex = state.ui.brushHex;
  const stamps = getActiveStamps(key);
  const stampMap = Object.fromEntries(stamps.map((s) => [s.id, s]));
  const notes = getVisibleNotes(key);
  const currentTint = getDayCellTint(key);

  document.getElementById('editor-day-rel').textContent = formatRelativeDay(key, todayKey);
  document.getElementById('editor-date-heading').textContent = formatHumanDate(key, false);
  document.getElementById('editor-date-input').value = key;

  const brushCard = document.getElementById('editor-brush-card');
  brushCard.style.setProperty('--active-brush-hex', brushHex);

  for (const pill of brushCard.querySelectorAll('.writer-pill')) {
    const active = pill.dataset.writer === writer;
    pill.classList.toggle('is-active', active);
    pill.setAttribute('aria-pressed', String(active));
  }

  document.getElementById('brush-ink-palette').innerHTML = BRUSH_INKS.map((ink) => {
    const active = ink.hex.toLowerCase() === brushHex.toLowerCase();
    return `
      <button
        type="button"
        class="ink-swatch-btn ${active ? 'is-active' : ''}"
        style="--swatch-hex:${ink.hex}"
        data-pick-ink="${ink.hex}"
        aria-label="画笔颜色：${ink.aria}"
        aria-pressed="${active}"
      ></button>
    `;
  }).join('');

  document.getElementById('editor-clear-stamps').hidden = stamps.length === 0;
  document.getElementById('clear-entire-day-btn').hidden = !(
    currentTint ||
    stamps.length > 0 ||
    notes.length > 0
  );

  document.getElementById('editor-stamp-bar').innerHTML = STAMPS.map((s) => {
    const active = stampMap[s.id];
    const colorStyle = active ? `color:${active.color};` : '';
    const dot = active ? `<span class="stamp-owner-corner-dot" aria-hidden="true"></span>` : '';
    return `
      <button
        type="button"
        class="pure-stamp-btn ${active ? 'is-stamped' : ''}"
        style="${colorStyle}"
        data-toggle-stamp="${s.id}"
        aria-label="${s.aria}"
        aria-pressed="${Boolean(active)}"
      >
        ${renderMaskIcon(s.id)}
        ${dot}
      </button>
    `;
  }).join('');

  document.getElementById('editor-cell-tints').innerHTML = CELL_TINTS.map((t) => {
    const active = currentTint === t.id;
    return `
      <button
        type="button"
        class="cell-tint-btn ${active ? 'is-active' : ''}"
        style="--tint-preview:${t.preview}"
        data-pick-tint="${t.id}"
        aria-label="格子底色：${t.aria}"
        aria-pressed="${active}"
      ></button>
    `;
  }).join('');

  document.getElementById('editor-notes-list').innerHTML = notes
    .map((n) => {
      const descHtml = n.desc ? `<div class="note-desc">${escapeHtml(n.desc)}</div>` : '';
      return `
        <li class="note-item ${n.done ? 'is-done' : ''}">
          <button
            type="button"
            class="note-check-btn"
            data-note-toggle="${escapeHtml(n.id)}"
            data-note-date="${key}"
            aria-label="${n.done ? '标为未完成' : '标为已完成'}"
          >${n.done ? '✓' : ''}</button>
          <div class="note-body">
            <div class="note-title-row">
              <span class="note-text">${renderFormattedNoteText(n)}</span>
              <span class="owner-badge owner-badge--${n.owner}">${escapeHtml(getOwnerLabel(n.owner))}</span>
            </div>
            ${descHtml}
          </div>
          <div class="note-row-actions">
            <button
              type="button"
              class="note-icon-btn"
              data-note-edit="${escapeHtml(n.id)}"
              data-note-date="${key}"
              aria-label="编辑这条日程"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button
              type="button"
              class="note-icon-btn is-delete"
              data-note-delete="${escapeHtml(n.id)}"
              data-note-date="${key}"
              title="删除这条日程"
              aria-label="删除这条日程"
            >${TRASH_SVG}</button>
          </div>
        </li>
      `;
    })
    .join('');
}

function renderScheduleStream() {
  const todayKey = getTodayKey();
  const ownerFilter = state.filterOwner;
  const stampFilter = state.filterStamp;
  const q = state.searchQuery.trim().toLowerCase();

  const flatEntries = [];
  const upcomingDays = [];
  const pastDays = [];
  let totalNoteCount = 0;

  for (const key of Object.keys(state.data.days).sort()) {
    const allStamps = getActiveStamps(key);
    const allNotes = getVisibleNotes(key);
    if (allStamps.length === 0 && allNotes.length === 0) continue;

    if (stampFilter && !allStamps.some((s) => s.id === stampFilter)) continue;

    const matchOwner = (owner) => ownerFilter === 'all' || owner === ownerFilter;
    const filteredStamps = allStamps.filter((s) => matchOwner(s.owner));
    const filteredNotes = allNotes.filter(
      (n) =>
        matchOwner(n.owner) &&
        (!q || n.text.toLowerCase().includes(q) || (n.desc && n.desc.toLowerCase().includes(q)) || key.includes(q)),
    );

    if (filteredNotes.length === 0 && !(stampFilter && filteredStamps.length > 0)) continue;

    const tint = getDayCellTint(key);
    totalNoteCount += filteredNotes.length;

    flatEntries.push({ dateKey: key, tint, stamps: allStamps, notes: filteredNotes });

    if (key >= todayKey) {
      const pending = filteredNotes.filter((n) => !n.done);
      const completed = filteredNotes.filter((n) => n.done);
      if (pending.length > 0 || (filteredStamps.length > 0 && completed.length === 0 && stampFilter)) {
        upcomingDays.push({ dateKey: key, tint, stamps: allStamps, notes: pending });
      }
      if (completed.length > 0) {
        pastDays.push({ dateKey: key, tint, stamps: allStamps, notes: completed });
      }
    } else {
      pastDays.push({ dateKey: key, tint, stamps: allStamps, notes: filteredNotes });
    }
  }

  flatEntries.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  upcomingDays.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  pastDays.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  for (const btn of document.querySelectorAll('[data-filter-owner]')) {
    btn.classList.toggle('is-active', btn.dataset.filterOwner === state.filterOwner);
  }
  for (const btn of document.querySelectorAll('[data-layout-mode]')) {
    btn.classList.toggle('is-active', btn.dataset.layoutMode === state.scheduleLayout);
  }

  let totalCompletedCount = 0;
  for (const dKey of Object.keys(state.data.days)) {
    totalCompletedCount += getVisibleNotes(dKey).filter((n) => n.done).length;
  }
  document.getElementById('clear-completed-notes-btn').hidden = totalCompletedCount === 0;

  document.getElementById('stream-count-label').textContent =
    totalNoteCount > 0 ? `记下的日程 · ${totalNoteCount}` : '记下的日程';

  const isListMode = state.scheduleLayout === 'list';
  document.getElementById('pure-schedule-list').hidden = !isListMode;
  document.getElementById('split-schedule-columns').hidden = isListMode;

  if (isListMode) {
    document.getElementById('pure-schedule-list').innerHTML = renderTimelineCards(
      flatEntries,
      '还没有记下的日程，回台历点任意一天做标记或写两句吧。',
    );
  } else {
    document.getElementById('upcoming-count-pill').textContent = String(upcomingDays.length);
    document.getElementById('past-count-pill').textContent = String(pastDays.length);
    document.getElementById('overview-upcoming-list').innerHTML = renderTimelineCards(
      upcomingDays,
      '后面暂时没有待做安排。',
    );
    document.getElementById('overview-past-list').innerHTML = renderTimelineCards(
      pastDays,
      '还没有做过的记录。',
    );
  }
}

function renderTimelineCards(entries, emptyMsg) {
  const todayKey = getTodayKey();
  if (entries.length === 0) {
    return `<div class="empty-day-box">${escapeHtml(emptyMsg)}</div>`;
  }

  return entries
    .map((entry) => {
      const rel = formatRelativeDay(entry.dateKey, todayKey);
      const stampsHtml = entry.stamps.length
        ? `<div class="timeline-pure-stamps">${entry.stamps
            .map((s) => renderMaskIcon(s.id, 'timeline-pure-stamp-icon', s.color))
            .join('')}</div>`
        : '';

      const notesHtml = entry.notes.length
        ? `<ul class="timeline-notes-sublist">${entry.notes
            .map((n) => {
              const descHtml = n.desc ? `<div class="timeline-note-desc">${escapeHtml(n.desc)}</div>` : '';
              return `
                <li class="timeline-note-row ${n.done ? 'is-done' : ''}">
                  <button
                    type="button"
                    class="note-check-btn"
                    data-note-toggle="${escapeHtml(n.id)}"
                    data-note-date="${entry.dateKey}"
                    aria-label="${n.done ? '标为未完成' : '标为已完成'}"
                  >${n.done ? '✓' : ''}</button>
                  <div class="timeline-note-content">
                    <div class="timeline-note-head">
                      <span class="timeline-note-label">${renderFormattedNoteText(n)}</span>
                      <span class="owner-badge owner-badge--${n.owner}">${escapeHtml(getOwnerLabel(n.owner))}</span>
                    </div>
                    ${descHtml}
                  </div>
                  <div class="timeline-note-actions">
                    <button
                      type="button"
                      class="note-delete-pill-btn"
                      data-note-delete="${escapeHtml(n.id)}"
                      data-note-date="${entry.dateKey}"
                      title="删除这条日程"
                      aria-label="删除这条日程"
                    >${TRASH_SVG}</button>
                  </div>
                </li>
              `;
            })
            .join('')}</ul>`
        : '';

      return `
        <article class="timeline-card" ${entry.tint ? `data-cell-tint="${entry.tint}"` : ''}>
          <div class="timeline-date-row">
            <div class="timeline-date-left">
              <button type="button" class="timeline-jump-btn" data-open-date="${entry.dateKey}">
                ${escapeHtml(formatHumanDate(entry.dateKey, true))}
              </button>
              <span class="timeline-rel-tag">${escapeHtml(rel)}</span>
            </div>
            ${stampsHtml}
          </div>
          ${notesHtml}
        </article>
      `;
    })
    .join('');
}

/* ==========================================================================
   事件绑定
   ========================================================================== */
function openSecondaryEditorForDate(dateKey) {
  if (!state.unlocked) return;
  const { year, month } = parseDateKey(dateKey);
  state.selectedDate = dateKey;
  state.viewYear = year;
  state.viewMonth = month;
  resetNoteForm();
  renderAll();

  const dialog = document.getElementById('day-editor-dialog');
  if (!dialog.open) {
    dialog.classList.remove('is-closing');
    dialog.showModal();
  }
}

function stepMonth(delta) {
  state.monthSlideDir = delta > 0 ? 'next' : 'prev';
  state.viewMonth += delta;
  if (state.viewMonth < 1) {
    state.viewMonth = 12;
    state.viewYear -= 1;
  } else if (state.viewMonth > 12) {
    state.viewMonth = 1;
    state.viewYear += 1;
  }
  renderMonthCalendar();
}

function setupTouchMonthSwipe() {
  const area = document.getElementById('calendar-swipe-area');
  let startX = 0;
  let startY = 0;
  let tracking = false;

  area.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });

  area.addEventListener('touchend', (e) => {
    if (!tracking || e.changedTouches.length !== 1) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      stepMonth(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
}

function setupDialogBackdropSmoothClose() {
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        event.preventDefault();
        closeDialogSmoothly(dialog);
      }
    });
  }
}

function bindEvents() {
  // 密码锁表单提交
  document.getElementById('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = document.getElementById('auth-passcode-input').value;
    await verifyPasscodeAndUnlock(val);
  });

  document.getElementById('lock-calendar-btn').addEventListener('click', lockCalendar);

  setupDialogBackdropSmoothClose();
  setupTouchMonthSwipe();

  document.addEventListener('click', (e) => {
    if (!state.unlocked) return;

    const smoothCloseBtn = e.target.closest('[data-smooth-close]');
    if (smoothCloseBtn) {
      closeDialogSmoothly(document.getElementById(smoothCloseBtn.dataset.smoothClose));
      return;
    }

    const viewBtn = e.target.closest('[data-main-view]');
    if (viewBtn) {
      const next = viewBtn.dataset.mainView;
      if (state.mainView !== next) {
        state.mainView = next;
        renderHeaderAndTabs();
        renderScheduleStream();
      }
      return;
    }

    const dayCell = e.target.closest('.day-cell');
    if (dayCell) {
      openSecondaryEditorForDate(dayCell.dataset.dateKey);
      return;
    }

    const openDateBtn = e.target.closest('[data-open-date]');
    if (openDateBtn) {
      openSecondaryEditorForDate(openDateBtn.dataset.openDate);
      return;
    }

    const writerBtn = e.target.closest('.writer-pill');
    if (writerBtn) {
      const w = validOwner(writerBtn.dataset.writer);
      state.ui.currentWriter = w;
      state.ui.brushHex = WRITER_DEFAULT_INK[w];
      saveUiPrefs();
      renderSecondaryEditor();
      return;
    }

    const inkBtn = e.target.closest('[data-pick-ink]');
    if (inkBtn) {
      state.ui.brushHex = inkBtn.dataset.pickInk;
      saveUiPrefs();
      renderSecondaryEditor();
      return;
    }

    const stampBtn = e.target.closest('[data-toggle-stamp]');
    if (stampBtn) {
      toggleStampOnDate(state.selectedDate, stampBtn.dataset.toggleStamp);
      return;
    }

    const tintBtn = e.target.closest('[data-pick-tint]');
    if (tintBtn) {
      setDayCellTint(state.selectedDate, tintBtn.dataset.pickTint);
      return;
    }

    const filterStampBtn = e.target.closest('[data-filter-stamp]');
    if (filterStampBtn) {
      const sid = filterStampBtn.dataset.filterStamp;
      state.filterStamp = state.filterStamp === sid ? '' : sid;
      renderAll();
      return;
    }

    const filterOwnerBtn = e.target.closest('[data-filter-owner]');
    if (filterOwnerBtn) {
      state.filterOwner = filterOwnerBtn.dataset.filterOwner;
      renderPatternFilterBars();
      renderScheduleStream();
      return;
    }

    const layoutBtn = e.target.closest('[data-layout-mode]');
    if (layoutBtn) {
      state.scheduleLayout = layoutBtn.dataset.layoutMode;
      renderPatternFilterBars();
      renderScheduleStream();
      return;
    }

    const checkBtn = e.target.closest('[data-note-toggle]');
    if (checkBtn) {
      toggleNoteDone(checkBtn.dataset.noteDate, checkBtn.dataset.noteToggle);
      return;
    }

    const editBtn = e.target.closest('[data-note-edit]');
    if (editBtn) {
      startEditingNote(editBtn.dataset.noteDate, editBtn.dataset.noteEdit);
      return;
    }

    const delBtn = e.target.closest('[data-note-delete]');
    if (delBtn) {
      deleteNote(delBtn.dataset.noteDate, delBtn.dataset.noteDelete);
      return;
    }
  });

  document.getElementById('top-open-editor-btn').addEventListener('click', () => {
    openSecondaryEditorForDate(state.selectedDate || getTodayKey());
  });

  document.getElementById('cal-filter-toggle-btn').addEventListener('click', () => {
    state.calFilterOpen = !state.calFilterOpen;
    renderPatternFilterBars();
  });

  document.getElementById('stream-filter-toggle-btn').addEventListener('click', () => {
    state.streamFilterOpen = !state.streamFilterOpen;
    renderPatternFilterBars();
  });

  document.getElementById('clear-all-filters-btn').addEventListener('click', () => {
    state.filterStamp = '';
    state.filterOwner = 'all';
    state.searchQuery = '';
    document.getElementById('overview-search-input').value = '';
    renderAll();
  });

  document.getElementById('prev-month-btn').addEventListener('click', () => stepMonth(-1));
  document.getElementById('next-month-btn').addEventListener('click', () => stepMonth(1));
  document.getElementById('goto-today-btn').addEventListener('click', () => {
    const t = getTodayParts();
    state.viewYear = t.year;
    state.viewMonth = t.month;
    state.selectedDate = getTodayKey();
    renderAll();
  });

  const changeEditorDate = (newKey) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newKey)) return;
    const { year, month } = parseDateKey(newKey);
    state.selectedDate = newKey;
    state.viewYear = year;
    state.viewMonth = month;
    if (!state.editingNoteId) resetNoteForm();
    renderAll();
  };

  document.getElementById('editor-prev-day').addEventListener('click', () => {
    changeEditorDate(addDaysToKey(state.selectedDate, -1));
  });
  document.getElementById('editor-next-day').addEventListener('click', () => {
    changeEditorDate(addDaysToKey(state.selectedDate, 1));
  });
  document.getElementById('editor-date-input').addEventListener('change', (e) => {
    if (e.target.value) changeEditorDate(e.target.value);
  });

  document.getElementById('editor-clear-stamps').addEventListener('click', () => {
    clearDayStamps(state.selectedDate);
  });

  document.getElementById('clear-entire-day-btn').addEventListener('click', () => {
    clearEntireDay(state.selectedDate);
  });

  document.getElementById('clear-completed-notes-btn').addEventListener('click', () => {
    clearCompletedNotes();
  });

  document.getElementById('corner-toast-undo-btn').addEventListener('click', () => {
    if (typeof activeUndoHandler === 'function') {
      const fn = activeUndoHandler;
      activeUndoHandler = null;
      fn();
    }
  });

  document.getElementById('schedule-edit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const titleInput = document.getElementById('note-title-input');
    const descInput = document.getElementById('note-desc-input');
    const hasActiveStamps = getActiveStamps(state.selectedDate).length > 0;
    if (!titleInput.value.trim() && !hasActiveStamps) {
      showCornerToast('先点选图案或输入日程内容');
      titleInput.focus();
      return;
    }
    const saved = upsertNote({
      targetDateKey: state.selectedDate,
      title: titleInput.value,
      desc: descInput.value,
      editingId: state.editingNoteId,
      originDateKey: state.editingOriginDate,
    });
    if (saved) showCornerToast('已记住这天');
  });

  document.getElementById('cancel-edit-note-btn').addEventListener('click', resetNoteForm);
  document.getElementById('day-editor-dialog').addEventListener('close', resetNoteForm);

  document.getElementById('overview-search-input').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderPatternFilterBars();
    renderScheduleStream();
  });

  // 设置弹窗
  const profileDialog = document.getElementById('profile-dialog');
  document.getElementById('open-profile-btn').addEventListener('click', () => {
    document.getElementById('input-calendar-title').value = state.data.meta.title;
    document.getElementById('input-name-a').value = state.data.meta.personA;
    document.getElementById('input-name-b').value = state.data.meta.personB;
    document.getElementById('input-week-start').value = String(state.data.meta.weekStart);
    document.getElementById('input-together-date').value =
      state.data.meta.togetherDate || findTogetherDateKey() || '';
    renderSettingsFooterStampPicker(state.data.meta.footerStamps);
    profileDialog.classList.remove('is-closing');
    profileDialog.showModal();
  });

  document.getElementById('settings-footer-stamps').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-settings-stamp]');
    if (!btn) return;
    const next = !btn.classList.contains('is-selected');
    btn.classList.toggle('is-selected', next);
    btn.setAttribute('aria-pressed', String(next));
  });

  document.getElementById('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const rawTogether = document.getElementById('input-together-date').value.trim();
    const pickedStamps = [...document.querySelectorAll('#settings-footer-stamps .settings-stamp-btn.is-selected')]
      .map((el) => el.dataset.settingsStamp)
      .filter(Boolean);

    state.data.meta = {
      title: document.getElementById('input-calendar-title').value.trim() || '我们的小日历',
      personA: document.getElementById('input-name-a').value.trim() || '我',
      personB: document.getElementById('input-name-b').value.trim() || 'TA',
      weekStart: Number(document.getElementById('input-week-start').value) === 0 ? 0 : 1,
      togetherDate: /^\d{4}-\d{2}-\d{2}$/.test(rawTogether) ? rawTogether : '',
      footerStamps: normalizeFooterStamps(pickedStamps),
      updatedAt: Date.now(),
    };
    saveAndScheduleSync();
    renderAll();
    closeDialogSmoothly(profileDialog);
    showCornerToast('设置已保存');
  });

  document.getElementById('export-json-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `our-calendar-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('import-json-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = normalizeData(JSON.parse(await file.text()));
      state.data = mergeCalendarData(state.data, imported);
      saveAndScheduleSync();
      renderAll();
      closeDialogSmoothly(profileDialog);
      showCornerToast('已导入备份记录');
    } catch {
      showCornerToast('JSON 格式有误', true);
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('reset-all-data-btn').addEventListener('click', () => {
    if (!window.confirm('确定清空全部日历记录吗？')) return;
    state.data = { ...state.data, days: {} };
    saveAndScheduleSync({ replaceAll: true });
    renderAll();
    closeDialogSmoothly(profileDialog);
    showCornerToast('已清空全部记录');
  });

  // 云同步弹窗
  const ghDialog = document.getElementById('github-dialog');
  const ghModeSelect = document.getElementById('gh-mode');

  const updateGhFields = () => {
    const mode = ghModeSelect.value;
    document.getElementById('gh-repo-fields').hidden = mode !== 'repo';
    document.getElementById('gh-gist-fields').hidden = mode !== 'gist';
    document.getElementById('gh-token-fields').hidden = mode !== 'repo' && mode !== 'gist';
    document.getElementById('gh-test-btn').hidden = mode === 'local';

    const banner = document.getElementById('cloud-sync-banner');
    if (mode === 'auto') {
      banner.textContent = state.serverSyncAvailable
        ? `当前已通过网站云端接口自动连接（${state.serverRepoLabel}），双人输入 520 即可实时共享标记与日程。`
        : '部署到网站后，输入密码 520 即可自动通过网站云端接口同步双人记录（本地预览时暂存于当前浏览器）。';
    } else {
      banner.textContent = '自定义 GitHub 仓库或私密 Gist 同步，令牌仅保存在当前浏览器本地。';
    }
  };
  ghModeSelect.addEventListener('change', updateGhFields);

  const readGhForm = () => ({
    mode: ghModeSelect.value,
    owner: document.getElementById('gh-owner').value.trim(),
    repo: document.getElementById('gh-repo').value.trim(),
    branch: document.getElementById('gh-branch').value.trim() || 'main',
    path: document.getElementById('gh-path').value.trim() || 'data/calendar.json',
    gistId: document.getElementById('gh-gist-id').value.trim(),
    gistFilename: document.getElementById('gh-gist-filename').value.trim() || 'calendar.json',
    token: document.getElementById('gh-token').value.trim(),
    autoSync: document.getElementById('gh-autosync').checked,
  });

  document.getElementById('open-github-btn').addEventListener('click', () => {
    ghModeSelect.value = state.gh.mode;
    document.getElementById('gh-owner').value = state.gh.owner;
    document.getElementById('gh-repo').value = state.gh.repo;
    document.getElementById('gh-branch').value = state.gh.branch || 'main';
    document.getElementById('gh-path').value = state.gh.path || 'data/calendar.json';
    document.getElementById('gh-gist-id').value = state.gh.gistId;
    document.getElementById('gh-gist-filename').value = state.gh.gistFilename || 'calendar.json';
    document.getElementById('gh-token').value = state.gh.token;
    document.getElementById('gh-autosync').checked = state.gh.autoSync !== false;
    document.getElementById('gh-test-feedback').textContent = '';
    updateGhFields();
    ghDialog.classList.remove('is-closing');
    ghDialog.showModal();
  });

  document.getElementById('gh-test-btn').addEventListener('click', async () => {
    const feedback = document.getElementById('gh-test-feedback');
    const draft = readGhForm();
    feedback.textContent = '正在测试同步…';
    feedback.classList.remove('is-error');
    const res = await syncNow({ pushChanges: false, silent: true, configOverride: draft });
    feedback.textContent = res.ok ? `✓ ${res.message}` : `✕ ${res.message}`;
    feedback.classList.toggle('is-error', !res.ok);
    if (draft.gistId) document.getElementById('gh-gist-id').value = draft.gistId;
  });

  document.getElementById('github-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    state.gh = readGhForm();
    saveGithubConfig();
    renderSyncStatus();
    closeDialogSmoothly(ghDialog);
    if (isAnyCloudSyncActive()) {
      await syncNow({ pushChanges: true, silent: false });
    } else {
      showCornerToast('已保存同步偏好');
    }
  });

  document.getElementById('sync-now-btn').addEventListener('click', () => {
    syncNow({ pushChanges: true, silent: false });
  });
}

/* ==========================================================================
   初始化：若当前会话已解锁过则自动验证恢复，否则停留在 520 密码门禁
   ========================================================================== */
bindEvents();

try {
  const savedSessionPass = sessionStorage.getItem(SESSION_PASSCODE_KEY);
  if (savedSessionPass) {
    verifyPasscodeAndUnlock(savedSessionPass, { silent: true });
  }
} catch {}
