"use client";

/**
 * «پیش‌نمایش گردونه» — admin preview of the wheel card at both placements
 * (directive §7.3: «پیش‌نمایش خانه، کشف، موبایل و دسکتاپ»).
 *
 * Pure presentation: it renders the same SVG face the product uses (12 or 8
 * segments, fixed pointer at 12 o'clock, brand hub) inside the home and
 * discover card layouts, at desktop and mobile widths. It never spins, never
 * calls the server and never consumes a quota.
 */

const PALETTE = {
  cream: "#FFF9EF",
  honey: "#D2A44B",
  champagne: "#F2DFB6",
  petrol: "#174D49",
  ink: "#26231E",
  white: "#FFFFFF",
} as const;

function WheelFace({ size, design }: { size: number; design: "twelve" | "eight" }) {
  const r = 100;
  const cx = 110;
  const cy = 110;
  const count = design === "twelve" ? 12 : 8;
  const seg = 360 / count;
  const colors = [PALETTE.cream, PALETTE.honey, PALETTE.champagne, PALETTE.petrol];
  const polar = (deg: number, radius: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };
  const paths = Array.from({ length: count }, (_, i) => {
    const p0 = polar(i * seg, r);
    const p1 = polar((i + 1) * seg, r);
    return (
      <path
        key={i}
        d={`M ${cx} ${cy} L ${p0.x} ${p0.y} A ${r} ${r} 0 0 1 ${p1.x} ${p1.y} Z`}
        fill={colors[i % colors.length]}
        stroke={PALETTE.white}
        strokeWidth="1.5"
      />
    );
  });
  const motifSize = design === "twelve" ? 15 : 22;
  const motifRadius = design === "twelve" ? 68 : 64;
  return (
    <svg viewBox="0 0 220 220" width={size} height={size} aria-hidden="true">
      <circle cx={cx} cy={cy} r={r + 6} fill="none" stroke={PALETTE.honey} strokeWidth="2" />
      <circle cx={cx} cy={cy} r={r + 2} fill="none" stroke={PALETTE.champagne} strokeWidth="1" />
      {paths}
      {Array.from({ length: count }, (_, i) => {
        const p = polar(i * seg + seg / 2, motifRadius);
        const onDark = i % colors.length === 3;
        const stroke = onDark ? PALETTE.cream : PALETTE.ink;
        return (
          <g
            key={i}
            transform={`translate(${p.x - motifSize / 2} ${p.y - motifSize / 2})`}
            stroke={stroke}
            fill="none"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {i % 4 === 0 && <circle cx={motifSize / 2} cy={motifSize / 2} r={motifSize / 2 - 1} />}
            {i % 4 === 1 && (
              <>
                <rect x="2" y="4" width={motifSize - 4} height={motifSize - 6} rx="2" />
                <path d={`M 2 8 H ${motifSize - 2} M 6 2 V 6 M ${motifSize - 6} 2 V 6`} />
              </>
            )}
            {i % 4 === 2 && (
              <path d={`M 3 ${motifSize - 3} C 8 4, ${motifSize - 8} ${motifSize - 4}, ${motifSize - 3} 3`} />
            )}
            {i % 4 === 3 && (
              <>
                <rect x="2" y="5" width={motifSize - 4} height={motifSize - 8} rx="2" />
                <circle cx={motifSize / 2} cy={motifSize / 2 + 1} r="3" />
              </>
            )}
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="18" fill={PALETTE.white} stroke={PALETTE.honey} strokeWidth="3" />
      <circle cx={cx} cy={cy} r="6" fill={PALETTE.honey} />
    </svg>
  );
}

function Pointer() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 2 L20 14 L12 11 L4 14 Z" fill={PALETTE.petrol} stroke={PALETTE.white} strokeWidth="1.5" />
    </svg>
  );
}

function Card({
  placement,
  design,
  width,
}: {
  placement: "home" | "discover";
  design: "twelve" | "eight";
  width: number;
}) {
  const isHome = placement === "home";
  const wheelSize = isHome ? Math.min(208, Math.round(width * 0.42)) : Math.min(148, Math.round(width * 0.34));
  return (
    <div
      style={{
        width,
        display: "flex",
        gap: 12,
        alignItems: "center",
        padding: 14,
        borderRadius: 18,
        background: PALETTE.cream,
        border: `1px solid ${PALETTE.champagne}`,
        direction: "rtl",
      }}
    >
      <div style={{ flex: "1 1 55%", minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: isHome ? 18 : 15, color: PALETTE.ink }}>
          غافلگیرم کن
        </div>
        <div style={{ fontSize: isHome ? 13 : 12, color: PALETTE.ink, opacity: 0.75, marginTop: 4 }}>
          مناسب خودت، ولی رندوم
        </div>
        <div
          style={{
            display: "inline-block",
            marginTop: 10,
            padding: "8px 16px",
            borderRadius: 999,
            background: PALETTE.honey,
            color: PALETTE.ink,
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          بچرخون
        </div>
      </div>
      <div style={{ flex: "0 0 45%", position: "relative", display: "grid", placeItems: "center" }}>
        <div style={{ position: "absolute", top: -6, zIndex: 1 }}>
          <Pointer />
        </div>
        <WheelFace size={wheelSize} design={design} />
      </div>
    </div>
  );
}

export function WheelPreview({ design }: { design: "twelve" | "eight" }) {
  return (
    <div className="stack">
      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>پیش‌نمایش گردونه</h2>
            <p>بدون چرخش، بدون درخواست سرور و بدون مصرف سهمیه</p>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
          <div>
            <p className="muted">خانه — دسکتاپ</p>
            <Card placement="home" design={design} width={520} />
          </div>
          <div>
            <p className="muted">کشف — دسکتاپ</p>
            <Card placement="discover" design={design} width={420} />
          </div>
          <div>
            <p className="muted">خانه — موبایل</p>
            <Card placement="home" design={design} width={320} />
          </div>
          <div>
            <p className="muted">کشف — موبایل</p>
            <Card placement="discover" design={design} width={320} />
          </div>
        </div>
      </section>
    </div>
  );
}
