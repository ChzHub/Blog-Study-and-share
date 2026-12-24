const DEFAULT_REPO = 'ChzHub/shop-orders';
const DEFAULT_PASSCODE = '520';
const ORDERS_DIR = 'orders';
const MAX_ORDERS = 40;
const TOTAL_COINS = 52;

function jsonResponse(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function getBeijingParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]),
  );
  return parts;
}

export function formatBeijingTime(date = new Date()) {
  const p = getBeijingParts(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

function makeOrderSlug(date = new Date()) {
  const p = getBeijingParts(date);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const orderNo = `NO.${p.year}${p.month}${p.day}-${p.hour}${p.minute}-${rand}`;
  const fileName = `${p.year}-${p.month}-${p.day}-${p.hour}${p.minute}${p.second}-${rand.toLowerCase()}.md`;
  return { orderNo, fileName, createdAt: `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}` };
}

function escapeYaml(str) {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function escapeMdCell(str) {
  return String(str ?? '')
    .replace(/\|/g, '｜')
    .replace(/\r?\n/g, ' ')
    .trim();
}

export function buildOrderMarkdown(order) {
  const statusLabel = order.status === 'fulfilled' ? '已兑现' : '待兑现';
  const lines = [
    '---',
    `orderNo: "${escapeYaml(order.orderNo)}"`,
    `createdAt: "${escapeYaml(order.createdAt)}"`,
    `orderedBy: "${escapeYaml(order.orderedBy || '点单人')}"`,
    `totalCount: ${Number(order.totalCount) || 0}`,
    `totalCoins: ${Number(order.totalCoins) || 0}`,
    `remainingCoins: ${Number(order.remainingCoins) || 0}`,
    `status: "${order.status === 'fulfilled' ? 'fulfilled' : 'pending'}"`,
    `fulfilledAt: "${escapeYaml(order.fulfilledAt || '')}"`,
    `note: "${escapeYaml(order.note || '')}"`,
    '---',
    '',
    '# 恋爱点单小店 · 订单小票',
    '',
    `> 单号：\`${order.orderNo}\` · 时间：${order.createdAt} · 点单人：${escapeMdCell(order.orderedBy || '点单人')} · 状态：**${statusLabel}**`,
    '',
    '## 点单明细',
    '',
    '| 商品名称 | 数量 | 单价 | 小计 |',
    '| --- | ---: | ---: | ---: |',
  ];

  for (const item of order.items || []) {
    const qty = Number(item.qty) || 1;
    const price = Number(item.price) || 0;
    const subtotal = qty * price;
    lines.push(
      `| ${escapeMdCell(item.name)} | ×${qty} | ${price} 金币 | ${subtotal} 金币 |`,
    );
  }

  lines.push(
    '',
    '## 结算汇总',
    '',
    `- **商品总数**：${Number(order.totalCount) || 0} 件`,
    `- **本次消费**：${Number(order.totalCoins) || 0} 金币`,
    `- **剩余金币**：${Number(order.remainingCoins) || 0} / ${TOTAL_COINS} 金币`,
  );

  if (order.note) {
    lines.push(`- **订单备注**：${escapeMdCell(order.note)}`);
  }
  if (order.fulfilledAt) {
    lines.push(`- **兑现时间**：${order.fulfilledAt}`);
  }

  lines.push('', '---', '', '*下单成功，请收单人尽快接单兑现 ♥*', '');
  return lines.join('\n');
}

export function parseOrderMarkdown(markdown, meta = {}) {
  const text = String(markdown || '').replace(/\r\n/g, '\n');
  const frontmatter = {};
  const fmMatch = text.match(/^---\n([\s\S]*?)\n---/);

  if (fmMatch) {
    for (const rawLine of fmMatch[1].split('\n')) {
      const m = rawLine.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
      if (!m) continue;
      const key = m[1];
      let val = m[2].trim();
      if (val.startsWith('"') && val.endsWith('"')) {
        val = val.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
      }
      frontmatter[key] = val;
    }
  }

  const items = [];
  const tableRowRegex = /^\|\s*(.+?)\s*\|\s*×(\d+)\s*\|\s*(\d+)\s*金币\s*\|\s*(\d+)\s*金币\s*\|$/gm;
  let row;
  while ((row = tableRowRegex.exec(text)) !== null) {
    items.push({
      name: row[1].trim(),
      qty: Number(row[2]),
      price: Number(row[3]),
    });
  }

  return {
    orderNo: frontmatter.orderNo || meta.name || 'UNKNOWN',
    createdAt: frontmatter.createdAt || '',
    orderedBy: frontmatter.orderedBy || '点单人',
    totalCount: Number(frontmatter.totalCount ?? items.reduce((s, i) => s + i.qty, 0)),
    totalCoins: Number(frontmatter.totalCoins ?? items.reduce((s, i) => s + i.price * i.qty, 0)),
    remainingCoins: Number(frontmatter.remainingCoins ?? 0),
    status: frontmatter.status === 'fulfilled' ? 'fulfilled' : 'pending',
    fulfilledAt: frontmatter.fulfilledAt || '',
    note: frontmatter.note || '',
    items,
    path: meta.path || '',
    sha: meta.sha || '',
    markdown: text,
  };
}

function encodeBase64(str) {
  return Buffer.from(str, 'utf8').toString('base64');
}

function decodeBase64(b64) {
  return Buffer.from(String(b64 || '').replace(/\n/g, ''), 'base64').toString('utf8');
}

async function githubFetch(repo, endpoint, token, options = {}) {
  const url = `https://api.github.com/repos/${repo}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'couple-shop-orders',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  return res;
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

async function fetchOrdersFromGitHub(repo, token) {
  const listRes = await githubFetch(repo, `/contents/${ORDERS_DIR}`, token);
  if (listRes.status === 404) {
    return [];
  }
  if (!listRes.ok) {
    const detail = await listRes.text().catch(() => '');
    throw new Error(`GitHub 读取目录失败 (${listRes.status}): ${detail.slice(0, 160)}`);
  }

  const files = await listRes.json();
  if (!Array.isArray(files)) return [];

  const mdFiles = files
    .filter((f) => f && f.type === 'file' && typeof f.name === 'string' && f.name.endsWith('.md'))
    .sort((a, b) => b.name.localeCompare(a.name))
    .slice(0, MAX_ORDERS);

  const orders = [];
  const batchSize = 8;
  for (let i = 0; i < mdFiles.length; i += batchSize) {
    const chunk = mdFiles.slice(i, i + batchSize);
    const loaded = await Promise.all(
      chunk.map(async (file) => {
        const res = await githubFetch(
          repo,
          `/contents/${encodeURIComponent(file.path).replace(/%2F/g, '/')}`,
          token,
        );
        if (!res.ok) return null;
        const payload = await res.json();
        const markdown = decodeBase64(payload.content);
        return parseOrderMarkdown(markdown, {
          name: file.name,
          path: payload.path || file.path,
          sha: payload.sha || file.sha,
        });
      }),
    );
    orders.push(...loaded.filter(Boolean));
  }

  return orders;
}

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const expectedPasscode = (process.env.SHOP_PASSCODE || DEFAULT_PASSCODE).trim();
  const providedPasscode = String(req.headers['x-shop-passcode'] || '').trim();
  if (!providedPasscode || providedPasscode !== expectedPasscode) {
    return jsonResponse(res, 401, { error: '访问密码不正确，请重新输入' });
  }

  const token = (process.env.GITHUB_ORDERS_TOKEN || '').trim();
  const repo = (process.env.GITHUB_ORDERS_REPO || DEFAULT_REPO).trim();

  if (!token) {
    return jsonResponse(res, 503, {
      error: '服务端尚未配置 GITHUB_ORDERS_TOKEN 环境变量',
    });
  }

  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    return jsonResponse(res, 500, {
      error: 'GITHUB_ORDERS_REPO 格式无效，应为 owner/repo',
    });
  }

  try {
    if (method === 'GET') {
      const orders = await fetchOrdersFromGitHub(repo, token);
      return jsonResponse(res, 200, { orders, repo });
    }

    if (method === 'POST') {
      const body = await readBody(req);
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const items = rawItems
        .map((it) => ({
          name: String(it?.name || '').trim().slice(0, 60),
          qty: Math.max(1, Math.min(99, Math.floor(Number(it?.qty) || 0))),
          price: Math.max(0, Math.min(TOTAL_COINS, Math.floor(Number(it?.price) || 0))),
        }))
        .filter((it) => it.name.length > 0 && it.qty > 0);

      if (items.length === 0) {
        return jsonResponse(res, 400, { error: '订单商品不能为空' });
      }

      const totalCount = items.reduce((sum, it) => sum + it.qty, 0);
      const totalCoins = items.reduce((sum, it) => sum + it.price * it.qty, 0);
      const remainingCoins = Math.max(
        0,
        Math.min(TOTAL_COINS, Math.floor(Number(body.remainingCoins ?? (TOTAL_COINS - totalCoins)))),
      );
      const orderedBy = String(body.orderedBy || '').trim().slice(0, 20) || '点单人';
      const note = String(body.note || '').trim().slice(0, 80);

      const { orderNo, fileName, createdAt } = makeOrderSlug();
      const filePath = `${ORDERS_DIR}/${fileName}`;
      const orderData = {
        orderNo,
        createdAt,
        orderedBy,
        totalCount,
        totalCoins,
        remainingCoins,
        status: 'pending',
        fulfilledAt: '',
        note,
        items,
      };
      const markdown = buildOrderMarkdown(orderData);

      const putRes = await githubFetch(repo, `/contents/${filePath}`, token, {
        method: 'PUT',
        body: JSON.stringify({
          message: `order: ${orderNo} (${totalCoins} coins)`,
          content: encodeBase64(markdown),
        }),
      });

      if (!putRes.ok) {
        const detail = await putRes.text().catch(() => '');
        return jsonResponse(res, 502, {
          error: `写入 GitHub 订单失败 (${putRes.status})`,
          detail: detail.slice(0, 200),
        });
      }

      const putJson = await putRes.json();
      const savedOrder = {
        ...orderData,
        path: putJson.content?.path || filePath,
        sha: putJson.content?.sha || '',
        markdown,
      };

      return jsonResponse(res, 201, { order: savedOrder });
    }

    if (method === 'PATCH') {
      const body = await readBody(req);
      const filePath = String(body.path || '').trim();
      const nextStatus = body.status === 'fulfilled' ? 'fulfilled' : 'pending';

      if (!/^orders\/[A-Za-z0-9._-]+\.md$/.test(filePath) || filePath.includes('..')) {
        return jsonResponse(res, 400, { error: '订单文件路径无效' });
      }

      const getRes = await githubFetch(repo, `/contents/${filePath}`, token);
      if (!getRes.ok) {
        return jsonResponse(res, getRes.status === 404 ? 404 : 502, {
          error: '未找到对应订单文件',
        });
      }

      const currentFile = await getRes.json();
      const parsed = parseOrderMarkdown(decodeBase64(currentFile.content), {
        path: currentFile.path || filePath,
        sha: currentFile.sha,
      });

      const updatedData = {
        ...parsed,
        status: nextStatus,
        fulfilledAt: nextStatus === 'fulfilled' ? formatBeijingTime() : '',
      };
      const nextMarkdown = buildOrderMarkdown(updatedData);

      const putRes = await githubFetch(repo, `/contents/${filePath}`, token, {
        method: 'PUT',
        body: JSON.stringify({
          message: `status: ${parsed.orderNo} -> ${nextStatus}`,
          content: encodeBase64(nextMarkdown),
          sha: currentFile.sha,
        }),
      });

      if (!putRes.ok) {
        const detail = await putRes.text().catch(() => '');
        return jsonResponse(res, 502, {
          error: `更新 GitHub 订单状态失败 (${putRes.status})`,
          detail: detail.slice(0, 200),
        });
      }

      const putJson = await putRes.json();
      return jsonResponse(res, 200, {
        order: {
          ...updatedData,
          path: putJson.content?.path || filePath,
          sha: putJson.content?.sha || '',
          markdown: nextMarkdown,
        },
      });
    }

    return jsonResponse(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return jsonResponse(res, 500, {
      error: err instanceof Error ? err.message : '服务器内部错误',
    });
  }
}
