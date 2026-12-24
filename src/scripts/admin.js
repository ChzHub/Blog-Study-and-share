import { parseDocument } from 'yaml';
import { defaultStudyConfig, normalizeStudyConfig } from '../config/study';

const DEFAULT_OWNER = 'ChzHub';
const DEFAULT_REPO = 'Blog-Study-and-share';
const DEFAULT_BRANCH = 'main';
const API_BASE = '/api/admin/';
const POST_DIR = 'src/content/posts';
const SETTINGS_PATH = 'src/config/content.json';
const STUDY_PATH = 'src/config/study.json';
const PHOTO_PATH = 'public/author.jpg';

const el = (id) => document.getElementById(id);
const root = document.querySelector('.study-admin');

let authMode = null; // 'server' | 'token' | null
let token = '';
let repoInfo = { owner: DEFAULT_OWNER, repo: DEFAULT_REPO, branch: DEFAULT_BRANCH };

let currentSha = '';
let currentSlug = '';
let currentDocument = null;

let settingsSha = '';
let settings = {};

let studySha = '';
let studyData = readInitialStudyConfig();
let photoSha = '';
let pendingPhotoBase64 = '';

const settingsLabels = {
  name: '站点名称',
  englishName: '英文名称',
  description: '站点描述（用于搜索引擎）',
  authorName: '作者名称',
  homeHeading: '首页文章区标题',
  postsHeading: '文章列表页标题',
  tagsHeading: '主题页标题',
  searchHeading: '搜索页标题',
};

function readInitialStudyConfig() {
  try {
    const raw = el('initial-study-config')?.textContent;
    if (raw) return normalizeStudyConfig(JSON.parse(raw));
  } catch {}
  return normalizeStudyConfig(defaultStudyConfig);
}

function status(message, error = false) {
  const box = el('admin-status');
  box.textContent = message;
  box.classList.toggle('error', error);
}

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
  return new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(binary, (c) => c.charCodeAt(0)),
  );
}

function githubRoot() {
  return `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}`;
}

function githubPathUrl(path) {
  return `/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(repoInfo.branch)}`;
}

async function githubRequest(path, options = {}) {
  const response = await fetch(
    path.startsWith('https://api.github.com/') ? path : githubRoot() + path,
    {
      ...options,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...options.headers,
      },
      cache: 'no-store',
    },
  );
  if (!response.ok) {
    if (response.status === 404) {
      const err = new Error('未在仓库中找到对应文件。');
      err.status = 404;
      throw err;
    }
    if (response.status === 409 || response.status === 422) {
      throw new Error('保存冲突或内容不符合 GitHub 要求。请重新加载后再试，避免覆盖其他修改。');
    }
    if (response.status === 401) throw new Error('令牌无效或已过期，请重新连接。');
    if (response.status === 403) throw new Error('GitHub 拒绝访问，请检查令牌的仓库权限和分支保护设置。');
    throw new Error(`GitHub 请求失败（${response.status}），请检查仓库、令牌权限与网络。`);
  }
  return response.json();
}

