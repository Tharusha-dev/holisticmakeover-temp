/**
 * Small single-series charts for the admin dashboard: one hue, no legend (the title names the
 * series), values in text ink, a native tooltip on each mark. Every chart has a table nearby.
 */

export function WeekBars({ title, weeks, values }: { title: string; weeks: string[]; values: number[] }) {
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const fmt = (w: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(w + "T00:00:00Z"));
  return (
    <figure className="panel" style={{ margin: 0 }}>
      <figcaption className="row-between">
        <strong>{title}</strong>
        <span className="small muted">{total} in 12 weeks</span>
      </figcaption>
      <div className="spark" role="img" aria-label={`${title}, weekly: ${weeks.map((w, i) => `week of ${fmt(w)} ${values[i]}`).join(", ")}`}>
        {values.map((v, i) => (
          <div key={weeks[i]} className="b" style={{ height: `${(v / max) * 100}%` }} title={`Week of ${fmt(weeks[i])}: ${v}`}>
            {(v > 0 && (i === values.length - 1 || v === max)) && <span>{v}</span>}
          </div>
        ))}
      </div>
      <div className="spark-x" aria-hidden="true">
        {weeks.map((w, i) => (
          <span key={w}>{i % 3 === 0 || i === weeks.length - 1 ? fmt(w) : ""}</span>
        ))}
      </div>
    </figure>
  );
}

export function HBars({ title, rows, note }: { title: string; rows: { label: string; n: number; sub?: string }[]; note?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <figure className="panel" style={{ margin: 0 }}>
      <figcaption style={{ marginBottom: 10 }}>
        <strong>{title}</strong>
        {note && <div className="small muted">{note}</div>}
      </figcaption>
      {rows.length ? (
        <div className="hbars">
          {rows.map((r) => (
            <div className="hbar" key={r.label} title={`${r.label}: ${r.n}${r.sub ? " (" + r.sub + ")" : ""}`}>
              <span>{r.label}</span>
              <span className="t">
                <i style={{ width: `${(r.n / max) * 100}%` }} />
              </span>
              <span className="n">
                {r.n}
                {r.sub && <span className="small muted" style={{ fontWeight: 500 }}> {r.sub}</span>}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted small">No data yet.</p>
      )}
    </figure>
  );
}
