import { createHash, timingSafeEqual } from 'node:crypto';

const DEFAULT_ORDERS_REPO = 'ChzHub/shop-orders';
const DEFAULT_BLOG_REPO = 'ChzHub/Blog-Study-and-share';
const DEFAULT_PASSCODE = '520';

function jsonResponse(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function safeEqualText(a, b) {
  const hashA = createHash('sha256').update(String(a)).digest();
  const hashB = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(hashA, hashB);
}

function resolveStorageTarget() {
  const customToken = (process.env.CALENDAR_GITHUB_TOKEN || '').trim();
  const ordersToken = (process.env.GITHUB_ORDERS_TOKEN || '').trim();
  const blogToken = (process.env.GITHUB_TOKEN || '').trim();

  if (customToken) {
    return {
      token: customToken,
      repo: (process.env.CALENDAR_GITHUB_REPO || process.env.GITHUB_ORDERS_REPO || DEFAULT_ORDERS_REPO).trim(),
      branch: (process.env.CALENDAR_GITHUB_BRANCH || 'main').trim(),
      filePath: (process.env.CALENDAR_GITHUB_PATH || 'calendar/calendar.json').trim(),
    };
  }

  if (ordersToken) {
    return {
      token: ordersToken,
      repo: (process.env.CALENDAR_GITHUB_REPO || process.env.GITHUB_ORDERS_REPO || DEFAULT_ORDERS_REPO).trim(),
      branch: 'main',
      filePath: 'calendar/calendar.json',
    };
  }

  if (blogToken) {
    const owner = (process.env.GITHUB_OWNER || 'ChzHub').trim();
    const repoName = (process.env.GITHUB_REPO || 'Blog-Study-and-share').trim();
    return {
      token: blogToken,
      repo: `${owner}/${repoName}` || DEFAULT_BLOG_REPO,
      branch: (process.env.GITHUB_BRANCH || 'main').trim(),
      filePath: 'public/calendar/data/calendar.json',
    };
  }

  return { token: '', repo: '', branch: 'main', filePath: 'calendar/calendar.json' };
}

function createEmptyCalendar() {
  return {
    version: 2,
    meta: {
      title: '我们的小日历',
      personA: '我',
      personB: 'TA',
      weekStart: 1,
      updatedAt: 0,
    },
    days: {},
  };
}

function mergeCalendarObjects(baseRaw, incomingRaw) {
  const base = baseRaw && typeof baseRaw === 'object' ? baseRaw : createEmptyCalendar();
  const inc = incomingRaw && typeof incomingRaw === 'object' ? incomingRaw : createEmptyCalendar();

  const bMeta = base.meta && typeof base.meta === 'object' ? base.meta : {};
  const iMeta = inc.meta && typeof inc.meta === 'object' ? inc.meta : {};
  const meta = (Number(iMeta.updatedAt) || 0) >= (Number(bMeta.updatedAt) || 0)
    ? { ...createEmptyCalendar().meta, ...bMeta, ...iMeta }
    : { ...createEmptyCalendar().meta, ...iMeta, ...bMeta };

  const bDays = base.days && typeof base.days === 'object' ? base.days : {};
  const iDays = inc.days && typeof inc.days === 'object' ? inc.days : {};
  const allDates = new Set([...Object.keys(bDays), ...Object.keys(iDays)]);
  const days = {};

  for (const key of allDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    const ld = bDays[key] || {};
    const rd = iDays[key] || {};

    const lTintAt = Number(ld.cellColorUpdatedAt) || 0;
    const rTintAt = Number(rd.cellColorUpdatedAt) || 0;
    const cellColor = rTintAt >= lTintAt ? (rd.cellColor || '') : (ld.cellColor || '');
    const cellColorUpdatedAt = Math.max(lTintAt, rTintAt);

    const lStamps = ld.stamps && typeof ld.stamps === 'object' ? ld.stamps : {};
    const rStamps = rd.stamps && typeof rd.stamps === 'object' ? rd.stamps : {};
    const stamps = {};
    for (const sid of new Set([...Object.keys(lStamps), ...Object.keys(rStamps)])) {
      const ls = lStamps[sid];
      const rs = rStamps[sid];
      if (ls && rs) {
        stamps[sid] = (Number(rs.updatedAt) || 0) >= (Number(ls.updatedAt) || 0) ? rs : ls;
      } else {
        stamps[sid] = ls || rs;
      }
    }

    const noteMap = new Map();
    for (const n of Array.isArray(ld.notes) ? ld.notes : []) {
      if (n && typeof n.id === 'string') noteMap.set(n.id, n);
    }
    for (const rn of Array.isArray(rd.notes) ? rd.notes : []) {
      if (!rn || typeof rn.id !== 'string') continue;
      const ln = noteMap.get(rn.id);
      if (!ln || (Number(rn.updatedAt) || 0) >= (Number(ln.updatedAt) || 0)) {
        noteMap.set(rn.id, rn);
      }
    }

    const notes = [...noteMap.values()].sort((a, b) => (Number(a.updatedAt) || 0) - (Number(b.updatedAt) || 0));
    if (cellColor || Object.keys(stamps).length > 0 || notes.length > 0) {
      days[key] = { cellColor, cellColorUpdatedAt, stamps, notes };
    }
  }

  return { version: 2, meta, days };
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function githubRequest(target, method = 'GET', bodyObj = null) {
  const encodedPath = target.filePath.split('/').map(encodeURIComponent).join('/');
  const query = method === 'GET' ? `?ref=${encodeURIComponent(target.branch)}` : '';
  const url = `https://api.github.com/repos/${target.repo}/contents/${encodedPath}${query}`;

  return fetch(url, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${target.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'our-mini-calendar',
      ...(bodyObj ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(bodyObj ? { body: JSON.stringify(bodyObj) } : {}),
  });
}

async function fetchRemoteCalendar(target) {
  const res = await githubRequest(target, 'GET');
  if (res.status === 404) {
    return { data: createEmptyCalendar(), sha: '' };
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`读取云端日历失败 (${res.status}): ${txt.slice(0, 140)}`);
  }
  const payload = await res.json();
  const content = Buffer.from(String(payload.content || '').replace(/\s/g, ''), 'base64').toString('utf8');
  const parsed = JSON.parse(content);
  return { data: parsed, sha: payload.sha || '' };
}

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const expectedPasscode = (process.env.CALENDAR_PASSCODE || process.env.SHOP_PASSCODE || DEFAULT_PASSCODE).trim();
  const providedPasscode = String(req.headers['x-calendar-passcode'] || '').trim();
  if (!providedPasscode || !safeEqualText(providedPasscode, expectedPasscode)) {
    return jsonResponse(res, 401, { error: '密码不对哦，再试一次' });
  }

  const target = resolveStorageTarget();
  if (!target.token || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(target.repo)) {
    return jsonResponse(res, 200, {
      authenticated: true,
      syncReady: false,
      message: '服务端暂未配置 GitHub 同步令牌，已使用本地模式解锁',
    });
  }

  try {
    if (method === 'GET') {
      const { data, sha } = await fetchRemoteCalendar(target);
      return jsonResponse(res, 200, {
        authenticated: true,
        syncReady: true,
        repo: target.repo,
        sha,
        data,
      });
    }

    if (method === 'PUT') {
      const body = await readBody(req);
      const incoming = body && typeof body.data === 'object' ? body.data : createEmptyCalendar();
      const replaceAll = Boolean(body?.replaceAll);

      for (let attempt = 0; attempt < 2; attempt++) {
        const remote = await fetchRemoteCalendar(target);
        const merged = replaceAll ? incoming : mergeCalendarObjects(remote.data, incoming);
        const jsonText = JSON.stringify(merged, null, 2) + '\n';
        if (Buffer.byteLength(jsonText, 'utf8') > 1024 * 1024) {
          return jsonResponse(res, 400, { error: '日历数据超出大小限制' });
        }

        const putBody = {
          message: 'chore(calendar): sync shared calendar',
          content: Buffer.from(jsonText, 'utf8').toString('base64'),
          branch: target.branch,
          ...(remote.sha ? { sha: remote.sha } : {}),
        };

        const putRes = await githubRequest(target, 'PUT', putBody);
        if (putRes.status === 409 && attempt === 0) {
          continue;
        }
        if (!putRes.ok) {
          const detail = await putRes.text().catch(() => '');
          return jsonResponse(res, 502, {
            error: `保存云端日历失败 (${putRes.status})`,
            detail: detail.slice(0, 160),
          });
        }

        const saved = await putRes.json();
        return jsonResponse(res, 200, {
          ok: true,
          syncReady: true,
          sha: saved?.content?.sha || '',
          data: merged,
        });
      }
    }

    return jsonResponse(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return jsonResponse(res, 500, {
      error: err instanceof Error ? err.message : '服务器内部错误',
    });
  }
}