async function serverRequest(query, options = {}) {
  const response = await fetch(`${API_BASE}${query}`, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  let data = {};
  try {
    data = await response.json();
  } catch {}
  if (!response.ok) {
    if (response.status === 401 && authMode === 'server') {
      clearSessionUi('登录已过期，请重新输入书房密码。', true);
    }
    const err = new Error(data.error || `请求失败（${response.status}），请稍后重试。`);
    err.status = response.status;
    throw err;
  }
  return data;
}

async function listRepoPosts() {
  if (authMode === 'server') {
    const data = await serverRequest('?action=list-posts');
    return (data.posts || []).map((p) => p.slug);
  }
  const files = await githubRequest(githubPathUrl(POST_DIR));
  return files
    .filter((f) => f.type === 'file' && /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(f.name))
    .map((f) => f.name.replace(/\.md$/, ''))
    .sort((a, b) => a.localeCompare(b));
}

async function readRepoFile(path, { binary = false } = {}) {
  if (authMode === 'server') {
    return serverRequest(`?action=file&path=${encodeURIComponent(path)}`);
  }
  const result = await githubRequest(githubPathUrl(path));
  if (binary) return { sha: result.sha, size: result.size || 0, binary: true };
  if (!result.content || result.encoding !== 'base64') {
    throw new Error('文件过大或格式不支持，请检查仓库内容。');
  }
  return { text: decodeBase64Utf8(result.content), sha: result.sha };
}

async function writeRepoFile(path, content, sha, message, encoding = 'utf8') {
  if (authMode === 'server') {
    return serverRequest('?action=file', {
      method: 'PUT',
      body: JSON.stringify({ path, content, sha, message, encoding }),
    });
  }
  const payload = {
    message,
    content: encoding === 'base64' ? content : encodeBase64Utf8(content),
    branch: repoInfo.branch,
  };
  if (sha) payload.sha = sha;
  const result = await githubRequest(`/contents/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return { sha: result.content?.sha || '' };
}

async function deleteRepoFile(path, sha, message) {
  if (authMode === 'server') {
    return serverRequest('?action=file', {
      method: 'DELETE',
      body: JSON.stringify({ path, sha, message }),
    });
  }
  return githubRequest(`/contents/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sha, branch: repoInfo.branch }),
  });
}

// --- Light / Night sync with Study homepage ---
function setNightMode(night) {
  root?.classList.toggle('night', night);
  const btn = el('admin-light');
  if (btn) {
    btn.setAttribute('aria-pressed', String(night));
    btn.textContent = night ? '☾ 夜间' : '☀ 日间';
  }
  document
    .querySelector('meta[name=theme-color]')
    ?.setAttribute('content', night ? '#241e19' : '#e8dfcf');
}

setNightMode(Boolean(root?.classList.contains('night')));
el('admin-light')?.addEventListener('click', () => {
  const next = !root.classList.contains('night');
  setNightMode(next);
  try {
    sessionStorage.setItem('study-light', next ? 'night' : 'day');
  } catch {}
});

// --- Markdown safe preview ---
function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(line) {
  let out = escapeHtml(line);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, rawUrl) => {
    const safe = /^(?:https?:\/\/|\/(?!\/))/i.test(rawUrl) ? rawUrl : '#';
    return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  return out;
}

