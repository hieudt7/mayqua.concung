import { MASCOT_IDS } from '@/shared/lib/assets';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackButton, Page } from '@/shared/components/ui';
import { selectActiveChild, selectRegion, useProfileStore } from '@/features/onboarding/profileStore';
import { useLearningStore } from '@/features/learning/services/learningStore';
import { useEconomyStore } from '@/features/economy/economyStore';
import { ALL_SKILLS } from '@/features/learning/types';
import { questionsBySkill } from '@/features/learning/questionBank';
import { REGIONS, questionsForRegion } from '@/features/learning/content/regional';
import { NarratorVoiceSelect, VoiceSelect } from '@/features/companion/components/VoiceSelect';

/** Simple arithmetic gate so a young child does not wander into settings. It is not a security boundary. */
function Gate({ onPass }: { onPass: () => void }) {
  const [{ a, b }] = useState(() => ({ a: 6 + Math.floor(Math.random() * 4), b: 5 + Math.floor(Math.random() * 4) }));
  const [v, setV] = useState('');
  const [bad, setBad] = useState(false);
  return (
    <div className="page-center">
      <div className="card" style={{ display: 'grid', gap: 14, justifyItems: 'center' }}>
        <h1 className="title">Dành cho phụ huynh</h1>
        <p className="subtitle">Để vào, hãy tính: {a} + {b} = ?</p>
        <input aria-label="Đáp án" inputMode="numeric" value={v} onChange={(e) => { setV(e.target.value); setBad(false); }} style={{ fontSize: 32, width: 140, textAlign: 'center', padding: 8, borderRadius: 18, border: '4px solid var(--lilac)' }} />
        {bad && <p role="alert" className="subtitle">Chưa đúng, thử lại nhé.</p>}
        <button type="button" className="btn mint" onClick={() => (Number(v) === a + b ? onPass() : setBad(true))}>Vào</button>
      </div>
    </div>
  );
}

function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '8px 0', opacity: disabled ? 0.55 : 1 }}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} style={{ width: 36, height: 36 }} />
      <span><strong style={{ fontSize: 20 }}>{label}</strong><br /><span className="subtitle" style={{ fontSize: 16, textAlign: 'left' }}>{hint}</span></span>
    </label>
  );
}

