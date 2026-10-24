import { useEffect, useRef, useState } from 'react';

/** The 25 preset voices of the local VieNeu server (tools/tts), with the description its voices file gives. */
export const LAB_VOICES: { name: string; about: string; story?: boolean }[] = [
  { name: 'Thiện Minh', about: 'Nam · Bắc · kể chuyện (đang dùng cho bạn Mèo)', story: true },
  { name: 'Thiền Tâm Đức', about: 'Nam · Bắc · kể chuyện', story: true },
  { name: 'Ngọc Linh', about: 'Nữ · Bắc · kể chuyện', story: true },
  { name: 'Thanh Bình', about: 'Nam · Bắc · kể chuyện', story: true },
  { name: 'Quỳnh Anh', about: 'Nữ · Bắc · đọc truyện', story: true },
  { name: 'Thục Đoan', about: 'Nữ · Nam · kể chuyện', story: true },
  { name: 'Thái Sơn', about: 'Nam · Nam · kể chuyện', story: true },
  { name: 'Kim Thanh', about: 'Nữ · Nam · đọc truyện', story: true },
  { name: 'Mỹ Duyên', about: 'Nữ · Nam · đọc truyện', story: true },
  { name: 'Đức Trí', about: 'Nam · Nam · đọc truyện', story: true },
  { name: 'Trúc Ly', about: 'Nữ · Bắc · tự nhiên (đang dùng cho bạn Thỏ)', story: true },
  { name: 'Adam bựa', about: 'Nam · Bắc · tự nhiên' },
  { name: 'Hải Đăng', about: 'Nam · Bắc · tự nhiên' },
  { name: 'Phạm Tuyên', about: 'Nam · Bắc · tự nhiên' },
  { name: 'Quốc Tuấn', about: 'Nam · Bắc · tự nhiên' },
  { name: 'Xuân Vĩnh', about: 'Nam · Bắc · tự nhiên' },
  { name: 'Đoan Trang', about: 'Nữ · Bắc · tự nhiên' },
  { name: 'Ngọc Huyền', about: 'Nữ · Bắc · tự nhiên' },
  { name: 'Mai Anh', about: 'Nữ · Bắc · tin tức' },
  { name: 'Minh Đức', about: 'Nam · Bắc · tin tức' },
  { name: 'Adam', about: 'Nam · Nam · tự nhiên' },
  { name: 'Thùy Dung', about: 'Nữ · Nam · tin tức' },
  { name: 'Minh Triết', about: 'Nam · Nam · tin tức' },
  { name: 'Quang Sơn', about: 'Nam · Trung · tự nhiên' },
  { name: 'Ngọc Trân', about: 'Nữ · Trung · tự nhiên' },
];

export const LAB_TEXT = 'Ngày xửa ngày xưa, có một chú thỏ nhỏ sống trong khu rừng xanh. [cười] Mỗi sáng, thỏ con chạy ra suối để ngắm cầu vồng. Ôi, đẹp quá đi thôi!';
const MAX = 300;

/** Development-only: listen to every voice of the local TTS server with your own text (route /dev/voices). Needs `npm run tts`. */
export default function VoiceLabPage() {
  const [text, setText] = useState(LAB_TEXT);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const run = useRef(0);

  useEffect(() => () => void audio.current?.pause(), []);

  const play = async (voice: string): Promise<void> => {
    const mine = ++run.current;
    audio.current?.pause();
    setError(null);
    setBusy(voice);
    try {
      const res = await fetch('/tts/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text.trim(), voice }) });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      if (mine !== run.current) return;
      const a = new Audio(url);
      audio.current = a;
      await new Promise<void>((done) => {
        a.onended = () => done();
        a.onerror = () => done();
        a.play().catch(() => done());
      });
      URL.revokeObjectURL(url);
    } catch {
      if (mine === run.current) setError('Chưa nối được máy chủ giọng đọc. Chạy "npm run tts" trong thư mục dự án rồi thử lại.');
    } finally {
      if (mine === run.current) setBusy(null);
    }
  };
  const stop = () => {
    run.current++;
    audio.current?.pause();
    setBusy(null);
  };
  const playStories = async () => {
    const mine = run.current + 1;
    for (const v of LAB_VOICES.filter((x) => x.story)) {
      await play(v.name);
      if (run.current !== mine) return; // stopped, or another voice was pressed
    }
  };

  const tooLong = text.trim().length > MAX || !text.trim();
  return (
    <main style={{ height: '100%', overflow: 'auto', userSelect: 'text', WebkitUserSelect: 'text', padding: 'clamp(12px, 3vw, 28px)', background: 'var(--cream, #fff8f0)' }}>
      <div style={{ maxWidth: 820, margin: '0 auto', display: 'grid', gap: 14 }}>
        <header className="card" style={{ display: 'grid', gap: 8 }}>
          <h1 style={{ fontSize: 'clamp(22px, 5vw, 30px)', margin: 0 }}>Nghe thử các giọng</h1>
          <p style={{ margin: 0, fontSize: 15 }}>Bấm “Nghe” ở từng giọng. Gõ câu của bạn vào ô dưới (tối đa {MAX} ký tự). Thẻ nhấn nhá: <code>[cười]</code> <code>[thở dài]</code> <code>[hắng giọng]</code>. Lần đầu mỗi câu mất vài giây, lần sau nghe lại ngay.</p>
          <textarea aria-label="Câu cần đọc" value={text} onChange={(e) => setText(e.target.value)} style={{ border: '2px solid #c9b6e4', borderRadius: 12, padding: 10, font: 'inherit', minHeight: 96, resize: 'vertical' }} />
          <div className="row-wrap" style={{ justifyContent: 'flex-start', gap: 8 }}>
            <button type="button" className="btn chip lilac" disabled={tooLong || busy !== null} onClick={() => void playStories()}>▶ Nghe lần lượt các giọng kể chuyện</button>
            <button type="button" className="btn chip ghost" disabled={busy === null} onClick={stop}>■ Dừng</button>
            <button type="button" className="btn chip ghost" onClick={() => setText(LAB_TEXT)}>Câu mẫu</button>
            <span style={{ fontSize: 14 }}>{text.trim().length}/{MAX}</span>
          </div>
          {error && <p role="alert" style={{ margin: 0, color: '#b3261e' }}>{error}</p>}
          {busy && <p role="status" style={{ margin: 0 }}>Đang đọc bằng giọng {busy}…</p>}
        </header>
        {LAB_VOICES.map((v) => (
          <div key={v.name} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between' }}>
            <div>
              <strong>{v.name}</strong>
              <div style={{ fontSize: 14 }}>{v.about}</div>
            </div>
            <button type="button" className={`btn chip ${busy === v.name ? 'sun' : 'mint'}`} disabled={tooLong || (busy !== null && busy !== v.name)} onClick={() => void play(v.name)}>
              {busy === v.name ? 'Đang đọc…' : `🔊 Nghe ${v.name}`}
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
