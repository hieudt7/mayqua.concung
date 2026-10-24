import book from './whyKids.json';
import world from './whyKidsWorld.json';
import stories from '@/features/stories/data/folkTalesVi.json';
import poems from '@/features/poems/data/poemsVi.json';

export type Verdict = 'ok' | 'edit' | 'drop';
export interface Decision {
  science?: Verdict;
  language?: Verdict;
  /** Reviewer's replacement for the answer; absent when the answer is kept as written. */
  answer?: string;
  comment?: string;
}
export interface ReviewRow {
  key: string;
  dataset: 'book' | 'world' | 'story' | 'poem';
  id: string;
  topic: string;
  ageFit: string;
  question: string;
  variants: string[];
  answer: string;
  source: string;
  credit: string;
  note: string;
  /** Stories only: what we suggest doing with the entry; empty for the Q&A datasets. */
  recommendation: string;
  /** Extra labelled lines shown under the answer (stories: plot beats, moral, characters...). */
  extra: { label: string; value: string }[];
}

export const RECOMMENDATION_LABEL = { exclude: 'Đề xuất loại khỏi bộ', rewrite: 'Giữ nhưng phải đổi tên hoặc kể lại', 'keep-older': 'Giữ cho bé lớn hơn', keep: 'Giữ', verify: 'Cần xác minh nguồn gốc' } as const;

export const DATASET_LABEL = { book: 'Sách Con người', world: 'Thế giới quanh bé', story: 'Truyện cổ tích', poem: 'Thơ và đồng dao' } as const;

export function buildRows(): ReviewRow[] {
  const fromBook = book.entries.map((e) => ({
    key: `book:${e.id}`,
    dataset: 'book' as const,
    id: e.id,
    topic: e.topic,
    ageFit: e.ageFit,
    question: e.question,
    variants: e.variants,
    answer: e.answer,
    source: `Ảnh scan ${e.sourceScan}`,
    credit: 'Sách 10 vạn câu hỏi vì sao (Con người)',
    note: 'note' in e ? String(e.note) : '',
    recommendation: '',
    extra: [],
  }));
  const fromWorld = world.entries.map((e) => ({
    key: `world:${e.id}`,
    dataset: 'world' as const,
    id: e.id,
    topic: e.topic,
    ageFit: 'all',
    question: e.question,
    variants: e.variants,
    answer: e.answer ?? '',
    source: (e.sourceChecked ?? []).join(' ; '),
    credit: e.credit ?? '',
    note: 'note' in e && e.note ? String(e.note) : '',
    recommendation: '',
    extra: [],
  }));
  const fromStories = stories.entries.map((e) => ({
    key: `story:${e.id}`,
    dataset: 'story' as const,
    id: e.id,
    topic: e.category,
    ageFit: e.ageFit,
    question: e.title,
    variants: e.altTitles,
    answer: e.summary,
    source: e.sourceChecked.join(' ; '),
    credit: e.credit,
    note: e.note ?? '',
    recommendation: e.recommendation,
    extra: [
      { label: 'Đề xuất của chúng tôi', value: `${RECOMMENDATION_LABEL[e.recommendation as keyof typeof RECOMMENDATION_LABEL]}${e.recommendationReason ? `: ${e.recommendationReason}` : ''}` },
      { label: 'Cốt truyện', value: e.beats.map((b, i) => `${i + 1}. ${b}`).join('  ') },
      { label: 'Nhân vật', value: e.characters.map((c) => `${c.name} (${c.role})`).join(', ') },
      { label: 'Bài học', value: e.moral },
      { label: 'Giá trị / mô-típ', value: [...e.values, ...e.motifs].join(', ') },
      { label: 'Nơi / dân tộc', value: e.region ?? '—' },
      { label: 'Độ tuổi', value: `${e.ageFit} (${e.ageReason}) · dùng cho bé 3-5: ${e.useFor3to5}` },
      { label: 'Cờ nội dung', value: e.contentFlags.length ? e.contentFlags.join(', ') : 'không' },
      { label: 'Gợi ý kể nhẹ', value: e.kidAdaptHint },
      { label: 'Dị bản', value: e.variants ? String(e.variants) : '—' },
      {
        label: 'Đối chiếu nguồn mới',
        value: 'verifiedAgainst' in e && e.verifiedAgainst ? e.verifiedAgainst.map((v) => `${v.site}: ${v.readable ? ({ yes: 'khớp', partial: 'khớp một phần', no: 'khác' } as Record<string, string>)[v.matches] ?? v.matches : 'không đọc được'}`).join(' · ') : '—',
      },
    ],
  }));
  const fromPoems = poems.entries.map((e) => ({
    key: `poem:${e.id}`,
    dataset: 'poem' as const,
    id: e.id,
    topic: e.type,
    ageFit: e.ageFit,
    question: e.title,
    variants: e.themes,
    // authored poems have no stored text (no licence yet): the review shows our own description instead
    answer: e.text ? e.text.join('\n') : (e.descriptionOwnWords ?? ''),
    source: `${e.source.file} · trang sách ${e.source.bookPage} (trang PDF ${e.source.pdfPage})`,
    credit: 'author' in e && e.author ? `${e.author} (có tác giả, chưa lưu lời)` : 'Dân gian (sách biên soạn Hải Minh, NXB Phụ Nữ)',
    note: 'note' in e && e.note ? String(e.note) : '',
    recommendation: '',
    extra: [
      { label: 'Loại', value: e.type },
      { label: 'Tác giả', value: 'author' in e && e.author ? e.author : 'Dân gian' },
      { label: 'Chủ đề', value: e.themes.join(', ') },
      { label: 'Cờ nội dung', value: e.contentFlags.length ? e.contentFlags.join(', ') : 'không' },
      { label: 'Cách chơi', value: 'playHint' in e && e.playHint ? e.playHint : '—' },
      { label: 'Quyền sử dụng', value: e.rights.note },
      ...('textVerified' in e && e.textVerified ? [{ label: 'Đối chiếu lời', value: e.textVerified }] : []),
    ],
  }));
  const fromShortStories = poems.shortStories.map((e) => ({
    key: `poem:story-${e.id}`,
    dataset: 'poem' as const,
    id: `story-${e.id}`,
    topic: e.type,
    ageFit: '3-5',
    question: e.title,
    variants: [e.credit],
    answer: e.summaryOwnWords,
    source: `${poems.entries[0].source.file} · trang sách ${e.bookPage} (trang PDF ${e.pdfPage})`,
    credit: e.credit,
    note: e.note,
    recommendation: '',
    extra: [
      { label: 'Loại', value: 'Truyện ngắn trong sách (chỉ lưu tóm tắt bằng lời riêng, chưa lưu lời truyện)' },
      { label: 'Nguồn truyện ghi trong sách', value: e.credit },
    ],
  }));
  return [...fromBook, ...fromWorld, ...fromStories, ...fromPoems, ...fromShortStories];
}

