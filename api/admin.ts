import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE_NAME = 'study_admin_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const MAX_TEXT_BYTES = 1024 * 1024; // 1 MB
const MAX_BINARY_BYTES = 3 * 1024 * 1024; // 3 MB

const POST_FILE_PATTERN = /^src\/content\/posts\/[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const ALLOWED_FIXED_PATHS = new Set([
  'src/config/content.json',
  'src/config/study.json',
  'public/author.jpg',
]);
const BINARY_PATHS = new Set(['public/author.jpg']);

interface EnvConfig {
  password: string;
  githubToken: string;
  sessionSecret: Buffer;
  owner: string;
  repo: string;
  branch: string;
  configured: boolean;
}

function getEnv(): EnvConfig {
  const password = process.env.ADMIN_PASSWORD ?? '';
  const githubToken = process.env.GITHUB_TOKEN ?? '';
  const explicitSecret = process.env.ADMIN_SESSION_SECRET ?? '';
  const owner = (process.env.GITHUB_OWNER || 'ChzHub').trim();
  const repo = (process.env.GITHUB_REPO || 'Blog-Study-and-share').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim();
  const configured = Boolean(password && githubToken);
  const secretSource = explicitSecret || `study-admin-session:${password}:${githubToken}`;
  const sessionSecret = createHash('sha256').update(secretSource).digest();
  return { password, githubToken, sessionSecret, owner, repo, branch, configured };
}

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function safeEqualText(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

function parseCookies(header: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = val;
  }
  return result;
}

function signSession(exp: number, secret: Buffer): string {
  const payload = Buffer.from(JSON.stringify({ exp }), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token: string | undefined, secret: Buffer): { valid: boolean; exp?: number } {
  if (!token) return { valid: false };
  const dot = token.indexOf('.');
  if (dot <= 0) return { valid: false };
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = createHmac('sha256', secret).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false };
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof parsed?.exp !== 'number' || parsed.exp <= Date.now()) {
      return { valid: false };
    }
    return { valid: true, exp: parsed.exp };
  } catch {
    return { valid: false };
  }
}

function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

function buildSessionCookie(value: string, maxAge: number, secure: boolean): string {
  const parts = [
    `${COOKIE_NAME}=${value}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function isValidRepoPath(repoPath: string, mode: 'read' | 'write' | 'delete'): boolean {
  if (!repoPath || repoPath.includes('..') || repoPath.includes('\\') || repoPath.includes('\0')) {
    return false;
  }
  if (POST_FILE_PATTERN.test(repoPath)) return true;
  if (mode === 'delete') return false;
  return ALLOWED_FIXED_PATHS.has(repoPath);
}

function encodeGithubPath(repoPath: string): string {
  return repoPath.split('/').map(encodeURIComponent).join('/');
}

async function githubFetch(env: EnvConfig, apiPath: string, init: RequestInit = {}): Promise<Response> {
  const url = `https://api.github.com/repos/${encodeURIComponent(env.owner)}/${encodeURIComponent(env.repo)}${apiPath}`;
  return fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${env.githubToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'yuwen-study-admin',
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: 'no-store',
  });
}

function mapGithubError(status: number): { status: number; error: string } {
  if (status === 404) return { status: 404, error: '未在仓库中找到对应文件。' };
  if (status === 409 || status === 422) {
    return {
      status,
      error: '保存冲突或内容不符合 GitHub 要求。请重新加载后再试，避免覆盖其他修改。',
    };
  }
  if (status === 401) {
    return { status: 502, error: '服务端 GITHUB_TOKEN 无效或已过期，请在 Vercel 环境变量中更新。' };
  }
  if (status === 403) {
    return {
      status: 403,
      error: 'GitHub 拒绝访问，请检查 Vercel 中的 GITHUB_TOKEN 仓库权限及分支保护规则。',
    };
  }
  return { status: 502, error: `GitHub 接口返回异常（${status}），请稍后重试。` };
}

function requireAuth(request: Request, env: EnvConfig): Response | null {
  if (!env.configured) {
    return jsonResponse(
      { error: '服务端尚未配置 ADMIN_PASSWORD 或 GITHUB_TOKEN，请先在 Vercel 环境变量中设置。' },
      503,
    );
  }
  const cookies = parseCookies(request.headers.get('cookie'));
  const session = verifySession(cookies[COOKIE_NAME], env.sessionSecret);
  if (!session.valid) {
    return jsonResponse({ error: '登录已过期或未登录，请重新输入书房密码。' }, 401);
  }
  return null;
}

