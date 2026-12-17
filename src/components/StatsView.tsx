import type { ReactNode } from 'react';
import { BURST_SKILLS, HERO_CLASSES } from '../data/classes';
import { RELICS } from '../data/relics';
import { summarizeRetention } from '../engine/fsrs';
import { getHeroStats } from '../engine/heroStats';
import { currentStreak } from '../engine/progression';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import { DAILY_SHARD_CAP } from '../storage/persistence';
import type { AppStorage } from '../types/settings';
import { Bar, RarityBadge, rarityClass } from './ui';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-[2px] border border-line bg-surface p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Items({ rows }: { rows: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-fg-muted">{label}</dt>
          <dd className="text-lg font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const pct = (value: number) => `${Math.round(value * 100)}%`;

export function StatsView({ t, data }: { t: Messages; data: AppStorage }) {
  const { hero, language } = data;
  const stats = getHeroStats(hero);
  const summary = summarizeRetention(data.cards, new Date());
  const owned = RELICS.filter((r) => (hero.relicLevels[r.id] ?? 0) > 0);
  // 色だけに頼らないよう、記号と斜線でも区別する
  const states = [
    { key: 'new', icon: '○', count: summary.newCount, color: 'bg-fg-muted' },
    { key: 'learning', icon: '◐', count: summary.learningCount, color: 'bg-gold' },
    { key: 'review', icon: '●', count: summary.reviewCount, color: 'bg-ok' },
  ] as const;

  return (
    <div className="space-y-4">
      <Section title={t.stats.hero}>
        <div className="space-y-1.5 rounded-[2px] border border-line bg-surface-raised/60 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
            <span className="font-bold">
              {t.heroName} {t.level}
              {hero.level}
            </span>
            <span className="text-sm text-fg-muted">
              {t.stats.nextLevel} XP {formatNumber(hero.xp)}/{formatNumber(hero.xpToNext)}
            </span>
          </div>
          <Bar value={hero.xp} max={hero.xpToNext} label={`${t.stats.nextLevel} XP`} color="bg-gold" />
          <p className="text-sm text-fg-muted">{t.stats.levelBonus}</p>
        </div>
        <Items
          rows={[
            [t.hp, formatNumber(stats.maxHp)],
            [t.atk, formatNumber(stats.atk)],
            [t.def, formatNumber(stats.def)],
            [t.stats.critChance, pct(stats.critChance)],
            [t.stats.critDamage, pct(stats.critMultiplier)],
            [t.stats.goldRate, pct(stats.goldMultiplier)],
            [t.gold, formatNumber(hero.gold)],
            [t.stats.stages, `${hero.maxUnlockedRushStage} / ${hero.maxUnlockedSiegeStage}`],
            [t.stats.runs, hero.runsCompleted],
            [t.stats.siegeClears, hero.siegeClears],
          ]}
        />
      </Section>

      <Section title={t.stats.relics}>
        {owned.length === 0 ? (
          <p className="text-fg-muted">{t.stats.noRelics}</p>
        ) : (
          <ul className="space-y-3">
            {owned.map((relic) => (
              <li key={relic.id} className={`rarity-card ${rarityClass(relic.rarity)} space-y-1 rounded-lg p-3`}>
                <span className="mr-2">
                  <RarityBadge rarity={relic.rarity} label={t.rarity[relic.rarity]} />
                </span>
                <span className="font-bold">
                  {relic.name[language]} {t.level}
                  {hero.relicLevels[relic.id]}
                </span>
                <p className="text-fg-muted">{relic.description[language]}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t.stats.classes}>
        <ul>
          {HERO_CLASSES.filter((c) => hero.unlockedClasses.includes(c.id)).map((c) => (
            <li key={c.id}>
              {c.id === hero.activeClassId ? `✓ [${t.equipped}] ` : ''}
              {t.classNames[c.id]}
              {t.sep}
              {t.classEffects[c.id]}
            </li>
          ))}
        </ul>
        <h3 className="font-bold">{t.stats.skills}</h3>
        <ul>
          {BURST_SKILLS.filter((s) => hero.unlockedSkills.includes(s.id)).map((s) => (
            <li key={s.id}>
              {s.id === hero.activeSkillId ? `✓ [${t.equipped}] ` : ''}
              {t.skillNames[s.id]}
              {t.sep}
              {t.skillEffects[s.id]}
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t.stats.retention}>
        <div className="flex h-3 overflow-hidden rounded bg-surface-raised" aria-hidden>
          {states.map((s) => (
            <div
              key={s.key}
              className={`${s.color} border-r-2 border-bg`}
              style={{ width: `${summary.total ? (s.count / summary.total) * 100 : 0}%` }}
            />
          ))}
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
          {states.map((s) => (
            <span key={s.key}>
              {s.icon} {t.stats.states[s.key]} {s.count}
              {language === 'ja' ? '（' : ' ('}
              {summary.total ? pct(s.count / summary.total) : '0%'}
              {language === 'ja' ? '）' : ')'}
            </span>
          ))}
        </p>
        <Items
          rows={[
            [t.stats.due, summary.dueCount],
            [t.stats.week, summary.dueWithinWeek],
            [t.stats.stability, summary.averageStability.toFixed(1)],
            [t.todayShards, `${hero.dailyShardsEarned}/${DAILY_SHARD_CAP}`],
            [t.reserveShards, hero.reserveShards],
          ]}
        />
      </Section>

      <Section title={t.streak(currentStreak(hero, new Date()))}>
        <p className="text-fg-muted">{t.streakNote}</p>
        <p className="text-fg-muted">{t.stats.wellbeingBody}</p>
      </Section>
    </div>
  );
}
