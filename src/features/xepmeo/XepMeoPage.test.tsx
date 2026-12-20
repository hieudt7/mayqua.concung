import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import XepMeoPage, { XEP_MEO_SRC } from './XepMeoPage';
import { GAMES } from '@/features/games/GamesHub';

afterEach(cleanup);

describe('XepMeoPage', () => {
  it('runs the cat puzzle in a full-screen frame from the embedded build', () => {
    render(<MemoryRouter><XepMeoPage /></MemoryRouter>);
    expect(screen.getByTitle('Xếp mèo').getAttribute('src')).toBe(XEP_MEO_SRC);
    expect(XEP_MEO_SRC.startsWith('/embed/')).toBe(true); // not under /games/, which would shadow the route on reload
  });

  it('goes back to the games list', () => {
    render(
      <MemoryRouter initialEntries={['/games/xep-meo']}>
        <Routes>
          <Route path="/games/xep-meo" element={<XepMeoPage />} />
          <Route path="/games" element={<p>Danh sách trò chơi</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(screen.getByText('Danh sách trò chơi')).toBeTruthy();
  });

  it('is listed among the games', () => {
    expect(GAMES.find((g) => g.id === 'xep-meo')?.route).toBe('/games/xep-meo');
  });
});