export async function GET(request: Request): Promise<Response> {
  const env = getEnv();
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || 'session';

  if (action === 'session') {
    const cookies = parseCookies(request.headers.get('cookie'));
    const session = env.configured
      ? verifySession(cookies[COOKIE_NAME], env.sessionSecret)
      : { valid: false };
    return jsonResponse({
      configured: env.configured,
      authenticated: session.valid,
      expiresAt: session.exp ?? null,
      repo: { owner: env.owner, repo: env.repo, branch: env.branch },
    });
  }

  const denied = requireAuth(request, env);
  if (denied) return denied;

  if (action === 'list-posts') {
    const res = await githubFetch(
      env,
      `/contents/${encodeGithubPath('src/content/posts')}?ref=${encodeURIComponent(env.branch)}`,
    );
    if (!res.ok) {
      const mapped = mapGithubError(res.status);
      return jsonResponse({ error: mapped.error }, mapped.status);
    }
    const items = (await res.json()) as Array<{ type?: string; name?: string; sha?: string }>;
    const posts = Array.isArray(items)
      ? items
          .filter(
            (item) =>
              item.type === 'file' &&
              typeof item.name === 'string' &&
              /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(item.name),
          )
          .map((item) => ({ slug: item.name!.replace(/\.md$/, ''), sha: item.sha ?? '' }))
          .sort((a, b) => a.slug.localeCompare(b.slug))
      : [];
    return jsonResponse({ posts });
  }

  if (action === 'file') {
    const repoPath = url.searchParams.get('path') || '';
    if (!isValidRepoPath(repoPath, 'read')) {
      return jsonResponse({ error: '不允许访问该仓库路径。' }, 400);
    }
    const res = await githubFetch(
      env,
      `/contents/${encodeGithubPath(repoPath)}?ref=${encodeURIComponent(env.branch)}`,
    );
    if (!res.ok) {
      const mapped = mapGithubError(res.status);
      return jsonResponse({ error: mapped.error }, mapped.status);
    }
    const data = (await res.json()) as {
      content?: string;
      encoding?: string;
      sha?: string;
      size?: number;
    };
    if (BINARY_PATHS.has(repoPath)) {
      return jsonResponse({ sha: data.sha ?? '', size: data.size ?? 0, binary: true });
    }
    if (!data.content || data.encoding !== 'base64') {
      return jsonResponse({ error: '文件过大或格式不受支持。' }, 422);
    }
    const text = Buffer.from(data.content.replace(/\s/g, ''), 'base64').toString('utf8');
    return jsonResponse({ text, sha: data.sha ?? '' });
  }

  return jsonResponse({ error: '未知操作。' }, 400);
}

export async function POST(request: Request): Promise<Response> {
  const env = getEnv();
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || '';
  const secure = isHttpsRequest(request);

  if (action === 'logout') {
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildSessionCookie('', 0, secure) },
    );
  }

  if (action === 'login') {
    if (!env.configured) {
      return jsonResponse(
        { error: '服务端尚未配置 ADMIN_PASSWORD 或 GITHUB_TOKEN，请先在 Vercel 环境变量中设置。' },
        503,
      );
    }
    let body: { password?: unknown };
    try {
      body = (await request.json()) as { password?: unknown };
    } catch {
      return jsonResponse({ error: '请求体格式不正确。' }, 400);
    }
    const candidate = typeof body.password === 'string' ? body.password : '';
    if (!candidate || !safeEqualText(candidate, env.password)) {
      return jsonResponse({ error: '密码不正确，请重新输入。' }, 401);
    }
    const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
    const cookieVal = signSession(exp, env.sessionSecret);
    return jsonResponse(
      {
        authenticated: true,
        expiresAt: exp,
        repo: { owner: env.owner, repo: env.repo, branch: env.branch },
      },
      200,
      { 'Set-Cookie': buildSessionCookie(cookieVal, SESSION_MAX_AGE_SECONDS, secure) },
    );
  }

  return jsonResponse({ error: '未知操作。' }, 400);
}

