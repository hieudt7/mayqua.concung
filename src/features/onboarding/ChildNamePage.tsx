import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Mascot } from '@/features/companion/components/Mascot';
import { Page, BackButton } from '@/shared/components/ui';
import { sttSupported, startListening, type SttSession } from '@/features/companion/audio/SpeechToText';
import { nameForSpeech } from '@/features/companion/lines';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { useOnboardingDraft } from './onboardingDraft';
import { useProfileStore } from './profileStore';
import { useEconomyStore } from '@/features/economy/economyStore';
import { validateChildName } from './validateName';
import { useViewport } from '@/shared/hooks/useViewport';
import { SPEECH, fill } from '@/features/companion/speech';

type Phase = 'edit' | 'confirm';

export default function ChildNamePage() {
  const nav = useNavigate();
  const mascot = useOnboardingDraft((s) => s.mascot);
  const { settings, updateSettings, createChild } = useProfileStore();
  const initChild = useEconomyStore((s) => s.initChild);

  const [name, setName] = useState('');
  const [hint, setHint] = useState('');
  const [phase, setPhase] = useState<Phase>('edit');
  const [fromVoice, setFromVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showGate, setShowGate] = useState(false);
  const session = useRef<SttSession | null>(null);
  const vp = useViewport();
  const mascotSize = Math.round(Math.max(80, Math.min(vp.h * (vp.short ? 0.4 : 0.22), 200)));

  useEffect(() => () => session.current?.stop(), []);
  if (!mascot) return <Navigate to="/onboarding/mascot" replace />;

  const validation = validateChildName(name);

  const beginListening = () => {
    setNotice(null);
    setListening(true);
    session.current = startListening({
      onResult: (draft) => {
        setName(draft.replace(/[.,!?]$/, ''));
        setFromVoice(true);
      },
      onError: (r) =>
        setNotice(
          r === 'denied' ? 'Chưa có quyền dùng micro. Bé có thể gõ tên nhé.' : r === 'unsupported' ? 'Thiết bị này chưa hỗ trợ nghe giọng nói. Bé gõ tên nhé.' : r === 'no-speech' ? 'Mình chưa nghe thấy gì. Bé thử lại nhé!' : 'Mình nghe chưa được. Bé gõ tên nhé.',
        ),
      onEnd: () => setListening(false),
    });
  };
  const onMic = () => {
    if (listening) return session.current?.stop();
    if (!settings.micEnabled) return setShowGate(true);
    beginListening();
  };

  const preview = () => speak(fill(SPEECH.onboarding.namePreview, { name: nameForSpeech(name, hint) }), { voice: voiceFor(mascot) });

  const finish = () => {
    if (!validation.ok) return;
    const id = createChild({ displayName: name, pronunciationHint: hint, mascot });
    initChild(id, [mascot]);
    nav('/home', { replace: true });
  };

  return (
    <Page bg="soft">
      <div className="topbar">
        <BackButton to="/onboarding/mascot" />
      </div>
      <div className="page-center">
        <Mascot mascot={mascot} sprite={listening ? 'idle' : phase === 'confirm' ? 'happy' : 'pointing'} size={mascotSize} listening={listening} />
        {phase === 'edit' ? (
          <section className="card" style={{ width: '100%', display: 'grid', gap: 16 }}>
            <h1 className="title">Tên của bé là gì?</h1>
            <label className="sr-only" htmlFor="child-name">Tên của bé</label>
            <input
              id="child-name"
              value={name}
              maxLength={24}
              autoComplete="off"
              autoFocus
              onChange={(e) => { setName(e.target.value); setFromVoice(false); }}
              placeholder="Gõ tên bé ở đây"
              style={{ fontSize: 'clamp(24px, 6vw, 36px)', fontWeight: 800, textAlign: 'center', padding: 10, width: '100%', minWidth: 0, borderRadius: 24, border: '4px solid var(--lilac)', background: '#fff' }}
            />
            {name && !validation.ok && <p role="alert" className="subtitle" style={{ color: 'var(--pink-deep)' }}>{validation.message}</p>}
            {notice && <p role="status" className="subtitle">{notice}</p>}
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              {sttSupported() ? (
                <button type="button" className="btn sky" aria-pressed={listening} onClick={onMic}>
                  {listening ? 'Đang nghe… bấm để dừng' : '🎤 Nói tên'}
                </button>
              ) : (
                <p className="subtitle">Thiết bị chưa hỗ trợ nói tên — bé gõ nhé.</p>
              )}
              <button type="button" className="btn mint" disabled={!validation.ok} onClick={() => setPhase('confirm')}>
                Xong
              </button>
            </div>
          </section>
        ) : (
          <section className="card" style={{ width: '100%', display: 'grid', gap: 16, textAlign: 'center' }}>
            <p className="subtitle">Dành cho phụ huynh: xác nhận tên của bé</p>
            <h1 className="title" style={{ fontSize: 'clamp(32px, 10vw, 56px)' }}>{name.trim()}</h1>
            {fromVoice && <p className="subtitle">Tên này do micro nhận ra (bản nháp) — vui lòng kiểm tra đúng chưa.</p>}
            <label className="subtitle" style={{ display: 'grid', gap: 6 }}>
              Cách đọc (không bắt buộc, chỉ để mascot đọc đúng)
              <input value={hint} maxLength={24} onChange={(e) => setHint(e.target.value)} placeholder={name.trim()} style={{ fontSize: 24, textAlign: 'center', padding: 10, borderRadius: 18, border: '3px solid var(--lilac)' }} />
            </label>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn sun" onClick={preview}>🔊 Nghe thử</button>
              <button type="button" className="btn ghost" onClick={() => setPhase('edit')}>Sửa tên</button>
              <button type="button" className="btn big mint" onClick={finish}>Đúng rồi, bắt đầu!</button>
            </div>
          </section>
        )}
      </div>
      {showGate && (
        <div role="dialog" aria-modal="true" aria-labelledby="gate-title" style={{ position: 'fixed', inset: 0, background: 'rgba(107,74,94,0.45)', display: 'grid', placeItems: 'center', padding: 20 }}>
          <div className="card" style={{ maxWidth: 520, display: 'grid', gap: 14 }}>
            <h2 id="gate-title" className="title" style={{ fontSize: 28 }}>Dành cho phụ huynh</h2>
            <p className="subtitle" style={{ textAlign: 'left' }}>
              Micro đang tắt. Nếu bật, thiết bị chỉ nghe khi bé bấm nút “Nói tên” và tên được nhận dạng để bạn xác nhận. Ứng dụng không lưu bản ghi giọng nói. Bạn có thể tắt lại trong phần Phụ huynh.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button type="button" className="btn ghost" onClick={() => setShowGate(false)}>Không bật</button>
              <button type="button" className="btn mint" onClick={() => { updateSettings({ micEnabled: true }); setShowGate(false); beginListening(); }}>Cho phép micro</button>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