export default function ParentPage() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const { children, settings, updateSettings, setActiveChild, deleteChild } = useProfileStore();
  const child = useProfileStore(selectActiveChild);
  const learning = useLearningStore((s) => (child ? s.byChild[child.id] : undefined));
  const region = useProfileStore(selectRegion);
  const balance = useEconomyStore((s) => (child ? (s.balances[child.id] ?? 0) : 0));

  const rows = useMemo(
    () => ALL_SKILLS.map((sk) => {
      const mine = questionsForRegion(questionsBySkill(sk.id), region);
      const seen = mine.filter((q) => learning?.questions[q.id]).length;
      const p = learning?.skills[sk.id];
      return { sk, seen, total: mine.length, rate: p && p.attempts ? Math.round((p.firstTryCorrect / p.attempts) * 100) : null };
    }),
    [learning, region],
  );

  if (!child) return null; // last profile deleted: the route guard redirects to onboarding
  if (!open) return <Page bg="soft"><div className="topbar"><BackButton to="/home" /><span /></div><Gate onPass={() => setOpen(true)} /></Page>;

  return (
    <Page bg="soft">
      <div className="topbar"><BackButton to="/home" /><h1 className="title">Phụ huynh</h1><span /></div>
      <div className="page-center" style={{ maxWidth: 820, alignItems: 'stretch' }}>
        <section className="card">
          <h2 style={{ fontSize: 24 }}>Cài đặt</h2>
          <Toggle label="Âm thanh & giọng nói" hint="Mascot đọc đề và trò chuyện." checked={settings.soundOn} onChange={(v) => updateSettings({ soundOn: v })} />
          <Toggle label="Micro (nói tên bé)" hint="Tắt mặc định. Chỉ nghe khi bé bấm nút; không lưu bản ghi giọng nói." checked={settings.micEnabled} onChange={(v) => updateSettings({ micEnabled: v })} />
          <Toggle label="Chào theo thời tiết" hint="Bật mặc định. Khi bật, trình duyệt sẽ hỏi vị trí và game gửi tọa độ làm tròn (~11 km) tới dịch vụ thời tiết Open-Meteo; không lưu vị trí." checked={settings.weatherOn !== false} onChange={(v) => updateSettings({ weatherOn: v })} />
          <Toggle label="Trợ lý AI hỏi đáp" hint="Chưa có trong bản này. Khi ra mắt sẽ luôn cần phụ huynh bật." checked={false} disabled onChange={() => undefined} />
          <h3 style={{ fontSize: 20, margin: '12px 0 6px' }}>Cách gọi tên đồ vật</h3>
          <p className="subtitle" style={{ textAlign: 'left', fontSize: 16 }}>Tên đồ vật trong câu hỏi, bài tìm hình và lời đọc sẽ theo vùng miền bạn chọn.</p>
          <div role="radiogroup" aria-label="Vùng miền" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {REGIONS.map((r) => (
              <button key={r.id} type="button" role="radio" aria-checked={region === r.id} className={region === r.id ? 'btn mint' : 'btn ghost'} onClick={() => updateSettings({ region: r.id })}>
                {r.label}<br /><span style={{ fontSize: 14, fontWeight: 400 }}>{r.example}</span>
              </button>
            ))}
          </div>
          <h3 style={{ fontSize: 20, margin: '12px 0 6px' }}>Giọng nói của bạn đồng hành</h3>
          {MASCOT_IDS.map((m) => <VoiceSelect key={m} mascot={m} name={child.displayName} />)}
          <h3 style={{ fontSize: 20, margin: '12px 0 6px' }}>Giọng đọc truyện và đồng dao</h3>
          <NarratorVoiceSelect />
        </section>

        <section className="card">
          <h2 style={{ fontSize: 24 }}>Tiến độ của {child.displayName}</h2>
          <p className="subtitle" style={{ textAlign: 'left' }}>Số xu hiện có: {balance} · Phiên đã hoàn thành: {learning?.completedSessions ?? 0}</p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 17 }}>
            <thead><tr style={{ textAlign: 'left' }}><th>Kỹ năng</th><th>Đã chơi</th><th>Đúng ngay lần đầu</th></tr></thead>
            <tbody>
              {rows.map(({ sk, seen, total, rate }) => (
                <tr key={sk.id} style={{ borderTop: '2px solid #f1e6ec' }}><td>{sk.name}</td><td>{seen}/{total}</td><td>{rate === null ? '—' : `${rate}%`}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 24 }}>Hồ sơ của bé</h2>
          {children.map((c) => (
            <div key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 20, flex: 1 }}>{c.displayName}{c.id === child.id ? ' (đang dùng)' : ''}</strong>
              {c.id !== child.id && <button type="button" className="btn ghost" onClick={() => setActiveChild(c.id)}>Chuyển sang</button>}
              <button type="button" className="btn ghost" onClick={() => { if (confirm(`Xóa hồ sơ của ${c.displayName}? Dữ liệu trên thiết bị này sẽ mất.`)) deleteChild(c.id); }}>Xóa</button>
            </div>
          ))}
          <button type="button" className="btn mint" onClick={() => nav('/onboarding/mascot')}>+ Thêm bé</button>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 24 }}>Quyền riêng tư</h2>
          <p className="subtitle" style={{ textAlign: 'left' }}>Bản này lưu dữ liệu ngay trên thiết bị. Ứng dụng không có quảng cáo, không giao dịch tiền thật và không lưu bản ghi giọng nói của bé.</p>
        </section>
      </div>
    </Page>
  );
}
