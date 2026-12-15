import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export const FIELD = 'rounded border border-slate-600 bg-slate-900 px-2 py-1';

export function Button({
  primary,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      className={`rounded border px-3 py-1.5 disabled:opacity-40 aria-pressed:bg-indigo-600 ${
        primary ? 'border-indigo-400 bg-indigo-600 font-semibold' : 'border-slate-600 hover:bg-slate-800'
      } ${className}`}
      {...props}
    />
  );
}

export function Modal({
  title,
  onClose,
  drawer,
  children,
}: {
  title: string;
  onClose?: () => void;
  drawer?: boolean; // 右端に寄せて表示する
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    // Spaceの連打でボタンを押さないよう、最初のフォーカスは枠に置く
    dialog.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      // Escの連打はonCancelを無視して閉じるので、閉じられない画面は開き直す
      onClose={() => {
        if (!ref.current?.isConnected) return;
        if (onClose) onClose();
        else ref.current.showModal();
      }}
      className={`overflow-y-auto border border-slate-600 bg-slate-900 p-4 text-slate-100 backdrop:bg-black/70 ${
        drawer ? 'my-0 mr-0 ml-auto h-full max-h-full w-[min(24rem,94vw)]' : 'm-auto max-h-[90vh] w-[min(36rem,94vw)] rounded-lg'
      }`}
    >
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      {children}
    </dialog>
  );
}

export function Bar({ value, max, label, color }: { value: number; max: number; label: string; color: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)}>
      <div className="h-2.5 overflow-hidden rounded bg-slate-800">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function StageSelect({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (stage: number) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="rounded border border-slate-600 bg-slate-900 px-2 py-1"
      >
        {Array.from({ length: max }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
    </label>
  );
}
