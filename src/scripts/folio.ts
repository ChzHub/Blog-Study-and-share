import type { models } from './models';

export function bindBook(
  desk: HTMLElement,
  draw: () => void,
  page: ReturnType<typeof models>['page'],
  animate: (ms: number, draw: (t: number) => void) => Promise<void>,
  onExpand: (index: number) => void,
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
    filtered = chapters.map((_, i) => i);
  const titles = articles.map((a) => a.querySelector('h2')!.textContent!);
  const clip = get('.folio');

  function measure() {
    if (!articles.length) {
      number.textContent = '';
      prev.hidden = next.hidden = true;
      return;
    }
    const pos = filtered.indexOf(chapter);
    const total = filtered.length;
    number.textContent =
      pos >= 0 && total > 0
        ? 'P. ' +
          String(pos + 1).padStart(2, '0') +
          ' / ' +
          String(total).padStart(2, '0')
        : '';
    prev.hidden = next.hidden = total === 0;
    prev.disabled = pos <= 0;
    next.disabled = pos < 0 || pos >= total - 1;
    prev.textContent = '← 上一篇';
    next.textContent = '下一篇 →';
  }

  function select(index: number) {
    if (!articles.length || index === undefined || !articles[index]) {
      number.textContent = '';
      prev.hidden = next.hidden = true;
      get('[data-original]').hidden = true;
      return;
    }
    chapter = index;
    articles.forEach((a, i) => (a.hidden = i !== chapter));
    chapters.forEach((b, i) =>
      b.setAttribute('aria-current', String(i === chapter)),
    );
    const original = get('[data-original]');
    original.hidden = false;
    original.setAttribute('href', articles[index].dataset.url!);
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
    const size = [
      clip.clientWidth,
      clip.clientHeight,
      contents.clientWidth,
      devicePixelRatio,
    ].join('/');
    const key = [
      size,
      chapter,
      filtered.join(','),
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

  function begin(index: number, direction: number, corner = 1) {
    if (
      index === undefined ||
      !articles.length ||
      desk.dataset.state !== 'open'
    )
      return;
    const from = chapter;
    desk.classList.remove('show-toc');
    desk.dataset.state = 'turning';
    if (direction < 0) select(index);
    if (!reduced.matches) printLeaf();
    if (direction < 0) select(from);
    let revealed = false;
    function update(progress: number) {
      if (!revealed && direction > 0) {
        select(index);
        revealed = true;
      }
      const phase = direction > 0 ? progress : 1 - progress;
      const masks = page.bend(phase, corner);
      contents.style.opacity = masks
        ? String(Math.max(0, Math.min(1, (0.6 - phase) / 0.23)))
        : '';
      contents.style.clipPath = masks?.[0] ?? '';
      clip.style.clipPath = masks?.[1] ?? '';
    }
    function finish(progress = 0, commit = true) {
      const end = commit ? 1 : 0;
      const duration =
        progress === 0 ? 840 : Math.max(140, 620 * Math.abs(end - progress));
      return animate(duration, (t) => {
        const value = progress + (end - progress) * t;
        update(t === 1 ? end : Math.min(0.9999, Math.max(0.0001, value)));
        if (t === 1) {
          if (commit !== direction > 0) select(commit ? index : from);
          desk.dataset.state = 'open';
        }
      });
    }
    return { update, finish };
  }

  function adjacent(direction: number, corner = 1) {
    const pos = filtered.indexOf(chapter);
    const target = pos >= 0 ? filtered[pos + direction] : undefined;
    if (target !== undefined) return begin(target, direction, corner);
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
        if (!filtered.includes(chapter) && filtered.length)
          void begin(filtered[0], 1)?.finish();
        else measure();
      }),
  );
  chapters.forEach((b, i) => {
    b.onclick = () => {
      if (desk.dataset.state !== 'open') return;
      const isSingle = desk.classList.contains('single');
      if (!isSingle && i === chapter) {
        onExpand(i);
        return;
      }
      if (i === chapter) {
        desk.classList.remove('show-toc');
        return;
      }
      void begin(i, i < chapter ? -1 : 1)?.finish();
    };
  });
  paper
    .querySelectorAll<HTMLButtonElement>('[data-expand]')
    .forEach((btn) => {
      btn.onclick = () => {
        if (desk.dataset.state !== 'open') return;
        onExpand(Number(btn.dataset.expand));
      };
    });
  toc.onclick = () => {
    desk.classList.add('show-toc');
    chapters[chapter]?.focus({ preventScroll: true });
  };

  // Touch swipes or a mouse drag from the outer margin turn between chapter cards.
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
      (e.target as Element).closest('a,button')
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
  return {
    titles,
    measure,
    prepare,
    select,
    step,
    getChapter: () => chapter,
    getFiltered: () => [...filtered],
  };
}
