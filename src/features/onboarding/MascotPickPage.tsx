import { useNavigate } from 'react-router-dom';
import { Mascot } from '@/features/companion/components/Mascot';
import { MascotVoicePicker } from '@/features/companion/components/VoiceSelect';
import { Page } from '@/shared/components/ui';
import { useOnboardingDraft } from './onboardingDraft';
import type { MascotId } from '@/shared/lib/assets';
import { useProfileStore } from './profileStore';
import { useViewport } from '@/shared/hooks/useViewport';

const CHOICES: { id: MascotId; name: string; color: string }[] = [
  { id: 'bunny', name: 'Bạn Thỏ', color: 'var(--sky)' },
  { id: 'cat', name: 'Bạn Mèo', color: 'var(--peach)' },
  { id: 'squishy', name: 'Bạn Bánh Bao', color: 'var(--sun)' },
];

export default function MascotPickPage() {
  const nav = useNavigate();
  const { mascot, setMascot } = useOnboardingDraft();
  const hasChildren = useProfileStore((s) => s.children.length > 0);
  const vp = useViewport();
  const cardW = Math.min(260, Math.floor((vp.w - 56) / 2));
  const pic = Math.round(Math.max(80, Math.min(cardW - 24, vp.h * (vp.short ? 0.42 : 0.3))));
  return (
    <Page bg="clouds">
      <div className="page-center">
        <h1 className="title">Bé chọn một người bạn nhé!</h1>
        <div style={{ display: 'flex', gap: 'clamp(10px, 3vw, 24px)', justifyContent: 'center' }} role="radiogroup" aria-label="Chọn bạn đồng hành">
          {CHOICES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={mascot === c.id}
              onClick={() => setMascot(c.id)}
              className="card"
              style={{ background: c.color, width: cardW, display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer', padding: 10, outline: mascot === c.id ? '8px solid var(--sun-deep)' : 'none', transform: mascot === c.id ? 'scale(1.05)' : undefined, transition: 'transform 0.25s cubic-bezier(.3,1.6,.5,1)' }}
            >
              <Mascot mascot={c.id} sprite={mascot === c.id ? 'happy' : 'idle'} size={pic} />
              <span style={{ fontSize: 'clamp(20px, 4.4vw, 30px)', fontWeight: 800 }}>{c.name}</span>
            </button>
          ))}
        </div>
        {mascot && <MascotVoicePicker mascot={mascot} />}
        <div className="row-wrap">
          {hasChildren && (
            <button type="button" className="btn ghost" onClick={() => nav('/home')}>
              Quay lại
            </button>
          )}
          <button type="button" className="btn big mint" disabled={!mascot} onClick={() => nav('/onboarding/child-name')}>
            Tiếp tục
          </button>
        </div>
      </div>
    </Page>
  );
}