function renderMarkdownPreview(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let inCode = false;
  let codeLines = [];
  let listType = '';

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = '';
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      closeList();
      if (inCode) {
        html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
        codeLines = [];
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }
    const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${formatInlineMarkdown(heading[2])}</h${level}>`);
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      closeList();
      html.push('<hr />');
      continue;
    }
    if (trimmed.startsWith('> ')) {
      closeList();
      html.push(`<blockquote><p>${formatInlineMarkdown(trimmed.slice(2))}</p></blockquote>`);
      continue;
    }
    const ulMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        closeList();
        listType = 'ul';
        html.push('<ul>');
      }
      html.push(`<li>${formatInlineMarkdown(ulMatch[1])}</li>`);
      continue;
    }
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        closeList();
        listType = 'ol';
        html.push('<ol>');
      }
      html.push(`<li>${formatInlineMarkdown(olMatch[1])}</li>`);
      continue;
    }
    closeList();
    html.push(`<p>${formatInlineMarkdown(trimmed)}</p>`);
  }
  if (inCode) html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  closeList();
  return html.join('') || '<p>暂无正文内容。</p>';
}

// --- Post Helpers ---
function parsePost(text) {
  const match = text
    .replace(/^\uFEFF/, '')
    .match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)([\s\S]*)$/);
  if (!match) throw new Error('Markdown 需要以 --- 包围的 frontmatter 开头。');
  const doc = parseDocument(match[1]);
  if (doc.errors.length || !doc.contents || typeof doc.toJS() !== 'object' || Array.isArray(doc.toJS())) {
    throw new Error('文章的 frontmatter 无法读取，请检查 YAML 格式。');
  }
  return { doc, body: match[2].replace(/^\r?\n/, '') };
}

function populatePost(text) {
  const { doc, body } = parsePost(text);
  currentDocument = doc;
  const data = doc.toJS();
  el('post-title').value = data.title ?? '';
  el('description').value = data.description ?? '';
  el('date').value =
    data.pubDate instanceof Date ? data.pubDate.toISOString() : String(data.pubDate ?? '');
  el('tags').value = Array.isArray(data.tags) ? data.tags.join(', ') : '';
  el('draft').checked = data.draft === true;
  el('featured').checked = data.featured === true;
  el('markdown').value = body;
  if (!el('markdown-preview').hidden) {
    el('markdown-preview').innerHTML = renderMarkdownPreview(body);
  }
}

function resetPost() {
  el('post-form').reset();
  currentSha = '';
  currentSlug = '';
  currentDocument = null;
  el('slug').readOnly = false;
  el('delete-post').hidden = true;
  el('date').value = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  el('post-select').value = '';
  setMarkdownMode('write');
}

function setMarkdownMode(mode) {
  const isPreview = mode === 'preview';
  document.querySelectorAll('[data-md-mode]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.mdMode === mode));
  });
  el('markdown').hidden = isPreview;
  el('markdown-preview').hidden = !isPreview;
  if (isPreview) {
    el('markdown-preview').innerHTML = renderMarkdownPreview(el('markdown').value);
  }
}

function validDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }
  return (
    /^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/i.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

async function refreshPosts() {
  const slugs = await listRepoPosts();
  const select = el('post-select');
  select.replaceChildren(new Option('新建文章', ''));
  slugs.forEach((slug) => select.add(new Option(slug, slug)));
}

// --- Site Settings Helpers ---
function renderSettings() {
  const container = el('settings-fields');
  container.replaceChildren();
  for (const [key, label] of Object.entries(settingsLabels)) {
    const wrapper = document.createElement('div');
    wrapper.className = 'admin-field';
    const fieldLabel = document.createElement('label');
    const input =
      key === 'description' ? document.createElement('textarea') : document.createElement('input');
    input.id = `setting-${key}`;
    input.name = key;
    input.required = true;
    input.value = settings[key] ?? '';
    if (input.tagName === 'TEXTAREA') input.rows = 3;
    fieldLabel.htmlFor = input.id;
    fieldLabel.textContent = label;
    wrapper.append(fieldLabel, input);
    container.append(wrapper);
  }
}

async function loadSettings() {
  const result = await readRepoFile(SETTINGS_PATH);
  settings = JSON.parse(result.text);
  settingsSha = result.sha;
  renderSettings();
}

// --- Study 6-Item Editor ---
function renderFeaturedList(items) {
  const container = el('featured-list');
  container.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'featured-empty';
    empty.textContent = '暂无特色专题条目，点击上方「+ 添加专题」新建。';
    container.append(empty);
    return;
  }
  items.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'featured-item-row';
    row.dataset.featuredIndex = String(index);

    const grid = document.createElement('div');
    grid.className = 'featured-item-grid';

    const makeInput = (labelText, field, value, placeholder) => {
      const box = document.createElement('div');
      const label = document.createElement('label');
      const input = document.createElement('input');
      const inputId = `featured-${field}-${index}`;
      label.htmlFor = inputId;
      label.textContent = labelText;
      input.id = inputId;
      input.value = value ?? '';
      input.placeholder = placeholder;
      input.dataset.featuredField = field;
      box.append(label, input);
      return box;
    };

    grid.append(
      makeInput('专题标题', 'title', item.title, '例如 十日终焉'),
      makeInput('副标题说明', 'subtitle', item.subtitle, '例如 全时间线与人物图鉴'),
      makeInput('跳转链接', 'url', item.url, '/ten-days/ 或 https://...'),
    );

    const footer = document.createElement('div');
    footer.className = 'featured-item-footer';

    const checkLabel = document.createElement('label');
    checkLabel.className = 'featured-item-check';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = item.showInReader !== false;
    checkbox.dataset.featuredField = 'showInReader';
    checkLabel.append(checkbox, document.createTextNode('同步展示在阅读模式顶部'));

    const actions = document.createElement('div');
    actions.className = 'featured-item-actions';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.textContent = '↑ 上移';
    upBtn.disabled = index === 0;
    upBtn.addEventListener('click', () => {
      const list = collectFeaturedList();
      [list[index - 1], list[index]] = [list[index], list[index - 1]];
      renderFeaturedList(list);
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.textContent = '↓ 下移';
    downBtn.disabled = index === items.length - 1;
    downBtn.addEventListener('click', () => {
      const list = collectFeaturedList();
      [list[index], list[index + 1]] = [list[index + 1], list[index]];
      renderFeaturedList(list);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'featured-del';
    delBtn.textContent = '删除';
    delBtn.addEventListener('click', () => {
      const list = collectFeaturedList();
      list.splice(index, 1);
      renderFeaturedList(list);
    });

    actions.append(upBtn, downBtn, delBtn);
    footer.append(checkLabel, actions);
    row.append(grid, footer);
    container.append(row);
  });
}

function collectFeaturedList() {
  return Array.from(el('featured-list').querySelectorAll('.featured-item-row')).map((row) => ({
    title: row.querySelector('[data-featured-field="title"]').value.trim(),
    subtitle: row.querySelector('[data-featured-field="subtitle"]').value.trim(),
    url: row.querySelector('[data-featured-field="url"]').value.trim(),
    showInReader: row.querySelector('[data-featured-field="showInReader"]').checked,
  }));
}

function populateStudyForm(cfg) {
  const c = normalizeStudyConfig(cfg);
  el('st-desk-brand').value = c.desk.brand;
  el('st-desk-subtitle').value = c.desk.subtitle;
  el('st-desk-aria').value = c.desk.ariaTitle;
  el('st-desk-hint').value = c.desk.hint;
  el('st-desk-reader-eyebrow').value = c.desk.readerEyebrow;
  el('st-desk-reader-title').value = c.desk.readerTitle;

  el('st-journal-label').value = c.journal.label;
  el('st-journal-cover-eyebrow').value = c.journal.coverEyebrow;
  el('st-journal-cover-title').value = c.journal.coverTitle;
  el('st-journal-cover-left').value = c.journal.coverFooterLeft;
  el('st-journal-cover-right').value = c.journal.coverFooterRight;
  el('st-journal-toc-eyebrow').value = c.journal.tocEyebrow;
  el('st-journal-toc-title').value = c.journal.tocTitle;
  el('st-journal-empty').value = c.journal.emptyText;

  el('st-photo-label').value = c.photo.label;
  el('st-photo-sig').value = c.photo.frontSignature;
  el('st-photo-year').value = c.photo.frontYear;
  el('st-photo-alt').value = c.photo.imageAlt;
  el('st-photo-caption').value = c.photo.caption;
  el('st-photo-close').value = c.photo.closeLabel;

  el('st-archive-label').value = c.archive.label;
  el('st-archive-badge').value = c.archive.diskBadge;
  el('st-archive-title').value = c.archive.diskTitle;
  el('st-archive-spec').value = c.archive.diskSpec;
  el('st-archive-stamp').value = c.archive.diskStamp;
  el('st-archive-panel-eyebrow').value = c.archive.panelEyebrow;
  el('st-archive-close').value = c.archive.closeLabel;
  renderFeaturedList(c.archive.featured);

  el('st-note-label').value = c.note.label;
  el('st-note-prefix').value = c.note.headerPrefix;
  el('st-note-mode').value = c.note.mode;
  el('st-note-empty').value = c.note.emptyText;
  el('st-note-open').value = c.note.openLabel;
  el('st-note-peel').value = c.note.peelLabel;
  el('st-note-custom').value = c.note.customNotes.join('\n');

  el('st-coaster-label').value = c.coaster.label;
  el('st-coaster-eyebrow').value = c.coaster.eyebrow;
  el('st-coaster-empty').value = c.coaster.emptyText;
  el('st-coaster-open').value = c.coaster.openLabel;
  el('st-coaster-shuffle').value = c.coaster.shuffleLabel;
  el('st-coaster-picks').value = c.coaster.customPicks.join('\n');

  el('st-garden-label').value = c.garden.label;
  el('st-garden-eyebrow').value = c.garden.eyebrow;
  el('st-garden-title').value = c.garden.title;
  el('st-garden-desc').value = c.garden.description;
  el('st-garden-bloom').value = c.garden.bloomLabel;
}

function collectStudyForm() {
  const rawFeatured = collectFeaturedList();
  for (const item of rawFeatured) {
    if (!item.title || !item.url) {
      throw new Error('软盘特色专题的「标题」和「跳转链接」不能为空。');
    }
    if (!/^(?:https?:\/\/|\/(?!\/))/i.test(item.url)) {
      throw new Error(`专题「${item.title}」的链接须以 / 开头或为 http(s):// 完整地址。`);
    }
  }
  const splitLines = (text) =>
    text
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

  return normalizeStudyConfig({
    desk: {
      brand: el('st-desk-brand').value,
      subtitle: el('st-desk-subtitle').value,
      ariaTitle: el('st-desk-aria').value,
      hint: el('st-desk-hint').value,
      readerEyebrow: el('st-desk-reader-eyebrow').value,
      readerTitle: el('st-desk-reader-title').value,
    },
    journal: {
      label: el('st-journal-label').value,
      coverEyebrow: el('st-journal-cover-eyebrow').value,
      coverTitle: el('st-journal-cover-title').value,
      coverFooterLeft: el('st-journal-cover-left').value,
      coverFooterRight: el('st-journal-cover-right').value,
      tocEyebrow: el('st-journal-toc-eyebrow').value,
      tocTitle: el('st-journal-toc-title').value,
      emptyText: el('st-journal-empty').value,
    },
    photo: {
      label: el('st-photo-label').value,
      frontSignature: el('st-photo-sig').value,
      frontYear: el('st-photo-year').value,
      imageAlt: el('st-photo-alt').value,
      caption: el('st-photo-caption').value,
      closeLabel: el('st-photo-close').value,
    },
    archive: {
      label: el('st-archive-label').value,
      diskBadge: el('st-archive-badge').value,
      diskTitle: el('st-archive-title').value,
      diskSpec: el('st-archive-spec').value,
      diskStamp: el('st-archive-stamp').value,
      panelEyebrow: el('st-archive-panel-eyebrow').value,
      closeLabel: el('st-archive-close').value,
      featured: rawFeatured,
    },
    note: {
      label: el('st-note-label').value,
      headerPrefix: el('st-note-prefix').value,
      openLabel: el('st-note-open').value,
      peelLabel: el('st-note-peel').value,
      emptyText: el('st-note-empty').value,
      mode: el('st-note-mode').value,
      customNotes: splitLines(el('st-note-custom').value),
    },
    coaster: {
      label: el('st-coaster-label').value,
      eyebrow: el('st-coaster-eyebrow').value,
      emptyText: el('st-coaster-empty').value,
      openLabel: el('st-coaster-open').value,
      shuffleLabel: el('st-coaster-shuffle').value,
      customPicks: splitLines(el('st-coaster-picks').value),
    },
    garden: {
      label: el('st-garden-label').value,
      eyebrow: el('st-garden-eyebrow').value,
      title: el('st-garden-title').value,
      description: el('st-garden-desc').value,
      bloomLabel: el('st-garden-bloom').value,
    },
  });
}

