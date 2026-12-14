export function PreviewView({ title, note, items }: { title: string; note: string; items: string[] }) {
  return (
    <section className="rounded-lg border border-dashed border-slate-600 p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="text-sm text-slate-400">{note}</p>
      <ul className="mt-2 list-disc pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
