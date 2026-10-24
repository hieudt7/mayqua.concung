import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ReviewPage from './ReviewPage';
import { buildRows, toCsv, toDecisionJson } from './reviewRows';

const POEMS = buildRows().filter((r) => r.dataset === 'poem');
const P = POEMS.length;
const STORIES = buildRows().filter((r) => r.dataset === 'story');
const N = STORIES.length;
const STORIES_3_5 = STORIES.filter((r) => r.ageFit === '3-5').length;
const STORIES_EXCLUDE = STORIES.filter((r) => r.recommendation === 'exclude').length;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const progress = () => screen.getByTestId('progress').textContent ?? '';

describe('ReviewPage', () => {
  it('splits the data into a knowledge tab and a story tab, nothing reviewed yet', () => {
    render(<ReviewPage />);
    const rows = buildRows();
    expect(rows).toHaveLength(235 + N + P);
    expect(screen.getByRole('tab', { name: `Thơ & đồng dao (0/${P})` }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByRole('tab', { name: 'Kiến thức (0/235)' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: `Truyện (0/${N})` }).getAttribute('aria-selected')).toBe('false');
    expect(progress()).toContain('Tab Kiến thức');
    expect(progress()).toContain('0/235');
    fireEvent.click(screen.getByRole('tab', { name: `Truyện (0/${N})` }));
    expect(progress()).toContain('Tab Truyện');
    expect(progress()).toContain(`0/${N}`);
  });

  it('counts an entry as done once science and language are both chosen, and remembers it', () => {
    const first = render(<ReviewPage />);
    const card = screen.getAllByRole('article')[0];
    fireEvent.click(within(within(card).getByRole('group', { name: 'Khoa học' })).getByText('OK'));
    expect(progress()).toContain('0/235'); // language still missing
    fireEvent.click(within(within(card).getByRole('group', { name: 'Ngôn ngữ' })).getByText('OK'));
    expect(progress()).toContain('1/235');
    first.unmount();
    render(<ReviewPage />);
    expect(progress()).toContain('1/235');
    expect(screen.getByRole('tab', { name: 'Kiến thức (1/235)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: `Truyện (0/${N})` })).toBeTruthy();
  });

  it('filters by dataset and keeps edits to the answer apart from the original', () => {
    render(<ReviewPage />);
    fireEvent.change(screen.getByLabelText('Bộ'), { target: { value: 'world' } });
    expect(progress()).toContain(`đang hiện ${buildRows().filter((r) => r.dataset === 'world').length}`);
    const card = screen.getAllByRole('article')[0];
    const box = within(card).getByRole('textbox', { name: /Đáp án/ });
    fireEvent.change(box, { target: { value: 'Đáp án đã sửa' } });
    expect(within(card).getByText('Hoàn lại bản gốc')).toBeTruthy();
    fireEvent.click(within(card).getByText('Hoàn lại bản gốc'));
    expect((within(card).getByRole('textbox', { name: /Đáp án/ }) as HTMLTextAreaElement).value).not.toBe('Đáp án đã sửa');
  });
});

describe('ReviewPage with stories', () => {
  it('shows the story fields and filters stories by age', () => {
    render(<ReviewPage />);
    expect(screen.queryByLabelText('Đề xuất')).toBeNull(); // only on the story tab
    fireEvent.click(screen.getByRole('tab', { name: `Truyện (0/${N})` }));
    expect(screen.queryByLabelText('Bộ')).toBeNull(); // dataset choice only on the knowledge tab
    expect(progress()).toContain(`đang hiện ${N}`);
    const card = screen.getAllByRole('article')[0];
    expect(within(card).getByText(/Cốt truyện:/)).toBeTruthy();
    expect(within(card).getByText(/Gợi ý kể nhẹ:/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Độ tuổi'), { target: { value: '3-5' } });
    expect(progress()).toContain(`đang hiện ${STORIES_3_5}`);
  });
});

describe('ReviewPage poems tab', () => {
  it('shows folk rhymes with their text and authored poems without it', () => {
    render(<ReviewPage />);
    fireEvent.click(screen.getByRole('tab', { name: `Thơ & đồng dao (0/${P})` }));
    expect(progress()).toContain(`đang hiện ${P}`);
    expect(screen.queryByLabelText('Độ tuổi')).toBeNull();
    expect(screen.queryByLabelText('Bộ')).toBeNull();
    expect(screen.queryByLabelText('Đề xuất')).toBeNull();
    fireEvent.change(screen.getByLabelText('Chủ đề'), { target: { value: 'thơ' } });
    expect(progress()).toContain('đang hiện 12');
    const poem = screen.getAllByRole('article')[0];
    expect(within(poem).getByText(/có tác giả, chưa lưu lời/)).toBeTruthy();
    expect(within(poem).getByText(/Quyền sử dụng:/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Chủ đề'), { target: { value: 'đồng dao' } });
    expect(progress()).toContain('đang hiện 27');
    fireEvent.change(screen.getByLabelText('Chủ đề'), { target: { value: 'truyện ngắn' } });
    expect(progress()).toContain('đang hiện 17');
  });
});

describe('ReviewPage suggestions', () => {
  it('lists the stories we suggest to exclude', () => {
    render(<ReviewPage />);
    fireEvent.click(screen.getByRole('tab', { name: `Truyện (0/${N})` }));
    fireEvent.change(screen.getByLabelText('Đề xuất'), { target: { value: 'exclude' } });
    expect(progress()).toContain(`đang hiện ${STORIES_EXCLUDE}`);
    expect(within(screen.getAllByRole('article')[0]).getByText(/Đề xuất của chúng tôi:/)).toBeTruthy();
  });
});

describe('export', () => {
  const rows = buildRows().slice(0, 2);
  it('escapes quotes in CSV and keeps one line per entry', () => {
    const csv = toCsv(rows, { [rows[0].key]: { science: 'edit', comment: 'có "dấu ngoặc"' } });
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('""dấu ngoặc""');
    expect(csv.split('\r\n')).toHaveLength(rows.length + 1);
  });
  it('exports only entries that have a decision', () => {
    const json = JSON.parse(toDecisionJson(rows, { [rows[1].key]: { language: 'ok' } }));
    expect(json.decisions).toEqual([{ dataset: rows[1].dataset, id: rows[1].id, language: 'ok' }]);
  });
});
