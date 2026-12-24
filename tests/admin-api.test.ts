import test from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST, PUT, DELETE } from '../api/admin';

function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void>) {
  return async () => {
    const prev: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(vars)) {
      prev[k] = process.env[k];
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    try {
      await fn();
    } finally {
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  };
}

test(
  'session reports unconfigured when env vars are missing',
  withEnv({ ADMIN_PASSWORD: undefined, GITHUB_TOKEN: undefined }, async () => {
    const res = await GET(new Request('https://example.com/api/admin/?action=session'));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.configured, false);
    assert.equal(data.authenticated, false);
  }),
);

test(
  'login issues HttpOnly signed cookie, rejects wrong password, and guards paths',
  withEnv({ ADMIN_PASSWORD: 'secret-pass', GITHUB_TOKEN: 'ghp_server_only_token' }, async () => {
    const badLogin = await POST(
      new Request('https://example.com/api/admin/?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'wrong' }),
      }),
    );
    assert.equal(badLogin.status, 401);

    const okLogin = await POST(
      new Request('https://example.com/api/admin/?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'secret-pass' }),
      }),
    );
    assert.equal(okLogin.status, 200);
    const setCookie = okLogin.headers.get('set-cookie') || '';
    assert.match(setCookie, /study_admin_session=[^;]+/);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /Secure/);
    const cookieHeader = setCookie.split(';')[0];

    const sessionRes = await GET(
      new Request('https://example.com/api/admin/?action=session', {
        headers: { cookie: cookieHeader },
      }),
    );
    const sessionData = await sessionRes.json();
    assert.equal(sessionData.configured, true);
    assert.equal(sessionData.authenticated, true);

    // Reject unauthenticated access
    const unauth = await GET(
      new Request('https://example.com/api/admin/?action=file&path=src/config/study.json'),
    );
    assert.equal(unauth.status, 401);

    // Reject disallowed repo paths
    const badPath = await GET(
      new Request('https://example.com/api/admin/?action=file&path=package.json', {
        headers: { cookie: cookieHeader },
      }),
    );
    assert.equal(badPath.status, 400);

    // Reject deleting non-post config file
    const badDelete = await DELETE(
      new Request('https://example.com/api/admin/?action=file', {
        method: 'DELETE',
        headers: { cookie: cookieHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'src/config/study.json', sha: 'abc' }),
      }),
    );
    assert.equal(badDelete.status, 400);

    // Mock GitHub fetch for allowed PUT / DELETE
    const realFetch = globalThis.fetch;
    const calls: Array<{ url: string; method: string; auth: string | null }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(input),
        method: init?.method || 'GET',
        auth: headers.get('Authorization'),
      });
      return new Response(JSON.stringify({ content: { sha: 'saved-sha' } }), { status: 200 });
    }) as typeof fetch;

    try {
      const putRes = await PUT(
        new Request('https://example.com/api/admin/?action=file', {
          method: 'PUT',
          headers: { cookie: cookieHeader, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: 'src/config/study.json',
            content: '{"desk":{"brand":"YUWEN"}}',
            sha: 'old-sha',
            message: 'Update study config',
          }),
        }),
      );
      assert.equal(putRes.status, 200);
      assert.deepEqual(await putRes.json(), { sha: 'saved-sha' });
      assert.equal(calls[0].auth, 'Bearer ghp_server_only_token');
      assert.match(calls[0].url, /\/contents\/src\/config\/study\.json$/);

      const delRes = await DELETE(
        new Request('https://example.com/api/admin/?action=file', {
          method: 'DELETE',
          headers: { cookie: cookieHeader, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: 'src/content/posts/temp-note.md',
            sha: 'post-sha',
            message: 'Delete temp note',
          }),
        }),
      );
      assert.equal(delRes.status, 200);
      assert.equal(calls[1].method, 'DELETE');
    } finally {
      globalThis.fetch = realFetch;
    }

    const logoutRes = await POST(
      new Request('https://example.com/api/admin/?action=logout', { method: 'POST' }),
    );
    assert.match(logoutRes.headers.get('set-cookie') || '', /Max-Age=0/);
  }),
);
