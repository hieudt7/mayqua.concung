import { useEffect, useMemo, useState } from 'react';
import { buildRows, DATASET_LABEL, RECOMMENDATION_LABEL, isReviewed, needsWork, toCsv, toDecisionJson, type Decision, type ReviewRow, type Verdict } from './reviewRows';

const STORE = 'kd.why.review.v1';
const PAGE = 25;
type Tab = 'knowledge' | 'story' | 'poem';
const TABS: { id: Tab; label: string }[] = [
  { id: 'knowledge', label: 'Kiến thức' },
  { id: 'story', label: 'Truyện' },
  { id: 'poem', label: 'Thơ & đồng dao' },
];
const ANSWER_LABEL = { book: 'Đáp án', world: 'Đáp án', story: 'Tóm tắt', poem: 'Lời bài (đồng dao) hoặc mô tả (thơ có tác giả)' } as const;
const VARIANT_LABEL = { book: 'Bé hay hỏi:', world: 'Bé hay hỏi:', story: 'Tên khác:', poem: 'Chủ đề:' } as const;
const inTab = (r: ReviewRow, tab: Tab) => (tab === 'story' ? r.dataset === 'story' : tab === 'poem' ? r.dataset === 'poem' : r.dataset === 'book' || r.dataset === 'world');
const VERDICTS: { v: Verdict; label: string }[] = [
  { v: 'ok', label: 'OK' },
  { v: 'edit', label: 'Sửa' },
  { v: 'drop', label: 'Bỏ' },
];

function load(): Record<string, Decision> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, Decision>;
  } catch {
    return {};
  }
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const box = { border: '2px solid var(--lilac, #c9b6e4)', borderRadius: 12, padding: '6px 10px', font: 'inherit', background: '#fff', color: 'inherit' } as const;

