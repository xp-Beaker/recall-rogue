import { useEffect, useRef, useState } from 'react';
import { BREAK_AFTER_MS, createSession, snooze, tickSession } from '../engine/wellbeing';
import type { Messages } from '../i18n';
import { Button } from './ui';

// 25分続けて使ったら休憩を勧める。戦闘は止めない
export function WellbeingBanner({ t }: { t: Messages }) {
  const session = useRef(createSession(Date.now()));
  const [due, setDue] = useState(false);

  useEffect(() => {
    const check = () => {
      session.current = tickSession(session.current, Date.now(), !document.hidden);
      setDue(session.current.activeMs >= BREAK_AFTER_MS);
    };
    const timer = window.setInterval(check, 10_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  if (!due) return null;
  return (
    <aside
      role="status"
      className="fixed inset-x-4 bottom-4 z-10 mx-auto max-w-md space-y-2 rounded-lg border-2 border-ok bg-surface p-4 shadow-xl"
    >
      <p className="font-bold">☕ {t.wellbeing.title}</p>
      <p>{t.wellbeing.body}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            session.current = createSession(Date.now());
            setDue(false);
          }}
        >
          {t.wellbeing.close}
        </Button>
        <Button
          onClick={() => {
            session.current = snooze(session.current);
            setDue(false);
          }}
        >
          {t.wellbeing.later}
        </Button>
      </div>
    </aside>
  );
}
