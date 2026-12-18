import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// 戦闘の背景とキャラの画像を起動時に読み始め、初めて戦闘に入ったとき背景や敵が空白にならないようにする
const BASE = import.meta.env.BASE_URL;
const sprites = ['hero-scholar', 'hero-knight', 'hero-alchemist', 'enemy-slime', 'enemy-bat', 'enemy-gate', 'boss-0', 'chest'];
for (const path of ['assets/bg/dungeon-arena.jpg', ...sprites.map((name) => `assets/sprites/${name}.png`)]) {
  new Image().src = `${BASE}${path}`;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