async function loadStudyAndPhoto() {
  try {
    const result = await readRepoFile(STUDY_PATH);
    studyData = normalizeStudyConfig(JSON.parse(result.text));
    studySha = result.sha;
  } catch (err) {
    if (err.status === 404) {
      studyData = readInitialStudyConfig();
      studySha = '';
    } else {
      throw err;
    }
  }
  populateStudyForm(studyData);

  try {
    const photoMeta = await readRepoFile(PHOTO_PATH, { binary: true });
    photoSha = photoMeta.sha || '';
  } catch {
    photoSha = '';
  }
}

// --- Photo square crop & JPEG conversion ---
function cropSquareJpeg(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 800;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - side) / 2;
        const sy = (img.naturalHeight - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        resolve(dataUrl);
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('无法读取该图片文件，请换一张 JPG / PNG / WebP 图片。'));
    };
    img.src = objectUrl;
  });
}

// --- Session & Workspace Lifecycle ---
async function enterWorkspace(accountLabel, welcomeMessage) {
  await Promise.all([refreshPosts(), loadSettings(), loadStudyAndPhoto()]);
  const target = `${repoInfo.owner}/${repoInfo.repo} · ${repoInfo.branch}`;
  el('account-name').textContent = accountLabel;
  el('repo-target').textContent = target;
  el('repo-badge').textContent = target;
  el('repo-badge').hidden = false;
  el('logout').hidden = false;
  el('login-panel').hidden = true;
  el('manager').hidden = false;
  resetPost();
  status(welcomeMessage);
}

