import { useState } from 'react';
import { addToTarget } from '../engine/deck';
import type { Messages } from '../i18n';
import { DEMO_CONTENT, type DemoTopic } from '../services/demoContent';
import { demoGenerate, generateCards, GeminiError, type GeminiErrorCode } from '../services/gemini';
import type { CardDraft } from '../types/card';
import type { AppStorage } from '../types/settings';
import { isTargetReady, TargetDeckSelect } from './TargetDeckSelect';
import { Button, FIELD, Modal } from './ui';

export function AIGeneratorModal({
  t,
  data,
  onData,
  onClose,
}: {
  t: Messages;
  data: AppStorage;
  onData: (update: (data: AppStorage) => AppStorage) => void;
  onClose: () => void;
}) {
  const [keyInput, setKeyInput] = useState('');
  const [notes, setNotes] = useState('');
  const [topic, setTopic] = useState<DemoTopic>('cs');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<GeminiErrorCode | null>(null);
  const [drafts, setDrafts] = useState<CardDraft[]>([]);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [target, setTarget] = useState({ deckId: '', title: '' });
  const [added, setAdded] = useState<number | null>(null);
  const { apiKey, language } = data;

  const run = async (request: () => Promise<CardDraft[]>) => {
    setLoading(true);
    setError(null);
    setAdded(null);
    setDrafts([]);
    try {
      const cards = await request();
      setDrafts(cards);
      setSelected(cards.map(() => true));
    } catch (e) {
      console.warn('AI generation failed', e);
      setError(e instanceof GeminiError ? e.code : 'network');
    } finally {
      setLoading(false);
    }
  };

  const chosen = drafts.filter((_, i) => selected[i]);
  const add = () => {
    onData((d) => addToTarget(d, target, chosen, new Date()));
    setAdded(chosen.length);
    setDrafts([]);
  };

  return (
    <Modal title={t.ai.title} onClose={onClose}>
      <div className="space-y-4">
        <section className="space-y-2">
          {apiKey ? (
            <p className="flex flex-wrap items-center gap-2">
              ✓ {t.ai.keySaved}
              <Button onClick={() => onData((d) => ({ ...d, apiKey: undefined }))}>{t.ai.removeKey}</Button>
            </p>
          ) : (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!keyInput.trim()) return;
                onData((d) => ({ ...d, apiKey: keyInput.trim() }));
                setKeyInput('');
              }}
            >
              <label className="min-w-0 flex-1 basis-40">
                {t.ai.apiKey}
                <input
                  type="password"
                  autoComplete="off"
                  enterKeyHint="done"
                  className={`${FIELD} mt-1 w-full`}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                />
              </label>
              <Button type="submit" className="w-full sm:w-auto">
                {t.ai.saveKey}
              </Button>
            </form>
          )}
          <p className="text-sm text-fg-muted">{t.ai.keyNote}</p>
        </section>

        {apiKey ? (
          <section className="space-y-2">
            <label className="block">
              {t.ai.notes}
              <textarea className={`${FIELD} mt-1 w-full`} rows={8} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <Button
              primary
              className="w-full sm:w-auto"
              disabled={loading || !notes.trim()}
              onClick={() => run(() => generateCards(notes, { apiKey, language }))}
            >
              {t.ai.generate}
            </Button>
          </section>
        ) : (
          <section className="space-y-2 rounded border border-shard p-3">
            <h3 className="font-bold">✦ {t.ai.demoTitle}</h3>
            <p className="text-fg-muted">{t.ai.demoNote}</p>
            <label className="block">
              {t.ai.sample}{' '}
              <select className={FIELD} value={topic} onChange={(e) => setTopic(e.target.value as DemoTopic)}>
                {(Object.keys(DEMO_CONTENT) as DemoTopic[]).map((id) => (
                  <option key={id} value={id}>
                    {t.ai.topics[id]}
                  </option>
                ))}
              </select>
            </label>
            <pre className="max-h-40 overflow-auto rounded bg-surface-raised p-2 text-sm whitespace-pre-wrap">
              {DEMO_CONTENT[topic][language].notes}
            </pre>
            <Button primary className="w-full sm:w-auto" disabled={loading} onClick={() => run(() => demoGenerate(topic, language))}>
              {t.ai.demoButton}
            </Button>
          </section>
        )}

        <div aria-live="polite">
          {loading && <p className="animate-pulse">✦ {t.ai.loading}</p>}
          {error && <p className="text-danger">⚠ {t.ai.errors[error]}</p>}
          {added !== null && (
            <p className="text-ok tabular-nums">
              ✓ {t.ai.added}
              {t.sep}
              {added}
            </p>
          )}
        </div>

        {drafts.length > 0 && (
          <section className="space-y-2">
            <h3 className="font-bold">{t.ai.preview}</h3>
            <ul className="max-h-[40svh] divide-y divide-line overflow-y-auto pr-1">
              {drafts.map((draft, i) => (
                <li key={i}>
                  <label className="flex min-h-[44px] items-start gap-3 py-2">
                    <input
                      type="checkbox"
                      className="mt-1 size-5 shrink-0"
                      checked={selected[i] ?? false}
                      onChange={(e) => setSelected(selected.map((v, j) => (j === i ? e.target.checked : v)))}
                    />
                    <span className="min-w-0">
                      <span className="mr-2 inline-block rounded border border-line-strong px-2 text-sm">
                        {draft.cardType === 'problem' ? t.decks.problem : t.decks.flashcard}
                      </span>
                      {draft.prompt}
                      <span className="block text-fg-muted">
                        {t.answerLabel}
                        {t.sep}
                        {draft.answer}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 生成プレビューだけがスクロールし、操作フッターは常に見える */}
        <div className="sticky bottom-0 -mx-4 -mb-[calc(1rem+env(safe-area-inset-bottom,0px))] space-y-2 border-t border-line bg-surface px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
          {drafts.length > 0 && <TargetDeckSelect t={t} decks={data.decks} target={target} onChange={setTarget} />}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {drafts.length > 0 && (
              <Button primary disabled={chosen.length === 0 || !isTargetReady(target)} onClick={add}>
                {t.ai.addSelected} ({chosen.length})
              </Button>
            )}
            <Button onClick={onClose}>{t.close}</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
