import rawStudy from './study.json';

export interface ArchiveFeaturedItem {
  title: string;
  subtitle: string;
  url: string;
  showInReader: boolean;
}

export interface StudyConfig {
  desk: {
    brand: string;
    subtitle: string;
    ariaTitle: string;
    hint: string;
    readerEyebrow: string;
    readerTitle: string;
  };
  journal: {
    label: string;
    coverEyebrow: string;
    coverTitle: string;
    coverFooterLeft: string;
    coverFooterRight: string;
    tocEyebrow: string;
    tocTitle: string;
    emptyText: string;
  };
  photo: {
    label: string;
    frontSignature: string;
    frontYear: string;
    imageAlt: string;
    caption: string;
    closeLabel: string;
  };
  archive: {
    label: string;
    diskBadge: string;
    diskTitle: string;
    diskSpec: string;
    diskStamp: string;
    panelEyebrow: string;
    closeLabel: string;
    featured: ArchiveFeaturedItem[];
  };
  note: {
    label: string;
    headerPrefix: string;
    openLabel: string;
    peelLabel: string;
    emptyText: string;
    mode: 'auto' | 'custom';
    customNotes: string[];
  };
  coaster: {
    label: string;
    eyebrow: string;
    emptyText: string;
    openLabel: string;
    shuffleLabel: string;
    customPicks: string[];
  };
  garden: {
    label: string;
    eyebrow: string;
    title: string;
    description: string;
    bloomLabel: string;
  };
}

export const defaultStudyConfig: StudyConfig = {
  desk: {
    brand: 'YUWEN',
    subtitle: '· 数字书房',
    ariaTitle: 'YUWEN 数字书房',
    hint: '拖动整理桌面　·　点击物件探索',
    readerEyebrow: 'YUWEN　 /　 THE JOURNAL',
    readerTitle: '全部技术手记',
  },
  journal: {
    label: '技术手记',
    coverEyebrow: 'T H E   J O U R N A L',
    coverTitle: '技术手记',
    coverFooterLeft: 'YUWEN’S STUDY',
    coverFooterRight: 'VOL. 01',
    tocEyebrow: 'THE JOURNAL　/　目 录',
    tocTitle: '技术手记',
    emptyText: '第一篇手记，正在酝酿。',
  },
  photo: {
    label: '关于我',
    frontSignature: 'Yuwen',
    frontYear: '2026',
    imageAlt: '个人照片',
    caption: '',
    closeLabel: '↶ 翻回正面',
  },
  archive: {
    label: '主题档案',
    diskBadge: 'ARCHIVE',
    diskTitle: '主题档案',
    diskSpec: 'HD  1.44 MB             3.5″',
    diskStamp: 'YUWEN   /   ARCHIVE',
    panelEyebrow: 'ARCHIVE　/　主题档案',
    closeLabel: '合上档案',
    featured: [
      {
        title: '十日终焉',
        subtitle: '全时间线与人物图鉴',
        url: '/ten-days/',
        showInReader: true,
      },
    ],
  },
  note: {
    label: '最近更新',
    headerPrefix: '最近更新',
    openLabel: '打开手记',
    peelLabel: '撕一张 →',
    emptyText: '手记筹备中',
    mode: 'auto',
    customNotes: [],
  },
  coaster: {
    label: '随机一篇',
    eyebrow: '☕　随手一读',
    emptyText: '第一篇手记，正在酝酿',
    openLabel: '翻开书',
    shuffleLabel: '换一篇',
    customPicks: [],
  },
  garden: {
    label: '数字花园',
    eyebrow: 'DIGITAL GARDEN',
    title: '数字花园',
    description: '',
    bloomLabel: '再开一次花 ↻',
  },
};

function cleanText(value: unknown, fallback: string, allowEmpty = false): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed && !allowEmpty) return fallback;
  return trimmed;
}

function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

