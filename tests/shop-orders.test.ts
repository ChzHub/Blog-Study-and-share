import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { buildOrderMarkdown, parseOrderMarkdown } from '../api/shop-orders.js';

function createMockRes() {
  const headers: Record<string, string> = {};
  let body = '';
  return {
    statusCode: 200,
    setHeader(k: string, v: string) { headers[k.toLowerCase()] = v; },
    end(chunk?: string) { if (chunk) body += chunk; },
    get json() { return body ? JSON.parse(body) : null; },
    headers,
  };
}

test('buildOrderMarkdown and parseOrderMarkdown round-trip cleanly', () => {
  const order = {
    orderNo: 'NO.20261224-1730-AB12',
    createdAt: '2026-12-24 17:30',
    orderedBy: '宝宝',
    totalCount: 3,
    totalCoins: 11,
    remainingCoins: 41,
    status: 'pending',
    fulfilledAt: '',
    note: '今晚生效哦～',
    items: [
      { name: '好想你呀', qty: 2, price: 3 },
      { name: '想要陪陪', qty: 1, price: 5 },
    ],
  };

  const md = buildOrderMarkdown(order);
  assert.match(md, /# 恋爱点单小店 · 订单小票/);
  assert.match(md, /\| 好想你呀 \| ×2 \| 3 金币 \| 6 金币 \|/);

  const parsed = parseOrderMarkdown(md, { path: 'orders/test.md', sha: 'abc123' });
  assert.equal(parsed.orderNo, order.orderNo);
  assert.equal(parsed.orderedBy, '宝宝');
  assert.equal(parsed.totalCount, 3);
  assert.equal(parsed.totalCoins, 11);
  assert.equal(parsed.remainingCoins, 41);
  assert.equal(parsed.status, 'pending');
  assert.equal(parsed.note, '今晚生效哦～');
  assert.deepEqual(parsed.items, order.items);
  assert.equal(parsed.path, 'orders/test.md');
  assert.equal(parsed.sha, 'abc123');
});

test('API rejects wrong passcode with 401', async () => {
  process.env.SHOP_PASSCODE = '520';
  process.env.GITHUB_ORDERS_TOKEN = 'test-token';
  const res = createMockRes();
  await handler({ method: 'GET', headers: { 'x-shop-passcode': '999' } }, res);
  assert.equal(res.statusCode, 401);
  assert.match(res.json.error, /密码/);
});

test('API handles GET, POST, and PATCH against GitHub Contents API', async () => {
  process.env.SHOP_PASSCODE = '520';
  process.env.GITHUB_ORDERS_TOKEN = 'test-token';
  process.env.GITHUB_ORDERS_REPO = 'ChzHub/shop-orders';

  const repoFiles = new Map<string, { content: string; sha: string }>();
  const origFetch = globalThis.fetch;

  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method || 'GET').toUpperCase();
    assert.equal((init?.headers as Record<string, string>)?.Authorization, 'Bearer test-token');

    if (url.endsWith('/contents/orders') && method === 'GET') {
      if (repoFiles.size === 0) return new Response('Not Found', { status: 404 });
      const list = [...repoFiles.entries()].map(([path, file]) => ({
        type: 'file',
        name: path.split('/').pop(),
        path,
        sha: file.sha,
      }));
      return new Response(JSON.stringify(list), { status: 200 });
    }

    const match = url.match(/\/contents\/(orders\/[^?]+)$/);
    if (match) {
      const path = decodeURIComponent(match[1]);
      if (method === 'GET') {
        const file = repoFiles.get(path);
        if (!file) return new Response('Not Found', { status: 404 });
        return new Response(JSON.stringify({ path, sha: file.sha, content: file.content }), { status: 200 });
      }
      if (method === 'PUT') {
        const body = JSON.parse(String(init?.body || '{}'));
        const nextSha = `sha-${repoFiles.size + 1}-${Date.now()}`;
        repoFiles.set(path, { content: body.content, sha: nextSha });
        return new Response(JSON.stringify({ content: { path, sha: nextSha } }), { status: 201 });
      }
    }

    return new Response('Not Found', { status: 404 });
  }) as typeof fetch;

  try {
    // 1. Empty repo returns []
    const getEmptyRes = createMockRes();
    await handler({ method: 'GET', headers: { 'x-shop-passcode': '520' } }, getEmptyRes);
    assert.equal(getEmptyRes.statusCode, 200);
    assert.deepEqual(getEmptyRes.json.orders, []);

    // 2. POST creates Markdown file in GitHub
    const postRes = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { 'x-shop-passcode': '520' },
        body: {
          orderedBy: '小宝',
          note: '马上生效',
          remainingCoins: 46,
          items: [{ name: '想喝奶茶/饮料', qty: 1, price: 6 }],
        },
      },
      postRes,
    );
    assert.equal(postRes.statusCode, 201);
    const created = postRes.json.order;
    assert.match(created.path, /^orders\/.*\.md$/);
    assert.equal(created.status, 'pending');
    assert.equal(created.totalCoins, 6);
    assert.match(created.markdown, /想喝奶茶\/饮料/);

    // 3. GET returns the saved Markdown order
    const getRes = createMockRes();
    await handler({ method: 'GET', headers: { 'x-shop-passcode': '520' } }, getRes);
    assert.equal(getRes.statusCode, 200);
    assert.equal(getRes.json.orders.length, 1);
    assert.equal(getRes.json.orders[0].orderNo, created.orderNo);

    // 4. PATCH marks it fulfilled and updates the Markdown file
    const patchRes = createMockRes();
    await handler(
      {
        method: 'PATCH',
        headers: { 'x-shop-passcode': '520' },
        body: { path: created.path, sha: created.sha, status: 'fulfilled' },
      },
      patchRes,
    );
    assert.equal(patchRes.statusCode, 200);
    assert.equal(patchRes.json.order.status, 'fulfilled');
    assert.match(patchRes.json.order.markdown, /status: "fulfilled"/);
    assert.match(patchRes.json.order.markdown, /状态：\*\*已兑现\*\*/);
  } finally {
    globalThis.fetch = origFetch;
  }
});