function clearSessionUi(message, isError = false) {
  authMode = null;
  token = '';
  currentSha = '';
  currentSlug = '';
  currentDocument = null;
  settingsSha = '';
  settings = {};
  studySha = '';
  photoSha = '';
  pendingPhotoBase64 = '';
  el('manager').hidden = true;
  el('login-panel').hidden = false;
  el('logout').hidden = true;
  el('repo-badge').hidden = true;
  el('post-form').reset();
  el('settings-fields').replaceChildren();
  el('upload-author-photo').disabled = true;
  el('author-photo-file').value = '';
  status(message, isError);
}

async function run(button, work) {
  if (button) button.disabled = true;
  try {
    await work();
  } catch (error) {
    status(error.message || '操作失败，请稍后重试。', true);
  } finally {
    if (button) button.disabled = false;
  }
}

async function bootstrapSession() {
  const hint = el('server-hint');
  try {
    const response = await fetch(`${API_BASE}?action=session`, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.includes('application/json')) {
      throw new Error('no-server');
    }
    const data = await response.json();
    if (data.repo) repoInfo = data.repo;
    if (!data.configured) {
      hint.hidden = false;
      hint.textContent =
        '当前部署尚未配置服务端环境变量 ADMIN_PASSWORD 与 GITHUB_TOKEN。请在 Vercel 项目设置中添加这两个变量并重新部署；如需临时测试，可展开下方使用 GitHub 令牌直连。';
      el('password-login-btn').disabled = true;
      el('token-login-details').open = true;
      return;
    }
    if (data.authenticated) {
      authMode = 'server';
      await enterWorkspace('已通过书房密码登录', '已恢复书房登录状态，内容将安全同步至 GitHub。');
    }
  } catch {
    hint.hidden = false;
    hint.textContent =
      '当前为纯静态预览环境（未启用 Vercel Serverless 登录接口）。部署到 Vercel 并设置 ADMIN_PASSWORD 与 GITHUB_TOKEN 后即可直接密码登录；本地调试可使用下方 GitHub 令牌直连。';
    el('token-login-details').open = true;
  }
}

