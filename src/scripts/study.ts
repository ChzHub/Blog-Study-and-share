import { bindBook } from './folio';
import * as T from 'three';
import { models } from './models';
import { defaultStudyConfig, normalizeStudyConfig, type StudyConfig } from '../config/study';

function readStudyConfig(desk: HTMLElement): StudyConfig {
  try {
    const raw = desk.querySelector('[data-study-config]')?.textContent;
    if (raw) return normalizeStudyConfig(JSON.parse(raw));
  } catch {}
  return defaultStudyConfig;
}

export function mount(desk: HTMLElement) {
  const canvas = desk.querySelector('canvas')!;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const sun = new T.DirectionalLight(0xfff2df, 2.24);
  sun.position.set(-6, 10, -5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    top: 10,
    bottom: -10,
    near: 0.1,
    far: 32,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.009;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 2.5;
  const fill = new T.HemisphereLight(0xfffaff, 0xffdec0, 1.62);
  const floor = new T.Mesh(
    new T.PlaneGeometry(64, 64),
    new T.ShadowMaterial({ opacity: 0.22, color: 0x432609 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor, sun, fill);
  const config = readStudyConfig(desk);
  const postTitles = Array.from(
    desk.querySelectorAll('.paper-text article'),
    (a) => a.querySelector('h2')!.textContent!,
  );
  const useCustomNotes =
    config.note.customNotes.length > 0 &&
    (config.note.mode === 'custom' || postTitles.length === 0);
  const noteItems = useCustomNotes ? config.note.customNotes : postTitles;
  const coasterItems = postTitles.length > 0 ? postTitles : config.coaster.customPicks;
  const rig = models(noteItems, config);
  const { groups } = rig;
  const hits = Array.from(
    desk.querySelectorAll<HTMLButtonElement>('.study-hit'),
  );
  const bounds = groups.map(() => new T.Box2());
  const ray = new T.Raycaster();
  function pointer(e: MouseEvent) {
    const rect = work.getBoundingClientRect();
    return new T.Vector2(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    );
  }
  function pickObject(e: MouseEvent) {
    const p = pointer(e);
    ray.setFromCamera(p.set(2 * p.x - 1, 1 - 2 * p.y), camera);
    const candidates =
      active < 0
        ? groups.filter((g, i) => {
            const center = g.position.clone().project(camera);
            const point = new T.Vector2(
              ((p.x - center.x) * width) / 2,
              ((center.y - p.y) * height) / 2,
            );
            return bounds[i].containsPoint(point);
          })
        : [groups[active]];
    for (const { object } of ray.intersectObjects(candidates)) {
      let root = object;
      while (root.visible && root.parent && root.parent !== scene)
        root = root.parent;
      if (root.visible && root.parent === scene)
        return groups.indexOf(root as T.Group);
    }
    return -1;
  }
  // Project the closed meshes once per layout. With an orthographic camera
  // dragging and hovering only translate these offsets in CSS pixels.
  function measureHit(group: T.Group, i: number) {
    const box = bounds[i].makeEmpty();
    const vertex = new T.Vector3(),
      offset = new T.Vector2();
    const center = group.position.clone().project(camera);
    group.updateMatrixWorld(true);
    group.traverseVisible((part) => {
      if (!(part instanceof T.Mesh)) return;
      const points = part.geometry.attributes.position;
      const transform = new T.Matrix4()
        .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        .multiply(part.matrixWorld);
      for (let j = 0; j < points.count; j++) {
        vertex.fromBufferAttribute(points, j).applyMatrix4(transform);
        box.expandByPoint(
          offset.set(
            ((vertex.x - center.x) * width) / 2,
            ((center.y - vertex.y) * height) / 2,
          ),
        );
      }
    });
    hits[i].style.width = box.max.x - box.min.x + 'px';
    hits[i].style.height = box.max.y - box.min.y + 'px';
  }
  const sizes = [
    [3, 4.3, 0.4],
    [2.4, 3, 0.05],
    [2.45, 2.37, 0.1],
    [2.25, 2.25, 0.15],
    [2.2, 2.25, 0.6],
    [2.4, 2.4, 1.3],
  ];
  // A soft contact shadow keeps thin objects grounded even under grazing light.
  const contacts = groups.map((group, i) => {
    const surface = document.createElement('canvas');
    surface.width = surface.height = 256;
    const c = surface.getContext('2d')!;
    c.filter = 'blur(13px)';
    c.fillStyle = '#321907';
    c.beginPath();
    c.roundRect(33, 33, 190, 190, i >= 4 ? 95 : 9);
    c.fill();
    const [w, d] = sizes[i];
    const scale = i === 5 ? 0.85 : 1.36;
    const shadow = new T.Mesh(
      new T.PlaneGeometry(w * scale, d * scale),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(surface),
        transparent: true,
        opacity: 0.43,
        depthWrite: false,
      }),
    );
    shadow.rotation.order = 'YXZ';
    shadow.rotation.x = -Math.PI / 2;
    scene.add(group, shadow);
    return shadow;
  });
  const work = desk.querySelector<HTMLElement>('.worktop')!;
  const background = document.createElement('canvas');
  background.hidden = true;
  background.setAttribute('aria-hidden', 'true');
  canvas.before(background);
  const reader = desk.querySelector<HTMLElement>('.study-reader')!;
  const get = (selector: string) =>
    desk.querySelector<HTMLButtonElement>(selector)!;
  const faces = Array.from(work.querySelectorAll<HTMLElement>('[data-face]'));
  const readerTemplates = Array.from(
    desk.querySelectorAll<HTMLElement>('[data-reader-template]'),
  ).map((el) => {
    el.remove();
    return el;
  });
  desk.querySelector('.reader-templates')?.remove();
  const back = get('[data-back]'),
    resetButton = get('[data-reset]'),
    read = get('[data-read]'),
    resume = get('[data-desk]');
  const hint = get('[data-hint]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = T.MathUtils.clamp,
    mix = T.MathUtils.lerp;
  const ease = (x: number) => x * x * (3 - 2 * x);
  let unit = 1,
    width = 0,
    height = 0,
    hover = -1,
    frame = 0,
    active = -1,
    progress = 0,
    sticky = 0,
    pick = 0;
  let saved = new T.Vector3(),
    yaw = 0,
    queuedClose = false;
  const idle = () => desk.dataset.state === 'idle';
  const opened = () => desk.dataset.state === 'open';
  let openFromBook = (_index: number) => {};
  const book = bindBook(desk, draw, rig.page, animate, (index) =>
    openFromBook(index),
  );
  const titles = book.titles;
  const light = get('[data-light]');
  const readerLight = get('[data-reader-light]');
  function draw() {
    // The turning leaf uses its own edge shadows and never casts into this map.
    if (desk.dataset.state !== 'turning') renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  // Cache the unselected meshes at their actual drop positions. One WebGL
  // context is sufficient for the defocused desk and the moving foreground.
  function captureDesk(index: number) {
    if (background.width !== width) background.width = width;
    if (background.height !== height) background.height = height;
    groups.forEach((g, i) => (g.visible = contacts[i].visible = i !== index));
    floor.visible = true;
    draw();
    const ctx = background.getContext('2d')!;
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(canvas, 0, 0, width, height);
    groups.forEach((g, i) => (g.visible = i === index));
    contacts.forEach((s) => (s.visible = false));
    floor.visible = false;
    background.hidden = false;
    background.style.opacity = '1';
    background.style.filter = '';
    background.style.transform = '';
  }
  function animate(ms: number, update: (t: number) => void) {
    return new Promise<void>((resolve) => {
      const start = performance.now();
      function tick(now: number) {
        const t = motion.matches ? 1 : clamp((now - start) / ms, 0, 1);
        update(ease(t));
        draw();
        if (t < 1) requestAnimationFrame(tick);
        else {
          resolve();
          if (queuedClose)
            queueMicrotask(() => {
              if (opened()) void close();
            });
        }
      }
      requestAnimationFrame(tick);
    });
  }
  function setLight(night: boolean) {
    desk.classList.toggle('night', night);
    const labelText = night ? '☾ 夜间' : '☀ 日间';
    light.setAttribute('aria-pressed', String(night));
    light.textContent = labelText;
    readerLight.setAttribute('aria-pressed', String(night));
    readerLight.textContent = labelText;
    sun.color.set(night ? 0xffce92 : 0xfff2df);
    sun.position.x = night ? 5 : -6;
    fill.intensity = night ? 1.04 : 1.62;
    floor.material.opacity = night ? 0.58 : 0.22;
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', night ? '#241e19' : '#e8dfcf');
    renderer.shadowMap.needsUpdate = true;
  }
  setLight(desk.classList.contains('night'));
  readerLight.hidden = false;
  function toggleLight() {
    const night = !desk.classList.contains('night');
    setLight(night);
    try {
      sessionStorage.setItem('study-light', night ? 'night' : 'day');
    } catch {}
    if (active >= 0) {
      captureDesk(active);
      pose(progress);
    }
    draw();
  }
  light.onclick = toggleLight;
  readerLight.onclick = toggleLight;
  function render() {
    if (frame || !idle()) return;
    frame = requestAnimationFrame(drawDesk);
  }
  function drawDesk() {
    frame = 0;
    if (!idle()) return;
    let moving = false;
    groups.forEach((g, i) => {
      const target = i === hover && !motion.matches ? 0.16 : 0;
      const dy = target - g.position.y;
      if (Math.abs(dy) > 0.005) moving = true;
      g.position.y += dy * 0.48;
      const shadow = contacts[i];
      shadow.position.set(g.position.x + 0.035, 0.001, g.position.z + 0.065);
      shadow.rotation.y = g.rotation.y;
      shadow.material.opacity = 0.43 - g.position.y;
      const center = g.position.clone().project(camera);
      const hit = hits[i];
      hit.style.left = ((center.x + 1) * width) / 2 + bounds[i].min.x + 'px';
      hit.style.top = ((1 - center.y) * height) / 2 + bounds[i].min.y + 'px';
    });
    draw();
    if (moving) render();
  }

  // All dimensions are in model units. The orthographic projection keeps printed
  // HTML aligned with the paper at every zoom, including the mobile single page.
  function pose(t: number) {
    progress = t;
    const i = active,
      g = groups[i];
    const single = width < 660 && height > width;
    const up = height > width * 1.16;
    const travel = ease(Math.min(1, t * 1.58));
    const action = ease(clamp((t - 0.36) / 0.64, 0, 1));
    const [w, h, limit] = [
      [single ? 3.18 : 6.32, 4.66, 178],
      [2.68, 3.25, 186],
      [2.67, 3.76, 162],
      [2.58, 2.59, 202],
      up ? [2.48, 4.22, 180] : [4.65, 2.7, 193],
      [2.94, 3.85, 175],
    ][i];
    const px = Math.min((width - 14) / w, (height - 96) / h, limit);
    const scale = px / unit;
    const ox = [single ? 0 : 1.48, 0, 0, 0, up ? 0 : -1.09, 0][i] * action;
    const oy = [0, 0, 0.57, 0, up ? 0.92 : 0, 0.25][i] * action;
    const z = (oy * px + 29) / unit;
    const target = new T.Vector3(
      ox * scale,
      5.2 - z * 0.5,
      camera.position.z - 10 + 3 + z * 0.866,
    );
    g.position.lerpVectors(saved, target, travel);
    g.scale.setScalar(mix(1, scale, travel));
    g.rotation.set(
      (i === 5 ? 0 : i === 4 ? 0.24 : Math.PI / 6) * travel,
      yaw * (1 - travel) + (i === 5 ? Math.sin(action * Math.PI) * 0.58 : 0),
      i === 1 ? -Math.PI * action : 0,
    );
    if (i === 0) rig.cover.rotation.z = action * Math.PI;
    if (i === 2) rig.lid.rotation.x = -2.06 * action;
    if (i === 4) {
      rig.cup.position.set(
        up ? 0 : 2.02 * action,
        0.46 * Math.sin(Math.PI * action),
        up ? -1.95 * action : 0,
      );
      rig.cup.rotation.y = -0.34 * action;
    }
    if (i === 5) rig.bloom(action);
    background.style.opacity = String(1 - travel * 0.69);
    background.style.filter = 'blur(' + travel * 7 + 'px)';
    background.style.transform = 'scale(' + (1 + travel * 0.14) + ')';
    canvas.style.filter =
      'drop-shadow(0 ' +
      travel * 17 +
      'px ' +
      travel * 18 +
      'px rgba(45,25,4,' +
      0.26 * travel +
      '))';
    const cx = width / 2 + ox * px,
      cy = height / 2 + 29 + oy * px;
    function position(
      selector: string,
      x: number,
      y: number,
      w: number,
      h: number,
    ) {
      const el = get(selector);
      Object.assign(el.style, {
        left: cx + (x - w / 2) * px + 'px',
        top: cy + (y - h / 2) * px + 'px',
        width: w * px + 'px',
        height: h * px + 'px',
      });
    }
    if (i === 0) {
      desk.classList.toggle('single', single);
      position('.contents', single ? 0 : -2.96, 0, 2.75, 4.06);
      position('.folio', 0, 0, 2.75, 4.06);
    }
    if (i === 1) position('.postcard', 0, 0, 2.34, 2.94);
    if (i === 2) position('.archive', 0, 0.02, 2.17, 2.06);
    if (i === 3) position('.note', 0, 0.91, 1.99, 0.38);
    if (i === 4) position('.coaster', 0, 0, 1.35, 1.09);
    if (i === 5) position('.marker', 0, 1.18, 1.88, 0.78);
    faces.forEach((el) => {
      el.hidden = Number(el.dataset.face) !== i || action < 0.91;
      if (!el.hidden)
        el.style.opacity = String(clamp((action - 0.91) / 0.09, 0, 1));
    });
  }
  function shuffle() {
    if (coasterItems.length > 1)
      pick =
        (pick + 1 + Math.floor(Math.random() * (coasterItems.length - 1))) %
        coasterItems.length;
    else pick = 0;
    get('[data-pick]').textContent = coasterItems[pick] || config.coaster.emptyText;
  }
  async function open(i: number) {
    if (!idle()) return;
    active = i;
    setHover(-1);
    saved = groups[i].position.clone();
    saved.y = 0;
    yaw = groups[i].rotation.y;
    captureDesk(i);
    desk.dataset.state = 'opening';
    hits.forEach((b) => (b.hidden = true));
    resetButton.hidden = true;
    back.hidden = false;
    hint.textContent = [
      '点选文章展开阅读　·　左右翻页　·　Esc 合上',
      '相片背面',
      '选择主题翻开手记',
      '点击撕一张，或向上滑动',
      '杯垫上的随机手记',
      '点击花签，再开一次花',
    ][i];
    if (i === 4) shuffle();
    back.focus({ preventScroll: true });
    pose(0);
    draw();
    await animate(920, pose);
    desk.dataset.state = 'open';
    if (i === 0) book.measure();
  }
  async function close() {
    if (!opened()) {
      if (!idle() && desk.dataset.state !== 'closing') queuedClose = true;
      return;
    }
    queuedClose = false;
    desk.dataset.state = 'closing';
    const last = active;
    await animate(710, (t) => pose(1 - t));
    background.hidden = true;
    groups.forEach((g, i) => (g.visible = contacts[i].visible = true));
    floor.visible = true;
    active = -1;
    if (bounds[last].isEmpty()) measureHit(groups[last], last);
    desk.dataset.state = 'idle';
    desk.classList.remove('show-toc', 'single');
    hint.textContent = config.desk.hint;
    hits.forEach((b) => (b.hidden = false));
    resetButton.hidden = false;
    back.hidden = true;
    hits[last].focus({ preventScroll: true });
    canvas.style.filter = '';
    drawDesk();
  }
  async function toBook(index: number, tag = '') {
    if (!opened()) return;
    await close();
    book.prepare(index, tag);
    await open(0);
  }
  work
    .querySelectorAll<HTMLButtonElement>('[data-topic]')
    .forEach((b) => (b.onclick = () => void toBook(0, b.dataset.topic)));
  work
    .querySelectorAll<HTMLButtonElement>('[data-close],[data-back]')
    .forEach((b) => (b.onclick = () => void close()));
  work.addEventListener('click', (e) => {
    if (e.target !== work || !opened()) return;
    if (pickObject(e) < 0) void close();
    else if (active === 3) void peel();
    else if (active === 4) shuffle();
    else if (active === 5) get('[data-bloom]').click();
  });
  async function peel() {
    if (!opened() || active !== 3 || noteItems.length < 2) return;
    desk.dataset.state = 'peeling';
    await animate(840, rig.notes.peel);
    sticky = (sticky + 1) % noteItems.length;
    rig.notes.advance(sticky);
    desk.dataset.state = 'open';
    draw();
  }
  get('[data-peel]').onclick = peel;
  get('[data-note]').onclick = () => {
    if (!useCustomNotes && titles.length) void toBook(sticky);
  };
  get('[data-coffee]').onclick = () => {
    if (titles.length) void toBook(pick);
  };
  get('[data-shuffle]').onclick = shuffle;
  get('[data-bloom]').onclick = async () => {
    if (!opened()) return;
    desk.dataset.state = 'blooming';
    await animate(1150, (t) => rig.bloom(Math.abs(2 * t - 1)));
    desk.dataset.state = 'open';
  };
  get('[data-peel]').hidden = noteItems.length < 2;
  get('[data-note]').hidden = useCustomNotes || !titles.length;
  get('[data-shuffle]').hidden = coasterItems.length < 2;
  get('[data-coffee]').hidden = !titles.length;
  let touchY = 0;
  work.addEventListener('pointerdown', (e) => {
    touchY = e.clientY;
  });
  work.addEventListener('pointerup', (e) => {
    if (touchY - e.clientY > 46) void peel();
  });

  const list = desk.querySelector<HTMLElement>('.reader-list')!;
  const fullText = desk.querySelector<HTMLElement>('.reader-article')!;
  const returnList = get('[data-list]');
  const returnBook = get('[data-return-book]');
  const canonicalLink = desk.querySelector<HTMLAnchorElement>(
    '[data-reader-canonical]',
  )!;
  let lastEntry: HTMLAnchorElement | undefined,
    listOffset = 0,
    readerOrigin: 'mode' | 'book' = 'mode',
    tocObserver: IntersectionObserver | undefined;

  function cleanupTocObserver() {
    tocObserver?.disconnect();
    tocObserver = undefined;
  }

  function backToBook() {
    cleanupTocObserver();
    fullText.replaceChildren();
    fullText.hidden = true;
    canonicalLink.hidden = true;
    returnBook.hidden = true;
    reader.hidden = true;
    reader.classList.remove('is-from-book');
    work.hidden = false;
    resize();
    book.measure();
    const expandBtn = work.querySelector<HTMLButtonElement>(
      '.folio article:not([hidden]) .folio-read-btn',
    );
    (expandBtn ?? back).focus({ preventScroll: true });
  }

  function showList() {
    cleanupTocObserver();
    fullText.replaceChildren();
    fullText.hidden = returnList.hidden = canonicalLink.hidden = true;
    list.hidden = false;
    const hasOpenBook = active === 0 && opened();
    returnBook.hidden = !hasOpenBook;
    resume.hidden = desk.dataset.state === 'reader';
    resume.textContent = hasOpenBook ? '返回书桌' : '← 返回书桌';
    reader.scrollTop = listOffset;
    (lastEntry ?? (hasOpenBook ? returnBook : resume)).focus({
      preventScroll: true,
    });
  }

  function enhanceArticleDom(container: HTMLElement, index: number) {
    container
      .querySelectorAll<HTMLPreElement>('.reader-prose pre')
      .forEach((pre) => {
        if (pre.querySelector('.reader-copy-code')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'reader-copy-code';
        btn.textContent = '复制';
        btn.setAttribute('aria-label', '复制代码');
        btn.onclick = async () => {
          try {
            await navigator.clipboard.writeText(
              pre.querySelector('code')?.textContent ?? pre.textContent ?? '',
            );
            btn.textContent = '已复制';
          } catch {
            btn.textContent = '复制失败';
          }
          setTimeout(() => {
            btn.textContent = '复制';
          }, 2000);
        };
        pre.append(btn);
      });

    const tocLinks = Array.from(
      container.querySelectorAll<HTMLAnchorElement>('[data-toc-target]'),
    );
    if (tocLinks.length) {
      const setActiveSlug = (slug: string) => {
        tocLinks.forEach((a) => {
          const match = a.dataset.tocTarget === slug;
          a.classList.toggle('is-active', match);
          if (match) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      };
      tocLinks.forEach((link) => {
        link.onclick = (e) => {
          const slug = link.dataset.tocTarget!;
          const target = container.querySelector<HTMLElement>(
            `#${CSS.escape(slug)}`,
          );
          if (!target) return;
          e.preventDefault();
          const mobileDetails = link.closest('details');
          if (mobileDetails) mobileDetails.open = false;
          const navH =
            reader.querySelector<HTMLElement>('.reader-toolbar')
              ?.offsetHeight ?? 64;
          const top =
            target.getBoundingClientRect().top -
            reader.getBoundingClientRect().top +
            reader.scrollTop -
            navH -
            18;
          setActiveSlug(slug);
          reader.scrollTo({
            top: Math.max(0, top),
            behavior: motion.matches ? 'auto' : 'smooth',
          });
        };
      });
      const headings = Array.from(
        new Set(tocLinks.map((l) => l.dataset.tocTarget!)),
      )
        .map((slug) =>
          container.querySelector<HTMLElement>(`#${CSS.escape(slug)}`),
        )
        .filter((el): el is HTMLElement => !!el);
      if (headings.length) {
        setActiveSlug(headings[0].id);
        tocObserver = new IntersectionObserver(
          (entries) => {
            const visible = entries
              .filter((entry) => entry.isIntersecting)
              .sort(
                (a, b) =>
                  a.boundingClientRect.top - b.boundingClientRect.top,
              );
            if (visible[0]?.target.id) setActiveSlug(visible[0].target.id);
          },
          {
            root: reader,
            rootMargin: '-76px 0px -68% 0px',
            threshold: 0,
          },
        );
        headings.forEach((h) => tocObserver!.observe(h));
      }
    }

    const filtered = book.getFiltered();
    const sequence =
      readerOrigin === 'book' && filtered.includes(index)
        ? filtered
        : readerTemplates.map((_, idx) => idx);
    const pos = sequence.indexOf(index);
    const prevIdx = pos > 0 ? sequence[pos - 1] : undefined;
    const nextIdx =
      pos >= 0 && pos < sequence.length - 1 ? sequence[pos + 1] : undefined;
    const prevBtn =
      container.querySelector<HTMLButtonElement>('[data-reader-prev]');
    const nextBtn =
      container.querySelector<HTMLButtonElement>('[data-reader-next]');
    if (prevBtn) {
      prevBtn.hidden = prevIdx === undefined;
      if (prevIdx !== undefined) {
        prevBtn.querySelector('strong')!.textContent = titles[prevIdx];
        prevBtn.onclick = () => showArticle(prevIdx, readerOrigin);
      }
    }
    if (nextBtn) {
      nextBtn.hidden = nextIdx === undefined;
      if (nextIdx !== undefined) {
        nextBtn.querySelector('strong')!.textContent = titles[nextIdx];
        nextBtn.onclick = () => showArticle(nextIdx, readerOrigin);
      }
    }
    const adjacentWrap =
      container.querySelector<HTMLElement>('.reader-adjacent');
    if (adjacentWrap)
      adjacentWrap.hidden = prevIdx === undefined && nextIdx === undefined;

    const footBack = container.querySelector<HTMLButtonElement>(
      '[data-reader-back-foot]',
    );
    if (footBack) {
      const fromBook = readerOrigin === 'book' && active === 0;
      footBack.textContent = fromBook ? '← 返回 3D 书本' : '← 返回全部手记';
      footBack.onclick = () => (fromBook ? backToBook() : showList());
    }
  }

  function showArticle(index: number, origin: 'mode' | 'book') {
    const tpl = readerTemplates[index];
    if (!tpl) return;
    cleanupTocObserver();
    readerOrigin = origin;
    if (origin === 'book') book.select(index);
    const clone = tpl.cloneNode(true) as HTMLElement;
    enhanceArticleDom(clone, index);
    fullText.replaceChildren(clone);
    const url = tpl.dataset.url || '';
    canonicalLink.hidden = !url;
    if (url) canonicalLink.href = url;
    list.hidden = true;
    fullText.hidden = false;
    const fromBook = origin === 'book' && active === 0;
    reader.classList.toggle('is-from-book', fromBook);
    returnBook.hidden = !fromBook;
    returnList.hidden = false;
    returnList.textContent = fromBook ? '全部手记' : '← 全部手记';
    resume.hidden = !fromBook;
    resume.textContent = fromBook ? '返回书桌' : '← 返回书桌';
    reader.hidden = false;
    work.hidden = true;
    reader.scrollTop = 0;
    (fromBook ? returnBook : returnList).focus({ preventScroll: true });
  }

  openFromBook = (index: number) => {
    listOffset = 0;
    lastEntry = undefined;
    showArticle(index, 'book');
  };

  reader
    .querySelectorAll<HTMLAnchorElement>('[data-entry]')
    .forEach((entry, index) => {
      entry.onclick = (e) => {
        if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey || e.button !== 0)
          return;
        e.preventDefault();
        listOffset = reader.scrollTop;
        lastEntry = entry;
        showArticle(index, readerOrigin === 'book' && active === 0 ? 'book' : 'mode');
      };
    });
  returnList.onclick = showList;
  returnBook.onclick = backToBook;

  function reading(enabled: boolean) {
    cleanupTocObserver();
    reader.hidden = !enabled;
    work.hidden = enabled;
    if (enabled) {
      readerOrigin = 'mode';
      reader.classList.remove('is-from-book');
      fullText.replaceChildren();
      fullText.hidden = returnList.hidden = returnBook.hidden = canonicalLink.hidden = true;
      list.hidden = false;
      resume.hidden = desk.dataset.state === 'reader';
      resume.textContent = '← 返回书桌';
      resume.focus({ preventScroll: true });
    } else {
      reader.classList.remove('is-from-book');
      resize();
      (active < 0 ? read : back).focus({ preventScroll: true });
    }
  }
  read.onclick = () => reading(true);
  resume.hidden = false;
  resume.onclick = () => {
    const shouldCloseBook = readerOrigin === 'book' && active >= 0 && opened();
    reading(false);
    if (shouldCloseBook) void close();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!reader.hidden) {
        if (!fullText.hidden) {
          if (readerOrigin === 'book' && active === 0) backToBook();
          else showList();
        } else if (readerOrigin === 'book' && active === 0) {
          backToBook();
        } else if (desk.dataset.state !== 'reader') {
          reading(false);
        }
      } else if (!idle()) {
        void close();
      }
    }
    if (
      !work.hidden &&
      opened() &&
      active === 0 &&
      ['ArrowLeft', 'ArrowRight'].includes(e.key)
    ) {
      e.preventDefault();
      book.step(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  function reset() {
    const layout =
      width / height < 1.12
        ? [
            [-1.49, -1.1, 0.08],
            [1.73, -2.66, -0.126],
            [-1.54, 2.73, -0.106],
            [1.66, 0.66, 0.09],
            [1.38, 3.72, -0.32],
            [-1.26, -4.65, 0.13],
          ]
        : [
            [-0.25, 0.25, 0.105],
            [-3.74, -1.38, 0.18],
            [-3.46, 1.81, -0.116],
            [2.92, -1.64, -0.115],
            [2.87, 1.64, 0.32],
            [5.38, 0.02, 0.1],
          ];
    groups.forEach((g, i) => {
      const [x, z, a] = layout[i];
      if (i === active) {
        bounds[i].makeEmpty();
        saved.set(x, 0, z);
        yaw = a;
        return;
      }
      g.position.set(x, 0, z);
      g.rotation.y = a;
      contacts[i].position.set(x + 0.035, 0.001, z + 0.065);
      contacts[i].rotation.y = a;
      const visible = g.visible;
      g.visible = true;
      measureHit(g, i);
      g.visible = visible;
    });
    if (idle()) {
      if (frame) cancelAnimationFrame(frame);
      drawDesk();
    }
  }
  desk.querySelector('[data-reset]')!.addEventListener('click', reset);
  function resize() {
    const changed = width !== desk.clientWidth || height !== desk.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    if (!changed && ratio === renderer.getPixelRatio()) return;
    width = desk.clientWidth;
    height = desk.clientHeight;
    const portrait = width / height < 1.12;
    unit = portrait
      ? Math.min(width / 7, (height - 115) / 11)
      : Math.min(width / 15.5, (height - 94) / 7.36);
    renderer.setDrawingBufferSize(width, height, ratio);
    camera.right = width / 2 / unit;
    camera.left = -camera.right;
    camera.top = height / 2 / unit;
    camera.bottom = -camera.top;
    const z = portrait ? -1.3 : -0.32;
    camera.position.set(0, 17.32, z + 10);
    camera.lookAt(0, 0, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (active >= 0) {
      if (changed) {
        reset();
        captureDesk(active);
      }
      pose(progress);
      draw();
      book.measure();
    } else if (changed) reset();
    else drawDesk();
  }
  // Keep native buttons for focus and keyboard use. A pointer can hit a
  // different mesh through the empty corners of a neighbouring button.
  function setHover(i: number) {
    if (hover === i) return;
    hits[hover]?.classList.remove('is-over');
    hover = i;
    hits[i]?.classList.add('is-over');
    render();
  }
  let drag:
    | {
        id: number;
        index: number;
        start: T.Vector2;
        origin: T.Vector3;
        moved: boolean;
      }
    | undefined;
  function overDesk(e: MouseEvent) {
    return e.target === work || (e.target as Element).closest('.study-hit');
  }
  work.addEventListener('pointerdown', (e) => {
    if (!idle() || !overDesk(e) || !e.isPrimary || e.button !== 0) return;
    const index = pickObject(e);
    if (index < 0) return;
    setHover(index);
    drag = {
      id: e.pointerId,
      index,
      start: pointer(e),
      origin: groups[index].position.clone().setY(0),
      moved: false,
    };
    work.setPointerCapture(e.pointerId);
  });
  work.addEventListener('pointermove', (e) => {
    if (!idle() || !e.isPrimary) return;
    if (!drag) {
      if (e.pointerType !== 'touch') setHover(overDesk(e) ? pickObject(e) : -1);
      return;
    }
    if (e.pointerId !== drag.id) return;
    const delta = pointer(e).sub(drag.start);
    const dx = delta.x * width,
      dy = delta.y * height;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    const { index, origin } = drag;
    const box = bounds[index],
      g = groups[index];
    const center = origin.clone().project(camera);
    const x = clamp(
      ((1 + center.x) * width) / 2 + dx,
      -box.min.x,
      width - box.max.x,
    );
    const top =
      desk.querySelector('.study-bar')!.getBoundingClientRect().bottom -
      work.getBoundingClientRect().top +
      8;
    const y = clamp(
      ((1 - center.y) * height) / 2 + dy,
      top - box.min.y + unit * 0.08,
      height - box.max.y,
    );
    ray.setFromCamera(
      new T.Vector2((2 * x) / width - 1, 1 - (2 * y) / height),
      camera,
    );
    const onDesk = ray.ray.at(
      -ray.ray.origin.y / ray.ray.direction.y,
      new T.Vector3(),
    );
    g.position.x = onDesk.x;
    g.position.z = onDesk.z;
    render();
  });
  work.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { index, moved } = drag;
    drag = undefined;
    if (e.pointerType === 'touch') setHover(-1);
    if (!moved) void open(index);
  });
  work.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) {
      drag = undefined;
      setHover(-1);
    }
  });
  work.addEventListener('pointerleave', () => {
    if (!drag) setHover(-1);
  });
  hits.forEach((hit, i) =>
    hit.addEventListener('click', (e) => {
      if (!e.detail) void open(i);
    }),
  );
  canvas.addEventListener('webglcontextlost', () => {
    desk.dataset.state = 'reader';
    reading(true);
    resume.hidden = true;
  });
  desk.dataset.state = 'idle';
  reader.hidden = true;
  work.hidden = false;
  resize();
  new ResizeObserver(() => {
    if (!work.hidden) resize();
  }).observe(desk);
}
