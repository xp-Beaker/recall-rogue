import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { playSound } from '../engine/audio';
import { formatNumber } from '../engine/scaling';
import type { BattleFx } from '../types/battle';
import { Bar } from './ui';

const svg = 'h-20 w-20 sm:h-24 sm:w-24 [@media(min-height:800px)]:h-32 [@media(min-height:800px)]:w-32';

export function HeroSprite({ classId }: { classId: string }) {
  const color = classId === 'knight' ? '#a8a29e' : classId === 'alchemist' ? '#5f9e6e' : '#3f8f98';
  return (
    <svg viewBox="0 0 100 100" className={svg} aria-hidden>
      <path d="M30 88 L38 48 H62 L70 88 Z" fill={color} />
      <circle cx="50" cy="34" r="16" fill="#fcd9b6" />
      <path d="M32 30 Q50 2 68 30 Z" fill={color} />
      <circle cx="45" cy="36" r="2.5" fill="#121110" />
      <circle cx="56" cy="36" r="2.5" fill="#121110" />
      <path d="M72 70 L92 30" stroke="#e7e5e4" strokeWidth="5" strokeLinecap="round" />
      <path d="M68 62 L82 70" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export type EnemyShape = 'slime' | 'bat' | 'boss' | 'gate';
// 紫・青紫（230～310度）は使わない
const HUES = [20, 200, 130, 340, 50, 170, 0, 90, 215, 70];

export function EnemySprite({ shape, stage }: { shape: EnemyShape; stage: number }) {
  const hue = HUES[(stage - 1) % HUES.length]!;
  const fill = `hsl(${shape === 'slime' ? (hue + 190) % 360 : hue} 65% 52%)`;
  return (
    <svg viewBox="0 0 100 100" className={svg} aria-hidden>
      {shape === 'slime' && <path d="M15 85 Q15 40 50 35 Q85 40 85 85 Z" fill={fill} />}
      {shape === 'bat' && <path d="M50 45 Q30 15 5 35 L20 45 L12 60 L35 55 Q50 85 65 55 L88 60 L80 45 L95 35 Q70 15 50 45 Z" fill={fill} />}
      {shape === 'boss' && (
        <>
          <path d="M10 90 Q5 30 50 28 Q95 30 90 90 Z" fill={fill} />
          <path d="M28 30 L30 8 L42 20 L50 4 L58 20 L70 8 L72 30 Z" fill="#facc15" />
        </>
      )}
      {shape === 'gate' && (
        <>
          <path d="M18 92 V35 Q50 2 82 35 V92 Z" fill={['#b45309', '#a8a29e', '#d9a21b'][(stage - 1) % 3]} />
          <path d="M50 20 V92" stroke="#121110" strokeWidth="3" />
        </>
      )}
      <circle cx="40" cy="58" r="6" fill="#fff" />
      <circle cx="62" cy="58" r="6" fill="#fff" />
      <circle cx="41" cy="59" r="3" fill="#121110" />
      <circle cx="61" cy="59" r="3" fill="#121110" />
    </svg>
  );
}

export function ChestSprite() {
  return (
    <svg viewBox="0 0 100 80" className="anim-pop mx-auto h-20 w-24" aria-hidden>
      <path d="M10 35 Q50 0 90 35 Z" fill="#b45309" />
      <rect x="10" y="35" width="80" height="40" rx="4" fill="#92400e" />
      <rect x="10" y="35" width="80" height="7" fill="#f2c14e" />
      <rect x="42" y="34" width="16" height="20" rx="3" fill="#f2c14e" />
    </svg>
  );
}

interface Popup {
  id: number;
  side: 'hero' | 'enemy';
  text: string;
  tone: string;
  big: boolean;
}

// fxを効果音とダメージ数値に変換する
export function useBattleFx() {
  const [popups, setPopups] = useState<Popup[]>([]);
  const [anim, setAnim] = useState({ hero: 0, enemy: 0 });
  const nextId = useRef(0);
  const timers = useRef(new Set<number>());
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const push = useCallback((list: readonly BattleFx[]) => {
    for (const fx of list) {
      if (!('amount' in fx)) {
        if (fx.kind === 'enterLastStand') playSound('lastStand');
        continue;
      }
      let popup: Omit<Popup, 'id'>;
      if (fx.kind === 'enemyAttack') {
        popup = { side: 'hero', text: `-${formatNumber(fx.amount)}`, tone: 'text-danger', big: false };
        setAnim((a) => ({ ...a, enemy: a.enemy + 1 }));
      } else if (!('crit' in fx)) {
        const shield = fx.kind === 'shield';
        popup = {
          side: 'hero',
          text: `${shield ? '◆' : '+'}${formatNumber(fx.amount)}`,
          tone: shield ? 'text-shard' : 'text-ok',
          big: fx.kind === 'revive',
        };
      } else {
        const special = fx.kind !== 'heroAttack';
        popup = {
          side: 'enemy',
          text: `${formatNumber(fx.amount)}${fx.crit ? '!' : ''}`,
          tone: fx.crit ? 'text-gold' : special ? 'text-accent-text' : 'text-fg',
          big: special || fx.crit,
        };
        setAnim((a) => ({ ...a, hero: a.hero + 1 }));
        if (fx.kind === 'burst' || fx.kind === 'lightning') playSound('burst');
        else if (fx.kind === 'lastStand') playSound('lastStand');
        else playSound(fx.crit ? 'critical' : 'attack');
      }
      const id = (nextId.current += 1);
      setPopups((p) => [...p, { ...popup, id }]);
      const timer = window.setTimeout(() => {
        timers.current.delete(timer);
        setPopups((p) => p.filter((x) => x.id !== id));
      }, 900);
      timers.current.add(timer);
    }
  }, []);

  return { popups, anim, push };
}

interface FighterProps {
  name: string;
  hp: number;
  maxHp: number;
  hpLabel: string;
  color: string;
  popups: Popup[];
  anim: number;
  animClass: string;
  children: ReactNode;
  footer?: ReactNode;
}

function Fighter({ name, hp, maxHp, hpLabel, color, popups, anim, animClass, children, footer }: FighterProps) {
  return (
    <div className="relative flex min-w-0 flex-1 flex-col items-center gap-1 text-center tabular-nums">
      <p className="max-w-full font-bold">{name}</p>
      <div key={anim} className={anim > 0 ? animClass : ''}>
        {children}
      </div>
      <div className="pointer-events-none absolute top-8 w-full" aria-hidden>
        {popups.map((p) => (
          <span
            key={p.id}
            className={`anim-float absolute font-bold tabular-nums ${p.tone} ${p.big ? 'text-2xl' : 'text-lg'}`}
            style={{ left: `${30 + ((p.id * 17) % 40)}%` }}
          >
            {p.text}
          </span>
        ))}
      </div>
      <div className="w-full">
        <Bar value={hp} max={maxHp} label={`${name} ${hpLabel}`} color={color} />
      </div>
      <p>
        ♥ {hpLabel} {formatNumber(Math.ceil(hp))}/{formatNumber(maxHp)}
      </p>
      {footer}
    </div>
  );
}

export function Arena({
  hero,
  enemy,
  popups,
  anim,
  hpLabel,
}: {
  hero: { name: string; hp: number; maxHp: number; classId: string; footer?: ReactNode };
  enemy: { name: string; hp: number; maxHp: number; shape: EnemyShape; stage: number };
  popups: Popup[];
  anim: { hero: number; enemy: number };
  hpLabel: string;
}) {
  return (
    <div className="flex items-start gap-4 rounded-lg border border-line bg-surface p-2">
      <Fighter
        {...hero}
        hpLabel={hpLabel}
        color="bg-ok"
        popups={popups.filter((p) => p.side === 'hero')}
        anim={anim.hero}
        animClass="anim-lunge-right"
      >
        <HeroSprite classId={hero.classId} />
      </Fighter>
      <Fighter
        {...enemy}
        hpLabel={hpLabel}
        color="bg-danger"
        popups={popups.filter((p) => p.side === 'enemy')}
        anim={anim.enemy}
        animClass="anim-lunge-left"
      >
        <EnemySprite shape={enemy.shape} stage={enemy.stage} />
      </Fighter>
    </div>
  );
}