// --- Event Bindings ---
el('password-login-form').addEventListener('submit', (event) => {
  event.preventDefault();
  run(event.submitter, async () => {
    const pwdInput = el('admin-password');
    const password = pwdInput.value;
    pwdInput.value = '';
    const data = await serverRequest('?action=login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    if (data.repo) repoInfo = data.repo;
    authMode = 'server';
    await enterWorkspace('已通过书房密码登录', '解锁成功。内容将经服务端代理提交至 GitHub。');
  });
});

el('login-form').addEventListener('submit', (event) => {
  event.preventDefault();
  run(event.submitter, async () => {
    token = el('token').value.trim();
    el('token').value = '';
    authMode = 'token';
    try {
      const user = await githubRequest('https://api.github.com/user');
      const repository = await githubRequest('');
      if (!repository.permissions?.push) throw new Error('这个令牌没有仓库写入权限。');
      await enterWorkspace(
        `已连接：${user.login}`,
        '连接成功。内容将直接保存到 GitHub 的 main 分支。',
      );
    } catch (error) {
      token = '';
      authMode = null;
      throw error;
    }
  });
});

el('logout').addEventListener('click', () => {
  run(el('logout'), async () => {
    if (authMode === 'server') {
      try {
        await serverRequest('?action=logout', { method: 'POST' });
      } catch {}
    }
    clearSessionUi('已退出书房工作台。');
  });
});

// Top-level workspace tabs
document.querySelectorAll('[data-tab]').forEach((button) => {
  button.addEventListener('click', () => {
    const active = button.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach((tab) => {
      const selected = tab === button;
      tab.setAttribute('aria-pressed', String(selected));
      tab.setAttribute('aria-selected', String(selected));
    });
    el('posts-panel').hidden = active !== 'posts';
    el('study-panel').hidden = active !== 'study';
    el('settings-panel').hidden = active !== 'settings';
    status('');
  });
});

// Study 6-item sub-tabs
document.querySelectorAll('[data-item-tab]').forEach((button) => {
  button.addEventListener('click', () => {
    const key = button.dataset.itemTab;
    document.querySelectorAll('[data-item-tab]').forEach((chip) => {
      const selected = chip === button;
      chip.setAttribute('aria-pressed', String(selected));
      chip.setAttribute('aria-selected', String(selected));
    });
    document.querySelectorAll('[data-item-pane]').forEach((pane) => {
      pane.hidden = pane.dataset.itemPane !== key;
    });
  });
});

// Markdown write / preview toggle
document.querySelectorAll('[data-md-mode]').forEach((btn) => {
  btn.addEventListener('click', () => setMarkdownMode(btn.dataset.mdMode));
});

// Posts actions
el('new-post').addEventListener('click', () => {
  resetPost();
  status('正在新建文章。');
});

el('post-select').addEventListener('change', async (event) => {
  const slug = event.target.value;
  if (!slug) {
    resetPost();
    return;
  }
  try {
    status('正在加载文章…');
    const file = await readRepoFile(`${POST_DIR}/${slug}.md`);
    populatePost(file.text);
    currentSha = file.sha;
    currentSlug = slug;
    el('slug').value = slug;
    el('slug').readOnly = true;
    el('delete-post').hidden = false;
    status('文章已加载。');
  } catch (error) {
    resetPost();
    status(error.message, true);
  }
});

el('delete-post').addEventListener('click', () => {
  if (!currentSlug || !currentSha) return;
  if (!window.confirm(`确定要从 GitHub 仓库永久删除文章「${currentSlug}」吗？`)) return;
  run(el('delete-post'), async () => {
    const targetSlug = currentSlug;
    await deleteRepoFile(`${POST_DIR}/${targetSlug}.md`, currentSha, `Delete post: ${targetSlug}`);
    await refreshPosts();
    resetPost();
    status(`文章「${targetSlug}」已删除，请等待 Vercel 自动重新部署。`);
  });
});

el('import-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 1024 * 1024) throw new Error('Markdown 文件不能超过 1 MB。');
    populatePost(await file.text());
    if (!currentSlug) el('slug').value = file.name.replace(/\.(md|markdown)$/i, '');
    status('文件已导入，请检查内容后保存。');
  } catch (error) {
    status(error.message, true);
  }
  event.target.value = '';
});

