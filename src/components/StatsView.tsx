import type { ReactNode } from 'react';
import { BURST_SKILLS, HERO_CLASSES } from '../data/classes';
import { RARITY_ICON, RELICS } from '../data/relics';
import { summarizeRetention } from '../engine/fsrs';
import { getHeroStats } from '../engine/heroStats';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import { DAILY_SHARD_CAP } from '../storage/persistence';
import type { AppStorage } from '../types/settings';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-lg border border-slate-700 p-3">
      <h2 className="font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Items({ rows }: { rows: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 text-sm sm:grid-cols-3">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-slate-400">{label}</dt>
          <dd className="text-lg font-semibold">{value}</dd>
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
    { key: 'new', icon: '○', count: summary.newCount, color: 'bg-slate-500' },
    { key: 'learning', icon: '◐', count: summary.learningCount, color: 'bg-amber-500' },
    { key: 'review', icon: '●', count: summary.reviewCount, color: 'bg-emerald-500' },
  ] as const;

  return (
    <div className="space-y-3">
      <Section title={t.stats.hero}>
        <Items
          rows={[
            [t.level, hero.level],
            ['XP', `${formatNumber(hero.xp)}/${formatNumber(hero.xpToNext)}`],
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
          <p className="text-sm text-slate-400">{t.stats.noRelics}</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {owned.map((relic) => (
              <li key={relic.id} className="rounded border border-slate-700 p-2">
                <span className="mr-2 rounded border border-amber-700 px-1 text-xs">
                  {RARITY_ICON[relic.rarity]} {t.rarity[relic.rarity]}
                </span>
                <span className="font-medium">
                  {relic.name[language]} {t.level}
                  {hero.relicLevels[relic.id]}
                </span>
                <p className="text-slate-400">{relic.description[language]}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t.stats.classes}>
        <ul className="text-sm">
          {HERO_CLASSES.filter((c) => hero.unlockedClasses.includes(c.id)).map((c) => (
            <li key={c.id}>
              {c.id === hero.activeClassId ? `✓ [${t.equipped}] ` : ''}
              {t.classNames[c.id]}
              {t.sep}
              {t.classEffects[c.id]}
            </li>
          ))}
        </ul>
        <h3 className="font-semibold">{t.stats.skills}</h3>
        <ul className="text-sm">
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
        <div className="flex h-3 overflow-hidden rounded bg-slate-800" aria-hidden>
          {states.map((s) => (
            <div
              key={s.key}
              className={`${s.color} border-r-2 border-slate-950`}
              style={{ width: `${summary.total ? (s.count / summary.total) * 100 : 0}%` }}
            />
          ))}
        </div>
        <p className="flex flex-wrap gap-x-3 text-sm">
          {states.map((s) => (
            <span key={s.key}>
              {s.icon} {t.stats.states[s.key]} {s.count} ({summary.total ? pct(s.count / summary.total) : '0%'})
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

      <Section title={t.stats.wellbeingTitle}>
        <p className="text-sm text-slate-400">{t.stats.wellbeingBody}</p>
      </Section>
    </div>
  );
}
