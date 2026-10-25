import { BackButton, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { Mascot } from '@/features/companion/components/Mascot';
import { mascotCatalog } from './catalog';

/** Switch the active mascot at any time: every companion is unlocked. */
export default function MascotsPage() {
  const child = useProfileStore(selectActiveChild)!;
  const setActive = useProfileStore((s) => s.setActiveMascot);
  return (
    <Page bg="clouds">
      <div className="topbar"><BackButton to="/home" /><h1 className="title">Bạn đồng hành</h1><span /></div>
      <div className="page-center">
        <div className="row-wrap" style={{ alignItems: 'stretch' }}>
          {mascotCatalog.map((m) => {
            const active = child.activeMascot === m.id;
            return (
              <div key={m.id} className="card" style={{ display: 'grid', justifyItems: 'center', gap: 8, width: 'min(260px, 44vw)' }}>
                <Mascot mascot={m.id} sprite={active ? 'happy' : 'idle'} size={150} />
                <strong style={{ fontSize: 28 }}>{m.name}</strong>
                <button type="button" className={`btn ${active ? 'ghost' : 'mint'}`} disabled={active} onClick={() => setActive(child.id, m.id)}>{active ? '✓ Đang dùng' : 'Dùng bạn này'}</button>
              </div>
            );
          })}
        </div>
      </div>
    </Page>
  );
}