el('post-form').addEventListener('submit', (event) => {
  event.preventDefault();
  run(event.submitter, async () => {
    const slug = el('slug').value.trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error('文章链接名称只能使用小写字母、数字和连字符。');
    }
    if (!validDate(el('date').value.trim())) {
      throw new Error('发布日期无效；请输入 YYYY-MM-DD 或带时区的 ISO 时间。');
    }
    if (currentSlug && currentSlug !== slug) {
      throw new Error('不能更改已有文章的链接名称。');
    }
    const doc = currentDocument || parseDocument('{}');
    doc.set('title', el('post-title').value.trim());
    doc.set('description', el('description').value.trim());
    doc.set('pubDate', el('date').value.trim());
    doc.set(
      'tags',
      [
        ...new Set(
          el('tags')
            .value.split(/[,，]/)
            .map((t) => t.trim())
            .filter(Boolean),
        ),
      ],
    );
    doc.set('draft', el('draft').checked);
    doc.set('featured', el('featured').checked);
    const content = `---\n${doc.toString()}---\n\n${el('markdown').value.trim()}\n`;
    if (new TextEncoder().encode(content).length > 1024 * 1024) {
      throw new Error('文章不能超过 1 MB。');
    }
    const result = await writeRepoFile(
      `${POST_DIR}/${slug}.md`,
      content,
      currentSha,
      `${currentSha ? 'Update' : 'Add'} post: ${slug}`,
    );
    currentSlug = slug;
    currentSha = result.sha;
    currentDocument = doc;
    el('slug').readOnly = true;
    el('delete-post').hidden = false;
    await refreshPosts();
    el('post-select').value = slug;
    status('文章已保存到 GitHub。请等待 Vercel 构建和部署。');
  });
});

