import type { models } from './models';

export function bindBook(
  desk: HTMLElement,
  draw: () => void,
  page: ReturnType<typeof models>['page'],
  animate: (ms: number, draw: (t: number) => void) => Promise<void>,
) {
  const get = (selector: string) => desk.querySelector<HTMLElement>(selector)!;
  const chapters = Array.from(
    desk.querySelectorAll<HTMLButtonElement>('[data-chapter]'),
  );
  const categories = Array.from(
    desk.querySelectorAll<HTMLButtonElement>('[data-category]'),
  );
  const paper = get('.paper-text');
  const articles = Array.from(paper.querySelectorAll<HTMLElement>('article'));
  const number = get('[data-number]');
  const prev = get('[data-prev]') as HTMLButtonElement,
    next = get('[data-next]') as HTMLButtonElement;
  const toc = get('[data-toc]');
  let chapter = 0,
    column = 0,
    count = 1,
    filtered = chapters.map((_, i) => i);
  const titles = articles.map((a) => a.querySelector('h2')!.textContent!);
  const clip = get('.folio');
  function measure() {
    if (!articles.length || !paper.clientWidth) return;
    const article = articles[chapter];
    const width = paper.clientWidth;
    count = Math.max(1, Math.round((article.scrollWidth + 24) / (width + 24)));
    column = Math.min(count - 1, column);
    article.style.transform = 'translateX(' + -column * (width + 24) + 'px)';
    number.textContent =
      'P. ' + String(column + 1).padStart(2, '0') + ' / ' + count;
    const index = filtered.indexOf(chapter);
    prev.disabled = column === 0 && index === 0;
    next.disabled = column === count - 1 && index === filtered.length - 1;
    prev.textContent = column === 0 ? '← 上一篇' : '← 上一页';
    next.textContent = column === count - 1 ? '下一篇 →' : '下一页 →';
  }
  function select(index: number, n = 0) {
    if (!articles.length) {
      prev.hidden = next.hidden = true;
      return;
    }
    chapter = index;
    column = n;
    articles.forEach((a, i) => (a.hidden = i !== chapter));
    chapters.forEach((b, i) =>
      b.setAttribute('aria-current', String(i === chapter)),
    );
    get('[data-original]').hidden = false;
    get('[data-original]').setAttribute('href', articles[index].dataset.url!);
    measure();
  }
  function filter(tag: string) {
    filtered = [];
    chapters.forEach((b, i) => {
      b.hidden = !!tag && !JSON.parse(b.dataset.tags!).includes(tag);
      if (!b.hidden) filtered.push(i);
    });
    categories.forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.category === tag)),
    );
  }
  function prepare(index: number, tag = '') {
    filter(tag);
    select(tag ? filtered[0] : index);
    desk.classList.remove('show-toc');
  }
  const contents = get('.contents');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const categoryList = get('.categories'),
    chapterList = get('.chapters');
  let printedPage = '',
    printedIndex = '';
  function printLeaf() {
    // Reversing the last turn uses exactly the same two sides. Invalidate
    // the index independently when a filter or scroll position changes.
    const size = [
      clip.clientWidth,
      clip.clientHeight,
      contents.clientWidth,
      devicePixelRatio,
    ].join('/');
    const key = [
      size,
      chapter,
      column,
      count,
      prev.disabled,
      next.disabled,
    ].join('/');
    const indexKey = [
      size,
      chapter,
      filtered.join(','),
      categoryList.scrollTop,
      chapterList.scrollTop,
      categories.findIndex((b) => b.getAttribute('aria-pressed') === 'true'),
    ].join('/');
    if (printedPage !== key) page.printSide(clip, false);
    if (printedIndex !== indexKey) page.printSide(contents, true);
    printedPage = key;
    printedIndex = indexKey;
  }
  function begin(index: number, n: number, direction: number, corner = 1) {
    if (
      index === undefined ||
      !articles.length ||
      desk.dataset.state !== 'open'
    )
      return;
    const from = chapter,
      previous = column;
    desk.classList.remove('show-toc');
    desk.dataset.state = 'turning';
    // The right-hand face travels with the physical leaf. Underneath it
    // the next page is already in place, even when the turn is reversed.
    if (direction < 0) select(index, n);
    if (!reduced.matches) printLeaf();
    if (direction < 0) select(from, previous);
    let revealed = false;
    function update(progress: number) {
      if (!revealed && direction > 0) {
        select(index, n);
        revealed = true;
      }
      const phase = direction > 0 ? progress : 1 - progress;
      const masks = page.bend(phase, corner);
      // Ease the stationary index out under the verso, so the two sets
      // of chapter labels never appear side by side at the moving edge.
      contents.style.opacity = masks
        ? String(Math.max(0, Math.min(1, (0.6 - phase) / 0.23)))
        : '';
      contents.style.clipPath = masks?.[0] ?? '';
      clip.style.clipPath = masks?.[1] ?? '';
    }
    function finish(progress = 0, commit = true) {
      const end = commit ? 1 : 0;
      const duration =
        progress === 0 ? 880 : Math.max(140, 650 * Math.abs(end - progress));
      return animate(duration, (t) => {
        const value = progress + (end - progress) * t;
        // Keep the starting side covered on the very first animation frame.
        update(t === 1 ? end : Math.min(0.9999, Math.max(0.0001, value)));
        if (t === 1) {
          if (commit !== direction > 0)
            select(commit ? index : from, commit ? n : previous);
          desk.dataset.state = 'open';
        }
      });
    }
    return { update, finish };
  }
  function adjacent(direction: number, corner = 1) {
    const n = column + direction;
    if (n >= 0 && n < count) return begin(chapter, n, direction, corner);
    const target = filtered[filtered.indexOf(chapter) + direction];
    if (target !== undefined) return begin(target, 0, direction, corner);
  }
  function step(direction: number) {
    void adjacent(direction)?.finish();
  }
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  categories.forEach(
    (b) =>
      (b.onclick = () => {
        if (desk.dataset.state !== 'open') return;
        filter(b.dataset.category!);
        if (!filtered.includes(chapter))
          void begin(filtered[0], 0, 1)?.finish();
      }),
  );
  chapters.forEach(
    (b, i) =>
      (b.onclick = () => void begin(i, 0, i < chapter ? -1 : 1)?.finish()),
  );
  toc.onclick = () => {
    desk.classList.add('show-toc');
    chapters[chapter]?.focus({ preventScroll: true });
  };
  // Touch swipes or a mouse drag from the outer margin can be reversed
  // until release. Leave ordinary mouse text selection alone.
  let drag:
    | {
        id: number;
        x: number;
        y: number;
        direction: number;
        progress: number;
        turn?: ReturnType<typeof begin>;
      }
    | undefined;
  paper.addEventListener('pointerdown', (e) => {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      desk.dataset.state !== 'open' ||
      (e.target as Element).closest('a')
    )
      return;
    const r = paper.getBoundingClientRect();
    if (
      e.pointerType === 'mouse' &&
      Math.abs(e.clientX - r.left - r.width / 2) < r.width * 0.3
    )
      return;
    if (e.pointerType === 'mouse') e.preventDefault();
    paper.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      direction: 0,
      progress: 0,
    };
  });
  paper.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = drag.x - e.clientX;
    if (!drag.direction) {
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(drag.y - e.clientY))
        return;
      drag.direction = Math.sign(dx);
      const r = paper.getBoundingClientRect();
      drag.turn = adjacent(
        drag.direction,
        drag.y < r.top + r.height / 2 ? -1 : 1,
      );
    }
    if (!drag.turn) return;
    const distance = Math.max(
      0,
      Math.min(1.99, (dx * drag.direction) / (clip.clientWidth * 1.1)),
    );
    // Invert the projected arc so the outer edge tracks the pointer.
    drag.progress = Math.max(0.0001, Math.acos(1 - distance) / Math.PI);
    if (!reduced.matches) {
      drag.turn.update(drag.progress);
      draw();
    }
  });
  function release(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const { turn, progress, direction, x } = drag;
    drag = undefined;
    const commit =
      e.type === 'pointerup' &&
      (x - e.clientX) * direction >= Math.min(65, paper.clientWidth * 0.21);
    void turn?.finish(progress, commit);
  }
  paper.addEventListener('pointerup', release);
  paper.addEventListener('pointercancel', release);
  paper.addEventListener('lostpointercapture', release);
  new ResizeObserver(measure).observe(paper);
  prepare(0);
  return { titles, measure, prepare, step };
}
