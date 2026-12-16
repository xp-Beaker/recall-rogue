import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export const FIELD =
  'min-h-[44px] rounded border border-line-strong bg-surface px-3 py-2 text-fg placeholder:text-fg-muted';

// 次にやる操作は primary（--accent塗り）を画面に1つだけ置く。選択中（aria-pressed）は --fg で反転する
export function Button({
  primary,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded border px-4 py-2 text-center leading-tight disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:font-bold aria-pressed:text-bg ${
        primary
          ? 'border-accent bg-accent font-bold text-accent-fg enabled:hover:brightness-110 enabled:active:brightness-95'
          : 'border-line-strong text-fg [&:enabled:not([aria-pressed=true])]:hover:bg-surface-raised [&:enabled:not([aria-pressed=true])]:active:bg-line'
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
      className={`overflow-x-hidden overflow-y-auto border border-line-strong bg-surface px-4 pb-4 text-fg backdrop:bg-black/70 ${
        drawer
          ? 'my-0 mr-0 ml-auto h-full max-h-full w-[min(24rem,100vw)]'
          : 'm-auto max-h-[90vh] w-[min(36rem,calc(100vw-2rem))] rounded-lg'
      }`}
    >
      <div className="sticky top-0 z-10 mb-3 flex items-center justify-between gap-2 border-b border-line bg-surface pt-4 pb-2">
        <h2 className="min-w-0 text-xl font-bold">{title}</h2>
        {onClose && (
          <button
            type="button"
            aria-label="×"
            onClick={onClose}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded border border-line-strong text-2xl leading-none hover:bg-surface-raised"
          >
            ×
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
}

export function Bar({ value, max, label, color }: { value: number; max: number; label: string; color: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)}>
      <div className="h-3 overflow-hidden rounded bg-surface-raised">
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
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${FIELD} tabular-nums`}>
        {Array.from({ length: max }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
    </label>
  );
}