// Study items actions
el('add-featured-item').addEventListener('click', () => {
  const list = collectFeaturedList();
  list.push({ title: '', subtitle: '', url: '/', showInReader: true });
  renderFeaturedList(list);
});

el('reset-study-defaults').addEventListener('click', () => {
  populateStudyForm(defaultStudyConfig);
  status('已将表单还原为默认书房文案（尚未提交，点击下方「保存书房物件配置」才会生效）。');
});

el('author-photo-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('原始图片过大，请选择 10 MB 以内的图片。');
    status('正在裁切并预览照片…');
    const dataUrl = await cropSquareJpeg(file);
    pendingPhotoBase64 = dataUrl.split(',')[1] || '';
    el('author-photo-preview').src = dataUrl;
    el('upload-author-photo').disabled = !pendingPhotoBase64;
    status('照片预览已就绪，点击「上传并更新照片」即可替换桌面照片。');
  } catch (error) {
    pendingPhotoBase64 = '';
    el('upload-author-photo').disabled = true;
    status(error.message, true);
  }
});

el('upload-author-photo').addEventListener('click', () => {
  if (!pendingPhotoBase64) return;
  run(el('upload-author-photo'), async () => {
    status('正在上传个人照片到 GitHub…');
    const result = await writeRepoFile(
      PHOTO_PATH,
      pendingPhotoBase64,
      photoSha,
      'Update study author photo',
      'base64',
    );
    photoSha = result.sha;
    pendingPhotoBase64 = '';
    el('author-photo-file').value = '';
    el('upload-author-photo').disabled = true;
    status('个人照片已更新至 GitHub，等待 Vercel 自动部署后刷新首页即可看到新照片。');
  });
});

el('study-form').addEventListener('submit', (event) => {
  event.preventDefault();
  run(event.submitter, async () => {
    const nextConfig = collectStudyForm();
    const jsonText = `${JSON.stringify(nextConfig, null, 2)}\n`;
    const result = await writeRepoFile(STUDY_PATH, jsonText, studySha, 'Update study desk items');
    studyData = nextConfig;
    studySha = result.sha;
    status('书房物件配置已保存到 GitHub。请等待 Vercel 构建和部署。');
  });
});

// Site settings submit
el('settings-form').addEventListener('submit', (event) => {
  event.preventDefault();
  run(event.submitter, async () => {
    const next = { ...settings };
    for (const key of Object.keys(settingsLabels)) {
      next[key] = el(`setting-${key}`).value.trim();
      if (!next[key]) throw new Error(`${settingsLabels[key]}不能为空。`);
    }
    const result = await writeRepoFile(
      SETTINGS_PATH,
      `${JSON.stringify(next, null, 2)}\n`,
      settingsSha,
      'Update site content',
    );
    settings = next;
    settingsSha = result.sha;
    status('站点文案已保存到 GitHub。请等待 Vercel 构建和部署。');
  });
});

void bootstrapSession();
