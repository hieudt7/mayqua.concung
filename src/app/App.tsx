import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useParams } from 'react-router-dom';
import { miniById } from '@/features/minigames/registry';
import { CompanionProvider } from '@/features/companion/CompanionProvider';
import { UnitProvider } from '@/shared/hooks/UnitContext';
import { isFeatureOn, type Feature } from '@/shared/config/features';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';

const MascotPickPage = lazy(() => import('@/features/onboarding/MascotPickPage'));
const ChildNamePage = lazy(() => import('@/features/onboarding/ChildNamePage'));
const HomePage = lazy(() => import('@/app/HomePage'));
const LearningHub = lazy(() => import('@/features/learning/LearningHub'));
const PlayPage = lazy(() => import('@/features/learning/PlayPage'));
const ShopPage = lazy(() => import('@/features/shop/ShopPage'));
const InventoryPage = lazy(() => import('@/features/inventory/InventoryPage'));
const MascotsPage = lazy(() => import('@/features/shop/MascotsPage'));
const ParentPage = lazy(() => import('@/features/parent/ParentPage'));
const DevQuestionPage = import.meta.env.DEV ? lazy(() => import('@/features/learning/DevQuestionPage')) : null;
const WhyReviewPage = import.meta.env.DEV ? lazy(() => import('@/features/companion/knowledge/ReviewPage')) : null;
const VoiceLabPage = import.meta.env.DEV ? lazy(() => import('@/features/companion/audio/VoiceLabPage')) : null;
const MiniGamesHub = lazy(() => import('@/features/minigames/MiniGamesHub'));
const GamesHub = lazy(() => import('@/features/games/GamesHub'));
const ColoringGallery = lazy(() => import('@/features/creative/ColoringGallery'));
const ColoringEditor = lazy(() => import('@/features/creative/ColoringEditor'));
const NailSalon = lazy(() => import('@/features/creative/NailSalon'));
const Album = lazy(() => import('@/features/creative/Album'));
const StatueStudio = lazy(() => import('@/features/creative/statue/StatueStudio'));
const MazePage = lazy(() => import('@/features/maze/MazePage'));
const MascotMazePage = lazy(() => import('@/features/mascotmaze/MascotMazePage'));
const XepMeoPage = lazy(() => import('@/features/xepmeo/XepMeoPage'));
const BunnyRacePage = lazy(() => import('@/features/bunnyrace/BunnyRacePage'));
const DollhousePage = lazy(() => import('@/features/dollhouse/DollhousePage'));

/** The page while its feature flag is on; otherwise back to the games list. */
const flagged = (f: Feature, page: ReactNode) => (isFeatureOn(f) ? page : <Navigate to="/games" replace />);

function RequireChild() {
  const child = useProfileStore(selectActiveChild);
  if (!child) return <Navigate to="/onboarding/mascot" replace />;
  return (
    <CompanionProvider>
      <Outlet />
    </CompanionProvider>
  );
}

const Loading = () => <div style={{ display: 'grid', placeItems: 'center', height: '100%', fontSize: 28, fontWeight: 800 }}>Đang tải…</div>;

const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/home" replace /> },
  { path: '/onboarding/mascot', element: <MascotPickPage /> },
  { path: '/onboarding/child-name', element: <ChildNamePage /> },
  {
    element: <RequireChild />,
    children: [
      { path: '/home', element: <HomePage /> },
      { path: '/learning', element: <LearningHub /> },
      { path: '/learning/:subject', element: <LearningHub /> },
      { path: '/learning/play/:subject/:skillId', element: <PlayPage /> },
      { path: '/exercises', element: <MiniGamesHub /> },
      { path: '/exercises/:gameId', element: <MiniGamesHub /> },
      { path: '/games', element: <GamesHub /> },
      { path: '/creative/coloring', element: <ColoringGallery /> },
      { path: '/creative/coloring/:pageId', element: <ColoringEditor /> },
      { path: '/creative/nails', element: flagged('nails', <NailSalon />) },
      { path: '/creative/album', element: <Album /> },
      { path: '/creative/statue', element: flagged('statue', <Navigate to="/creative/statue/dragon" replace />) },
      { path: '/creative/statue/:statueId', element: flagged('statue', <StatueStudio />) },
      { path: '/games/bunny-race', element: <BunnyRacePage /> },
      { path: '/games/maze', element: <MazePage /> },
      { path: '/games/mascot-maze', element: <MascotMazePage /> },
      { path: '/games/xep-meo', element: <XepMeoPage /> },
      { path: '/games/:gameId', element: <LegacyGameRedirect /> },
      { path: '/dollhouse', element: flagged('dollhouse', <DollhousePage />) },
      { path: '/shop', element: <ShopPage /> },
      { path: '/inventory', element: <InventoryPage /> },
      { path: '/mascots', element: <MascotsPage /> },
      { path: '/parent', element: <ParentPage /> },
    ],
  },
  ...(DevQuestionPage ? [{ path: '/dev/q/:id', element: <DevQuestionPage /> }] : []),
  ...(WhyReviewPage ? [{ path: '/dev/why-review', element: <WhyReviewPage /> }] : []),
  ...(VoiceLabPage ? [{ path: '/dev/voices', element: <VoiceLabPage /> }] : []),
  { path: '*', element: <Navigate to="/home" replace /> },
]);

/** Old /games/<exercise> links now live under /exercises. */
function LegacyGameRedirect() {
  const { gameId = '' } = useParams();
  return <Navigate to={miniById(gameId) ? `/exercises/${gameId}` : '/games'} replace />;
}

export default function App() {
  return (
    <UnitProvider>
      <Suspense fallback={<Loading />}>
        <RouterProvider router={router} />
      </Suspense>
    </UnitProvider>
  );
}
