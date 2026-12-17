import { useState } from 'react';
import { addCards, collectTags, createDeck, deleteCard, deleteDeck, updateCard } from '../engine/deck';
import { summarizeRetention } from '../engine/fsrs';
import type { Messages } from '../i18n';
import type { CardDraft, StudyCard } from '../types/card';
import type { AppStorage } from '../types/settings';
import { AIGeneratorModal } from './AIGeneratorModal';
import { CardEditorModal } from './CardEditorModal';
import { ImportExportModal } from './ImportExportModal';
import { Button, FIELD } from './ui';

export function DecksView({
  t,
  data,
  onData,
  onRestore,
}: {
  t: Messages;
  data: AppStorage;
  onData: (update: (data: AppStorage) => AppStorage) => void;
  onRestore: (data: AppStorage) => void;
}) {
  const [title, setTitle] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ deckId: string; card?: StudyCard } | null>(null);
  const [dialog, setDialog] = useState<'ai' | 'io' | null>(null);
  const now = new Date();

  const save = (draft: CardDraft) => {
    if (!editor) return;
    const { deckId, card } = editor;
    onData((d) => (card ? updateCard(d, card.id, draft) : addCards(d, deckId, [draft], new Date())));
    setEditor(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button primary onClick={() => setDialog('ai')}>
          ✦ {t.ai.title}
        </Button>
        <Button onClick={() => setDialog('io')}>{t.decks.importExport}</Button>
      </div>

      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          const deck = createDeck(title, data.language, new Date());
          onData((d) => ({ ...d, decks: [...d.decks, deck] }));
          setOpenId(deck.id);
          setTitle('');
        }}
      >
        <input
          className={`${FIELD} min-w-0 flex-1`}
          aria-label={t.decks.newDeck}
          placeholder={t.decks.newDeck}
          enterKeyHint="done"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Button type="submit" disabled={!title.trim()}>
          {t.decks.create}
        </Button>
      </form>

      <ul className="space-y-4">
        {data.decks.map((deck) => {
          const cards = data.cards.filter((c) => c.deckId === deck.id);
          const problems = cards.filter((c) => c.cardType === 'problem').length;
          const open = openId === deck.id;
          return (
            <li key={deck.id} className="space-y-3 rounded-lg border border-line bg-surface p-4">
              <h2 className="text-lg font-bold">{deck.title}</h2>
              {deck.description && <p className="text-fg-muted">{deck.description}</p>}
              <p className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                <span>
                  {t.decks.cardCount} {cards.length}
                </span>
                <span>
                  ⏰ {t.decks.due} {summarizeRetention(cards, now).dueCount}
                </span>
                <span>
                  ▣ {t.decks.flashcard} {cards.length - problems}
                </span>
                <span>
                  ✎ {t.decks.problem} {problems}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                <Button aria-expanded={open} onClick={() => setOpenId(open ? null : deck.id)}>
                  {t.decks.open}
                </Button>
                <Button onClick={() => setEditor({ deckId: deck.id })}>{t.decks.addCard}</Button>
                <Button
                  onClick={() => {
                    if (window.confirm(t.decks.confirmDeleteDeck)) onData((d) => deleteDeck(d, deck.id));
                  }}
                >
                  {t.decks.deleteDeck}
                </Button>
              </div>
              {open &&
                (cards.length === 0 ? (
                  <p className="text-fg-muted">{t.decks.noCards}</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {cards.map((card) => (
                      <li key={card.id} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="rounded border border-line-strong px-2 text-sm">
                          {card.cardType === 'problem' ? t.decks.problem : t.decks.flashcard}
                        </span>
                        <span className="min-w-40 flex-1 basis-40">{card.prompt}</span>
                        <Button onClick={() => setEditor({ deckId: deck.id, card })}>{t.decks.edit}</Button>
                        <Button
                          onClick={() => {
                            if (window.confirm(t.decks.confirmDeleteCard)) onData((d) => deleteCard(d, card.id));
                          }}
                        >
                          {t.decks.delete}
                        </Button>
                      </li>
                    ))}
                  </ul>
                ))}
            </li>
          );
        })}
      </ul>

      {editor && <CardEditorModal t={t} allTags={collectTags(data.cards)} card={editor.card} onSave={save} onClose={() => setEditor(null)} />}
      {dialog === 'ai' && <AIGeneratorModal t={t} data={data} onData={onData} onClose={() => setDialog(null)} />}
      {dialog === 'io' && (
        <ImportExportModal t={t} data={data} onData={onData} onRestore={onRestore} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}
