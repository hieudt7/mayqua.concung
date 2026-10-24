import { useNavigate, useParams, Navigate } from 'react-router-dom';
import { BackButton, CoinBadge, HomeButton, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { useLearningStore } from './services/learningStore';
import { questionsBySkill } from './questionBank';
import { SUBJECT_ROUTES } from './subjects';
import { NumberGlyph, LetterGlyph } from './components/Glyph';

export default function LearningHub() {
  const nav = useNavigate();
  const { subject } = useParams();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const learning = useLearningStore((s) => s.byChild[child.id]);

  if (!subject) {
    return (
      <Page bg="clouds">
        <div className="topbar"><HomeButton /><CoinBadge amount={coins} /></div>
        <div className="page-center">
          <h1 className="title">Bé muốn học gì?</h1>
          <div className="row-wrap">
            <button type="button" className="card" onClick={() => nav('/learning/math')} style={{ width: 'min(280px, 42vw)', minHeight: 'min(280px, 38vh)', display: 'grid', placeItems: 'center', gap: 8, cursor: 'pointer', background: 'var(--sky)' }}>
              <NumberGlyph n={5} height={150} />
              <span style={{ fontSize: 34, fontWeight: 800 }}>Học số</span>
            </button>
            <button type="button" className="card" onClick={() => nav('/learning/alphabet')} style={{ width: 'min(280px, 42vw)', minHeight: 'min(280px, 38vh)', display: 'grid', placeItems: 'center', gap: 8, cursor: 'pointer', background: 'var(--pink)' }}>
              <LetterGlyph letter="Ă" height={150} />
              <span style={{ fontSize: 34, fontWeight: 800 }}>Học chữ</span>
            </button>
          </div>
        </div>
      </Page>
    );
  }

  const cfg = SUBJECT_ROUTES[subject];
  if (!cfg) return <Navigate to="/learning" replace />;

  return (
    <Page bg={cfg.bg}>
      <div className="topbar"><BackButton to="/learning" /><h1 className="title">{cfg.title}</h1><CoinBadge amount={coins} /></div>
      <div className="page-center">
        <button type="button" className="btn big mint" onClick={() => nav(`/learning/play/${subject}/auto`)}>▶ Học ngay</button>
        <p className="subtitle">Mình sẽ chọn 5 câu hợp với bé nhé!</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, width: '100%' }}>
          {cfg.skills.map((sk) => {
            const mastery = learning?.skills[sk.id]?.mastery ?? 0;
            const stars = mastery >= 0.8 ? 3 : mastery >= 0.5 ? 2 : mastery > 0 ? 1 : 0;
            const seen = questionsBySkill(sk.id).filter((q) => learning?.questions[q.id]).length;
            return (
              <button key={sk.id} type="button" className="card" onClick={() => nav(`/learning/play/${subject}/${sk.id}`)} style={{ textAlign: 'left', cursor: 'pointer', display: 'grid', gap: 6 }}>
                <span style={{ fontSize: 24, fontWeight: 800 }}>{sk.name}</span>
                <span aria-label={`${stars} trên 3 sao`} style={{ fontSize: 28, color: 'var(--sun-deep)' }}>{'★'.repeat(stars)}<span style={{ color: '#e8dde3' }}>{'★'.repeat(3 - stars)}</span></span>
                <span className="subtitle" style={{ textAlign: 'left', fontSize: 16 }}>{seen}/{sk.count} bài đã chơi</span>
              </button>
            );
          })}
        </div>
      </div>
    </Page>
  );
}