export async function PUT(request: Request): Promise<Response> {
  const env = getEnv();
  const denied = requireAuth(request, env);
  if (denied) return denied;

  const url = new URL(request.url);
  const action = url.searchParams.get('action') || 'file';
  if (action !== 'file') {
    return jsonResponse({ error: '未知操作。' }, 400);
  }

  let body: {
    path?: unknown;
    content?: unknown;
    encoding?: unknown;
    sha?: unknown;
    message?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: '请求体格式不正确。' }, 400);
  }

  const repoPath = typeof body.path === 'string' ? body.path : '';
  if (!isValidRepoPath(repoPath, 'write')) {
    return jsonResponse({ error: '不允许写入该仓库路径。' }, 400);
  }
  const content = typeof body.content === 'string' ? body.content : '';
  const encoding = body.encoding === 'base64' ? 'base64' : 'utf8';
  const sha = typeof body.sha === 'string' && body.sha.trim() ? body.sha.trim() : undefined;
  const message =
    typeof body.message === 'string' && body.message.trim()
      ? body.message.trim().slice(0, 200)
      : `Update ${repoPath}`;

  if (BINARY_PATHS.has(repoPath)) {
    if (encoding !== 'base64') {
      return jsonResponse({ error: '图片上传必须使用 base64 编码。' }, 400);
    }
    const cleanBase64 = content.replace(/\s/g, '');
    const buf = Buffer.from(cleanBase64, 'base64');
    if (!buf.length || buf.length > MAX_BINARY_BYTES) {
      return jsonResponse({ error: '图片文件大小须在 3 MB 以内。' }, 400);
    }
    // Check JPEG SOI marker (FF D8 FF)
    if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
      return jsonResponse({ error: '作者照片仅支持有效 JPEG 图片数据。' }, 400);
    }
    const payload: Record<string, string> = {
      message,
      content: cleanBase64,
      branch: env.branch,
    };
    if (sha) payload.sha = sha;
    const res = await githubFetch(env, `/contents/${encodeGithubPath(repoPath)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const mapped = mapGithubError(res.status);
      return jsonResponse({ error: mapped.error }, mapped.status);
    }
    const saved = (await res.json()) as { content?: { sha?: string } };
    return jsonResponse({ sha: saved.content?.sha ?? '' });
  }

  const rawBytes = Buffer.from(content, 'utf8');
  if (rawBytes.length > MAX_TEXT_BYTES) {
    return jsonResponse({ error: '文本文件大小不能超过 1 MB。' }, 400);
  }
  const payload: Record<string, string> = {
    message,
    content: rawBytes.toString('base64'),
    branch: env.branch,
  };
  if (sha) payload.sha = sha;
  const res = await githubFetch(env, `/contents/${encodeGithubPath(repoPath)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const mapped = mapGithubError(res.status);
    return jsonResponse({ error: mapped.error }, mapped.status);
  }
  const saved = (await res.json()) as { content?: { sha?: string } };
  return jsonResponse({ sha: saved.content?.sha ?? '' });
}

export async function DELETE(request: Request): Promise<Response> {
  const env = getEnv();
  const denied = requireAuth(request, env);
  if (denied) return denied;

  const url = new URL(request.url);
  const action = url.searchParams.get('action') || 'file';
  if (action !== 'file') {
    return jsonResponse({ error: '未知操作。' }, 400);
  }

  let body: { path?: unknown; sha?: unknown; message?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: '请求体格式不正确。' }, 400);
  }

  const repoPath = typeof body.path === 'string' ? body.path : '';
  if (!isValidRepoPath(repoPath, 'delete')) {
    return jsonResponse({ error: '只允许删除文章文件。' }, 400);
  }
  const sha = typeof body.sha === 'string' ? body.sha.trim() : '';
  if (!sha) {
    return jsonResponse({ error: '缺少文件 SHA，无法安全删除。' }, 400);
  }
  const message =
    typeof body.message === 'string' && body.message.trim()
      ? body.message.trim().slice(0, 200)
      : `Delete ${repoPath}`;

  const res = await githubFetch(env, `/contents/${encodeGithubPath(repoPath)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sha, branch: env.branch }),
  });
  if (!res.ok) {
    const mapped = mapGithubError(res.status);
    return jsonResponse({ error: mapped.error }, mapped.status);
  }
  return jsonResponse({ deleted: true });
}