function Verdicts({ label, value, onPick }: { label: string; value?: Verdict; onPick: (v: Verdict) => void }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <span style={{ fontWeight: 700, minWidth: 96 }}>{label}</span>
      {VERDICTS.map(({ v, label: text }) => (
        <button key={v} type="button" aria-pressed={value === v} className={`btn chip ${value === v ? (v === 'ok' ? 'mint' : v === 'edit' ? 'sun' : 'lilac') : 'ghost'}`} style={{ minHeight: 40, fontSize: 16 }} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** Development-only: review every dataset entry in one pass (route /dev/why-review). Decisions stay in this browser (localStorage) until exported. */
export default function ReviewPage() {
  const rows = useMemo(buildRows, []);
  const [decisions, setDecisions] = useState<Record<string, Decision>>(load);
  const [tab, setTab] = useState<Tab>('knowledge');
  const [dataset, setDataset] = useState('');
  const [topic, setTopic] = useState('');
  const [age, setAge] = useState('');
  const [status, setStatus] = useState('');
  const [suggest, setSuggest] = useState('');
  const [withNote, setWithNote] = useState(false);
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(decisions));
    } catch {
      /* private mode or quota: decisions stay in memory, export still works */
    }
  }, [decisions]);

  const tabRows = useMemo(() => rows.filter((r) => inTab(r, tab)), [rows, tab]);
  const topics = useMemo(() => [...new Set(tabRows.map((r) => r.topic))].sort(), [tabRows]);
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tabRows.filter((r) => {
      const d = decisions[r.key];
      if (dataset && r.dataset !== dataset) return false;
      if (topic && r.topic !== topic) return false;
      if (age && r.ageFit !== age) return false;
      if (suggest && r.recommendation !== suggest) return false;
      if (withNote && !r.note) return false;
      if (status === 'todo' && isReviewed(d)) return false;
      if (status === 'done' && !isReviewed(d)) return false;
      if (status === 'work' && !needsWork(d)) return false;
      return !needle || `${r.id} ${r.question} ${r.variants.join(' ')} ${r.answer}`.toLowerCase().includes(needle);
    });
  }, [tabRows, decisions, dataset, topic, age, status, suggest, withNote, q]);

  const done = tabRows.filter((r) => isReviewed(decisions[r.key])).length;
  const work = tabRows.filter((r) => needsWork(decisions[r.key])).length;
  const tabStats = (t: Tab) => {
    const list = rows.filter((r) => inTab(r, t));
    return { total: list.length, done: list.filter((r) => isReviewed(decisions[r.key])).length };
  };
  const patch = (key: string, p: Partial<Decision>) => setDecisions((all) => ({ ...all, [key]: { ...all[key], ...p } }));
  const resetFilters = () => {
    setDataset('');
    setTopic('');
    setAge('');
    setStatus('');
    setSuggest('');
    setWithNote(false);
    setQ('');
    setShown(PAGE);
  };
  const switchTab = (t: Tab) => {
    setTab(t);
    resetFilters();
  };
  const onFilter = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setShown(PAGE);
  };

  return (
    <main style={{ height: '100%', overflow: 'auto', userSelect: 'text', WebkitUserSelect: 'text', padding: 'clamp(12px, 3vw, 28px)', background: 'var(--cream, #fff8f0)' }}>
      <div style={{ maxWidth: 980, margin: '0 auto', display: 'grid', gap: 14 }}>
        <header className="card" style={{ display: 'grid', gap: 10 }}>
          <h1 style={{ fontSize: 'clamp(22px, 5vw, 30px)', margin: 0 }}>Duyệt hỏi–đáp “vì sao”, truyện cổ tích, thơ và đồng dao</h1>
          <p style={{ margin: 0 }} role="status" data-testid="progress">
            Tab {TABS.find((t) => t.id === tab)?.label}: đã duyệt xong <strong>{done}</strong>/{tabRows.length} · cần sửa hoặc bỏ <strong>{work}</strong> · đang hiện {visible.length}
          </p>
          <p style={{ margin: 0, fontSize: 15 }}>Một mục tính là “xong” khi đã chọn cả duyệt khoa học và duyệt ngôn ngữ. Kết quả lưu trong trình duyệt này; bấm tải về để gửi lại.</p>
          <div className="row-wrap" style={{ justifyContent: 'flex-start', gap: 8 }}>
            <button type="button" className="btn chip sky" onClick={() => download('why-kids-review-decisions.json', toDecisionJson(rows, decisions), 'application/json')}>Tải JSON quyết định</button>
            <button type="button" className="btn chip sky" onClick={() => download('why-kids-review.csv', toCsv(rows, decisions), 'text/csv;charset=utf-8')}>Tải CSV</button>
            <button
              type="button"
              className="btn chip ghost"
              onClick={() => {
                if (window.confirm('Xóa toàn bộ quyết định đã chọn trên trình duyệt này?')) setDecisions({});
              }}
            >
              Xóa hết quyết định
            </button>
          </div>
        </header>

        <div role="tablist" aria-label="Loại dữ liệu" className="row-wrap" style={{ justifyContent: 'flex-start', gap: 8 }}>
          {TABS.map((t) => {
            const { total, done: d } = tabStats(t.id);
            return (
              <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="review-panel" className={`btn ${tab === t.id ? 'lilac' : 'ghost'}`} style={{ minHeight: 48, fontSize: 20 }} onClick={() => switchTab(t.id)}>
                {t.label} ({d}/{total})
              </button>
            );
          })}
        </div>

        <section aria-label="Bộ lọc" className="card" style={{ display: 'grid', gap: 8 }}>
          <div className="row-wrap" style={{ justifyContent: 'flex-start', gap: 8 }}>
            {tab === 'knowledge' && (
              <label>
                Bộ{' '}
                <select style={box} value={dataset} onChange={onFilter(setDataset)}>
                  <option value="">Tất cả</option>
                  <option value="book">{DATASET_LABEL.book}</option>
                  <option value="world">{DATASET_LABEL.world}</option>
                </select>
              </label>
            )}
            <label>
              Chủ đề{' '}
              <select style={box} value={topic} onChange={onFilter(setTopic)}>
                <option value="">Tất cả</option>
                {topics.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            {tab !== 'poem' && (
            <label>
              Độ tuổi{' '}
              <select style={box} value={age} onChange={onFilter(setAge)}>
                <option value="">Tất cả</option>
                {tab === 'knowledge' ? (
                  <>
                    <option value="all">Mọi bé</option>
                    <option value="older">Bé lớn hơn</option>
                  </>
                ) : (
                  <>
                    <option value="3-5">3-5 tuổi</option>
                    <option value="5-7">5-7 tuổi</option>
                    <option value="7+">7+ tuổi</option>
                  </>
                )}
              </select>
            </label>
            )}
            <label>
              Trạng thái{' '}
              <select style={box} value={status} onChange={onFilter(setStatus)}>
                <option value="">Tất cả</option>
                <option value="todo">Chưa xong</option>
                <option value="done">Đã xong</option>
                <option value="work">Cần sửa/bỏ</option>
              </select>
            </label>
            {tab === 'story' && (
              <label>
                Đề xuất{' '}
                <select style={box} value={suggest} onChange={onFilter(setSuggest)}>
                  <option value="">Tất cả</option>
                  <option value="exclude">{RECOMMENDATION_LABEL.exclude}</option>
                  <option value="rewrite">{RECOMMENDATION_LABEL.rewrite}</option>
                  <option value="keep-older">{RECOMMENDATION_LABEL['keep-older']}</option>
                  <option value="keep">{RECOMMENDATION_LABEL.keep}</option>
                  <option value="verify">{RECOMMENDATION_LABEL.verify}</option>
                </select>
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={withNote}
                onChange={(e) => {
                  setWithNote(e.target.checked);
                  setShown(PAGE);
                }}
              />{' '}
              Chỉ mục có ghi chú
            </label>
          </div>
          <div className="row-wrap" style={{ justifyContent: 'flex-start', gap: 8 }}>
            <input aria-label="Tìm kiếm" placeholder="Tìm trong câu hỏi, đáp án, tên truyện, tên bài, id…" style={{ ...box, flex: '1 1 260px' }} value={q} onChange={onFilter(setQ)} />
            <button type="button" className="btn chip ghost" onClick={resetFilters}>Bỏ lọc</button>
          </div>
        </section>

        <div role="tabpanel" id="review-panel" aria-labelledby={`tab-${tab}`} style={{ display: 'grid', gap: 14 }}>
          {visible.slice(0, shown).map((r) => (
            <Entry key={r.key} row={r} decision={decisions[r.key] ?? {}} onChange={(p) => patch(r.key, p)} />
          ))}
          {visible.length === 0 && <p className="card">Không có mục nào khớp bộ lọc.</p>}
          {shown < visible.length && (
            <button type="button" className="btn sun" style={{ justifySelf: 'center' }} onClick={() => setShown((n) => n + PAGE)}>
              Hiện thêm ({visible.length - shown} mục)
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

function Entry({ row, decision, onChange }: { row: ReviewRow; decision: Decision; onChange: (p: Partial<Decision>) => void }) {
  const edited = decision.answer !== undefined && decision.answer !== row.answer;
  return (
    <article className="card" aria-label={row.question} style={{ display: 'grid', gap: 8, borderColor: isReviewed(decision) ? 'var(--mint-deep, #5bbf9f)' : '#fff' }}>
      <div style={{ fontSize: 14, color: 'var(--ink-soft, #7a6270)' }}>
        {DATASET_LABEL[row.dataset]} · {row.topic} · <code>{row.id}</code>
        {row.ageFit === 'older' && ' · hợp bé lớn hơn'}
        {row.dataset === 'story' && ` · ${row.ageFit} tuổi`}
        {row.recommendation === 'exclude' && ' · ĐỀ XUẤT LOẠI'}
      </div>
      <h2 style={{ fontSize: 20, margin: 0 }}>{row.question}</h2>
      <div style={{ fontSize: 15 }}>
        <strong>{VARIANT_LABEL[row.dataset]}</strong> {row.variants.length ? row.variants.join(' · ') : '—'}
      </div>
      <label style={{ display: 'grid', gap: 4 }}>
        <strong>{ANSWER_LABEL[row.dataset]} {edited && '(đã sửa)'}</strong>
        <textarea style={{ ...box, minHeight: 84, resize: 'vertical' }} value={decision.answer ?? row.answer} onChange={(e) => onChange({ answer: e.target.value })} />
      </label>
      {edited && (
        <button type="button" className="btn chip ghost" style={{ justifySelf: 'start', minHeight: 36, fontSize: 14 }} onClick={() => onChange({ answer: undefined })}>
          Hoàn lại bản gốc
        </button>
      )}
      {row.extra.map((x) => (
        <div key={x.label} style={{ fontSize: 14 }}>
          <strong>{x.label}:</strong> {x.value}
        </div>
      ))}
      <div style={{ fontSize: 14, wordBreak: 'break-word' }}>
        <strong>Nguồn:</strong> {row.source || '—'} · <strong>Credit:</strong> {row.credit || '—'}
      </div>
      {row.note && (
        <div role="note" style={{ fontSize: 14, background: '#fff6d8', borderRadius: 10, padding: '6px 10px' }}>
          <strong>Cần xem:</strong> {row.note}
        </div>
      )}
      <Verdicts label="Khoa học" value={decision.science} onPick={(v) => onChange({ science: v })} />
      <Verdicts label="Ngôn ngữ" value={decision.language} onPick={(v) => onChange({ language: v })} />
      <input aria-label="Ý kiến" placeholder="Ý kiến (không bắt buộc)" style={box} value={decision.comment ?? ''} onChange={(e) => onChange({ comment: e.target.value })} />
    </article>
  );
}
