import { useMemo, useState, type ChangeEvent } from 'react';
import { addToTarget } from '../engine/deck';
import type { Messages } from '../i18n';
import {
  decodeText,
  exportBackup,
  MAX_IMPORT_BYTES,
  parseBackup,
  parseCardTable,
  type BackupError,
} from '../services/importer';
import { toLocalDate } from '../storage/persistence';
import type { AppStorage } from '../types/settings';
import { isTargetReady, TargetDeckSelect } from './TargetDeckSelect';
import { Button, FIELD, Modal } from './ui';

const PREVIEW_ROWS = 20;
const DELIMITER_NAMES: Record<string, 'tab' | 'comma' | 'semicolon'> = { '\t': 'tab', ',': 'comma', ';': 'semicolon' };

type Notice = { error: boolean; text: string };

export function ImportExportModal({
  t,
  data,
  onData,
  onRestore,
  onClose,
}: {
  t: Messages;
  data: AppStorage;
  onData: (update: (data: AppStorage) => AppStorage) => void;
  onRestore: (data: AppStorage) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [target, setTarget] = useState({ deckId: '', title: '' });
  const [notice, setNotice] = useState<Notice | null>(null);
  const result = useMemo(() => (text.trim() ? parseCardTable(text) : null), [text]);

  const readFile = async (e: ChangeEvent<HTMLInputElement>, use: (content: string) => void) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setNotice(null);
    if (file.size > MAX_IMPORT_BYTES) setNotice({ error: true, text: t.io.tooLarge });
    else use(decodeText(await file.arrayBuffer()));
    input.value = ''; // 同じファイルをもう一度選べるようにする
  };

  const importCards = () => {
    if (!result) return;
    onData((d) => addToTarget(d, target, result.cards, new Date()));
    setNotice({ error: false, text: `${t.io.imported}${t.sep}${result.cards.length}` });
    setText('');
    setTarget({ deckId: '', title: '' });
  };

  const download = () => {
    const now = new Date();
    const url = URL.createObjectURL(new Blob([exportBackup(data, now)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `recall-rogue-backup-${toLocalDate(now)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const restore = (content: string) => {
    const parsed = parseBackup(content, new Date());
    if (!parsed.ok) {
      const error: BackupError = parsed.error;
      setNotice({ error: true, text: t.io.errors[error] });
    } else if (window.confirm(t.io.confirmRestore)) {
      onRestore(parsed.data);
      setNotice({ error: false, text: t.io.restored });
    }
  };

  return (
    <Modal title={t.io.title} onClose={onClose}>
      <div className="space-y-4">
        {notice && (
          <p className={notice.error ? 'text-danger' : 'text-ok'} role="status">
            {notice.error ? '⚠' : '✓'} {notice.text}
          </p>
        )}

        <section className="space-y-2">
          <h3 className="font-bold">{t.io.csvTitle}</h3>
          <p className="text-fg-muted">{t.io.csvHelp}</p>
          <label className="block">
            {t.io.file}{' '}
            <input type="file" accept=".csv,.tsv,.txt" className="max-w-full" onChange={(e) => readFile(e, setText)} />
          </label>
          <textarea
            className={`${FIELD} w-full font-mono`}
            rows={5}
            aria-label={t.io.paste}
            placeholder={t.io.paste}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {result && (
            <>
              <p className="tabular-nums">
                {t.io.found}
                {t.sep}
                {result.cards.length} ・ {t.io.skipped}
                {t.sep}
                {result.skipped} ・ {t.io.delimiter}
                {t.sep}
                {t.io.delimiters[DELIMITER_NAMES[result.delimiter] ?? 'other']}
              </p>
              <div className="max-h-48 overflow-auto overscroll-contain rounded border border-line">
                <table className="w-full text-left">
                  <thead>
                    <tr>
                      <th className="p-2">{t.editor.prompt}</th>
                      <th className="p-2">{t.editor.answer}</th>
                      <th className="p-2">{t.editor.cardType}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.cards.slice(0, PREVIEW_ROWS).map((card, i) => (
                      <tr key={i} className="border-t border-line align-top">
                        <td className="p-2">{card.prompt}</td>
                        <td className="p-2">{card.answer}</td>
                        <td className="p-2">{card.cardType === 'problem' ? t.decks.problem : t.decks.flashcard}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <TargetDeckSelect t={t} decks={data.decks} target={target} onChange={setTarget} />
              <Button primary className="w-full sm:w-auto" disabled={result.cards.length === 0 || !isTargetReady(target)} onClick={importCards}>
                {t.io.import}
              </Button>
            </>
          )}
        </section>

        <section className="space-y-2 border-t border-line pt-4">
          <h3 className="font-bold">{t.io.jsonTitle}</h3>
          <Button className="w-full sm:w-auto" onClick={download}>
            {t.io.export}
          </Button>
          <label className="block">
            {t.io.restore}{' '}
            <input type="file" accept=".json,application/json" className="max-w-full" onChange={(e) => readFile(e, restore)} />
          </label>
        </section>

        <Button className="w-full sm:w-auto" onClick={onClose}>
          {t.close}
        </Button>
      </div>
    </Modal>
  );
}