function isSafeUrl(url: string): boolean {
  if (url.startsWith('/')) return !url.startsWith('//');
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function cleanFeatured(value: unknown): ArchiveFeaturedItem[] {
  if (!Array.isArray(value)) return defaultStudyConfig.archive.featured;
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map((item) => {
      const title = cleanText(item.title, '', true);
      const subtitle = cleanText(item.subtitle, '', true);
      const url = cleanText(item.url, '', true);
      const showInReader = item.showInReader !== false;
      return { title, subtitle, url, showInReader };
    })
    .filter((item) => item.title && item.url && isSafeUrl(item.url));
}

export function normalizeStudyConfig(input: unknown): StudyConfig {
  const src = input && typeof input === 'object' ? (input as Record<string, any>) : {};
  const d = defaultStudyConfig;
  return {
    desk: {
      brand: cleanText(src.desk?.brand, d.desk.brand),
      subtitle: cleanText(src.desk?.subtitle, d.desk.subtitle, true),
      ariaTitle: cleanText(src.desk?.ariaTitle, d.desk.ariaTitle),
      hint: cleanText(src.desk?.hint, d.desk.hint),
      readerEyebrow: cleanText(src.desk?.readerEyebrow, d.desk.readerEyebrow),
      readerTitle: cleanText(src.desk?.readerTitle, d.desk.readerTitle),
    },
    journal: {
      label: cleanText(src.journal?.label, d.journal.label),
      coverEyebrow: cleanText(src.journal?.coverEyebrow, d.journal.coverEyebrow),
      coverTitle: cleanText(src.journal?.coverTitle, d.journal.coverTitle),
      coverFooterLeft: cleanText(src.journal?.coverFooterLeft, d.journal.coverFooterLeft),
      coverFooterRight: cleanText(src.journal?.coverFooterRight, d.journal.coverFooterRight),
      tocEyebrow: cleanText(src.journal?.tocEyebrow, d.journal.tocEyebrow),
      tocTitle: cleanText(src.journal?.tocTitle, d.journal.tocTitle),
      emptyText: cleanText(src.journal?.emptyText, d.journal.emptyText),
    },
    photo: {
      label: cleanText(src.photo?.label, d.photo.label),
      frontSignature: cleanText(src.photo?.frontSignature, d.photo.frontSignature),
      frontYear: cleanText(src.photo?.frontYear, d.photo.frontYear, true),
      imageAlt: cleanText(src.photo?.imageAlt, d.photo.imageAlt),
      caption: cleanText(src.photo?.caption, d.photo.caption, true),
      closeLabel: cleanText(src.photo?.closeLabel, d.photo.closeLabel),
    },
    archive: {
      label: cleanText(src.archive?.label, d.archive.label),
      diskBadge: cleanText(src.archive?.diskBadge, d.archive.diskBadge),
      diskTitle: cleanText(src.archive?.diskTitle, d.archive.diskTitle),
      diskSpec: cleanText(src.archive?.diskSpec, d.archive.diskSpec),
      diskStamp: cleanText(src.archive?.diskStamp, d.archive.diskStamp),
      panelEyebrow: cleanText(src.archive?.panelEyebrow, d.archive.panelEyebrow),
      closeLabel: cleanText(src.archive?.closeLabel, d.archive.closeLabel),
      featured: cleanFeatured(src.archive?.featured),
    },
    note: {
      label: cleanText(src.note?.label, d.note.label),
      headerPrefix: cleanText(src.note?.headerPrefix, d.note.headerPrefix),
      openLabel: cleanText(src.note?.openLabel, d.note.openLabel),
      peelLabel: cleanText(src.note?.peelLabel, d.note.peelLabel),
      emptyText: cleanText(src.note?.emptyText, d.note.emptyText),
      mode: src.note?.mode === 'custom' ? 'custom' : 'auto',
      customNotes: cleanList(src.note?.customNotes),
    },
    coaster: {
      label: cleanText(src.coaster?.label, d.coaster.label),
      eyebrow: cleanText(src.coaster?.eyebrow, d.coaster.eyebrow),
      emptyText: cleanText(src.coaster?.emptyText, d.coaster.emptyText),
      openLabel: cleanText(src.coaster?.openLabel, d.coaster.openLabel),
      shuffleLabel: cleanText(src.coaster?.shuffleLabel, d.coaster.shuffleLabel),
      customPicks: cleanList(src.coaster?.customPicks),
    },
    garden: {
      label: cleanText(src.garden?.label, d.garden.label),
      eyebrow: cleanText(src.garden?.eyebrow, d.garden.eyebrow),
      title: cleanText(src.garden?.title, d.garden.title),
      description: cleanText(src.garden?.description, d.garden.description, true),
      bloomLabel: cleanText(src.garden?.bloomLabel, d.garden.bloomLabel),
    },
  };
}

export const studyConfig: StudyConfig = normalizeStudyConfig(rawStudy);
