import { useNavigate } from 'react-router-dom';
import { BackButton, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { Mascot } from '@/features/companion/components/Mascot';
import { mascotCatalog } from './catalog';

/** Switch the active mascot among owned ones at any time; unowned ones are bought in the shop. */
export default function MascotsPage() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const setActive = useProfileStore((s) => s.setActiveMascot);
  return (
    <Page bg="clouds">
      <div className="topbar"><BackButton to="/home" /><h1 className="title">Bạn đồng hành</h1><span /></div>
      <div className="page-center">
        <div className="row-wrap" style={{ alignItems: 'stretch' }}>
          {mascotCatalog.map((m) => {
            const has = child.ownedMascots.includes(m.id);
            const active = child.activeMascot === m.id;
            return (
              <div key={m.id} className="card" style={{ display: 'grid', justifyItems: 'center', gap: 8, width: 'min(260px, 44vw)', opacity: has ? 1 : 0.85 }}>
                <Mascot mascot={m.id} sprite={active ? 'happy' : 'idle'} size={150} />
                <strong style={{ fontSize: 28 }}>{m.name}</strong>
                {has ? (
                  <button type="button" className={`btn ${active ? 'ghost' : 'mint'}`} disabled={active} onClick={() => setActive(child.id, m.id)}>{active ? '✓ Đang dùng' : 'Dùng bạn này'}</button>
                ) : (
                  <button type="button" className="btn sun" onClick={() => nav('/shop')}>Mua ở cửa hàng ({m.price} xu)</button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Page>
  );
}