export const isReviewed = (d?: Decision) => !!d?.science && !!d?.language;
export const needsWork = (d?: Decision) => d?.science === 'edit' || d?.science === 'drop' || d?.language === 'edit' || d?.language === 'drop';

const csvCell = (s: string) => `"${s.replaceAll('"', '""')}"`;

/** One line per entry, in the same column order as docs/why-kids-review.csv so the two can be diffed. */
export function toCsv(rows: ReviewRow[], decisions: Record<string, Decision>): string {
  const head = ['Bộ', 'id', 'Chủ đề', 'Câu hỏi / tên truyện', 'Đáp án / tóm tắt gốc', 'Duyệt khoa học', 'Duyệt ngôn ngữ', 'Đáp án / tóm tắt sửa', 'Ý kiến'];
  const lines = rows.map((r) => {
    const d = decisions[r.key] ?? {};
    return [DATASET_LABEL[r.dataset], r.id, r.topic, r.question, r.answer, d.science ?? '', d.language ?? '', d.answer ?? '', d.comment ?? ''].map(csvCell).join(',');
  });
  return `﻿${[head.map(csvCell).join(','), ...lines].join('\r\n')}`;
}

/** Decisions only (no dataset text) plus the ids, so an import step can apply them to the JSON files. */
export function toDecisionJson(rows: ReviewRow[], decisions: Record<string, Decision>): string {
  const out = rows
    .filter((r) => decisions[r.key] && (decisions[r.key].science || decisions[r.key].language || decisions[r.key].answer || decisions[r.key].comment))
    .map((r) => ({ dataset: r.dataset, id: r.id, ...decisions[r.key] }));
  return JSON.stringify({ exportedAt: new Date().toISOString(), decisions: out }, null, 1);
}
