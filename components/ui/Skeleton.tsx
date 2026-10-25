/**
 * Loading skeletons shaped like the content they stand in for. Purely visual: each wrapper carries
 * aria-busy and a hidden "Loading" label for screen readers.
 */

type CSS = React.CSSProperties;

export function Sk({ w = "100%", h, className = "", style }: { w?: number | string; h?: number | string; className?: string; style?: CSS }) {
  return <span className={"skel " + className} style={{ width: w, height: h, ...style }} aria-hidden="true" />;
}

function Busy({ children, className, style }: { children: React.ReactNode; className?: string; style?: CSS }) {
  return (
    <div className={className} style={style} aria-busy="true">
      <span className="sr">Loading</span>
      {children}
    </div>
  );
}

export function SkHead({ crumbs }: { crumbs?: boolean }) {
  return (
    <div className="pg-head skel-stack" style={{ marginBottom: 22 }}>
      {crumbs && <Sk className="line" w={180} />}
      <Sk className="title" w="min(420px, 80%)" />
      <Sk className="line" w="min(560px, 95%)" />
    </div>
  );
}

export function SkPanel({ lines = 4, title = true, height }: { lines?: number; title?: boolean; height?: number }) {
  return (
    <div className="panel skel-stack">
      {title && <Sk className="title" w="40%" h={22} />}
      {height ? <Sk h={height} /> : Array.from({ length: lines }, (_, i) => <Sk key={i} className="line" w={`${92 - ((i * 17) % 35)}%`} />)}
    </div>
  );
}

export function SkKpis({ n = 4 }: { n?: number }) {
  return (
    <div className="kpis">
      {Array.from({ length: n }, (_, i) => (
        <div className="kpi skel-stack" key={i}>
          <Sk className="line" w="50%" />
          <Sk h={30} w="60%" />
          <Sk className="line" w="80%" />
        </div>
      ))}
    </div>
  );
}

export function SkTable({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="tbl-wrap" style={{ padding: 14 }}>
      <div className="skel-stack">
        {Array.from({ length: rows + 1 }, (_, r) => (
          <div key={r} style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gap: 14 }}>
            {Array.from({ length: cols }, (_, c) => (
              <Sk key={c} className="line" h={r === 0 ? 10 : 14} w={r === 0 ? "55%" : `${85 - ((r * 7 + c * 13) % 40)}%`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkCards({ n = 6 }: { n?: number }) {
  return (
    <div className="res-grid">
      {Array.from({ length: n }, (_, i) => (
        <div className="card" key={i}>
          <div className="card-top">
            <Sk w={64} h={64} style={{ borderRadius: 16, flex: "none" }} />
            <div className="skel-stack" style={{ flex: 1 }}>
              <Sk className="line" w="70%" h={16} />
              <Sk className="line" w="40%" />
            </div>
          </div>
          <div className="skel-row">
            <Sk className="pill" w={90} h={24} />
            <Sk className="pill" w={110} h={24} />
            <Sk className="pill" w={70} h={24} />
          </div>
          <Sk className="line" w="85%" />
          <Sk className="line" w="60%" />
          <div className="card-foot">
            <Sk className="pill" w={90} h={24} />
            <Sk w={110} h={38} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkSearchPage() {
  return (
    <Busy>
      <SkHead crumbs />
      <div className="skel-row" style={{ marginBottom: 18 }}>
        {[60, 90, 110, 80, 100].map((w, i) => (
          <Sk key={i} className="pill" w={w} />
        ))}
      </div>
      <div className="dir-layout">
        <div className="filters skel-stack" style={{ padding: 20 }}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skel-stack" style={{ gap: 6 }}>
              <Sk className="line" w="40%" h={10} />
              <Sk h={42} />
            </div>
          ))}
        </div>
        <div>
          <Sk className="line" w={160} h={16} style={{ marginBottom: 14 }} />
          <SkCards />
        </div>
      </div>
    </Busy>
  );
}

export function SkProfilePage() {
  return (
    <Busy className="wrap page">
      <Sk className="line" w={260} style={{ marginBottom: 22 }} />
      <div className="prof-hero">
        <Sk w="clamp(96px,16vw,148px)" style={{ aspectRatio: "1", borderRadius: 24 }} />
        <div className="skel-stack">
          <Sk className="title" w="min(360px, 80%)" h={40} />
          <Sk className="line" w={200} />
          <Sk className="pill" w={100} h={26} />
        </div>
      </div>
      <div className="prof-grid">
        <div className="stack">
          <SkPanel lines={5} />
          <SkPanel lines={4} />
          <div className="panel skel-stack">
            <Sk className="title" w="30%" h={22} />
            <div className="gallery">
              {Array.from({ length: 4 }, (_, i) => (
                <Sk key={i} style={{ aspectRatio: "4/3", borderRadius: 14 }} />
              ))}
            </div>
          </div>
        </div>
        <SkPanel lines={3} />
      </div>
    </Busy>
  );
}

/** Generic dashboard or admin page: heading, stat tiles and panels. */
export function SkDashPage({ kpis = false, table = false }: { kpis?: boolean; table?: boolean }) {
  return (
    <Busy className="stack">
      <SkHead />
      {kpis && <SkKpis />}
      {table ? <SkTable /> : <SkPanel lines={5} />}
      <SkPanel lines={3} />
    </Busy>
  );
}

export function SkNav() {
  return (
    <nav className="snav skel-stack" aria-busy="true">
      <Sk className="line" w="70%" style={{ margin: "8px 12px" }} />
      {Array.from({ length: 6 }, (_, i) => (
        <Sk key={i} h={34} style={{ margin: "2px 4px", width: "auto" }} />
      ))}
    </nav>
  );
}

export function SkCalendar() {
  return (
    <Busy className="cal">
      <div>
        <div className="cal-bar">
          <div className="skel-row">
            <Sk className="circle" w={40} h={40} />
            <Sk className="circle" w={40} h={40} />
            <Sk className="title" w={180} h={26} />
          </div>
          <Sk className="pill" w={190} h={40} />
        </div>
        <div className="mgrid">
          {Array.from({ length: 42 }, (_, i) => (
            <div key={i} className="mday" style={{ cursor: "default" }}>
              <Sk className="circle" w={22} h={22} />
              {i % 5 === 2 && <Sk className="line" w="80%" h={10} />}
            </div>
          ))}
        </div>
      </div>
      <div className="stack">
        <SkPanel lines={3} />
        <SkPanel lines={5} />
      </div>
    </Busy>
  );
}

export function SkForm({ fields = 4 }: { fields?: number }) {
  return (
    <Busy className="panel skel-stack">
      <Sk className="title" w="45%" h={24} />
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="skel-stack" style={{ gap: 6 }}>
          <Sk className="line" w="30%" h={10} />
          <Sk h={46} />
        </div>
      ))}
      <Sk className="pill" w={160} h={44} />
    </Busy>
  );
}
