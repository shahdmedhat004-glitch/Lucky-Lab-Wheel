import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { WHEEL_WEDGES, WEDGE_ANGLE, WEDGE_COLORS, finalRotation } from "@/lib/wheel";
import { exportSpinsCsv, spinWheel } from "@/lib/spins.functions";
import gymLogo from "@/assets/golds-gym-logo.png.asset.json";
import labLogo from "@/assets/tarek-lab-logo.png.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Spin & Win — Tarek Lab x Gold's Gym Elite" },
      { name: "description", content: "Spin the wheel to win a Tarek Lab laboratory offer." },
      { property: "og:title", content: "Spin & Win — Tarek Lab x Gold's Gym Elite" },
      { property: "og:description", content: "Spin the wheel to win a Tarek Lab laboratory offer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const SIZE = 400;
const R = SIZE / 2;

function wedgePath(i: number) {
  const a0 = ((i * WEDGE_ANGLE - 90) * Math.PI) / 180;
  const a1 = (((i + 1) * WEDGE_ANGLE - 90) * Math.PI) / 180;
  return `M${R},${R} L${R + R * Math.cos(a0)},${R + R * Math.sin(a0)} A${R},${R} 0 0 1 ${R + R * Math.cos(a1)},${R + R * Math.sin(a1)} Z`;
}

function Index() {
  const spin = useServerFn(spinWheel);
  const exportFn = useServerFn(exportSpinsCsv);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ prize: string; description: string } | null>(null);
  const [pw, setPw] = useState("");
  const [exportMsg, setExportMsg] = useState("");

  const m = useMutation({
    mutationFn: spin,
    onSuccess: (r) => {
      setSpinning(true);
      setRotation((cur) => finalRotation(cur, r.wedgeIndex));
      window.setTimeout(() => {
        setSpinning(false);
        setResult({ prize: r.prize, description: r.description });
      }, 5200);
    },
  });

  const ex = useMutation({
    mutationFn: exportFn,
    onSuccess: (r) => {
      if (!r.ok) return setExportMsg("Wrong password.");
      const url = URL.createObjectURL(new Blob(["\uFEFF" + r.csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "spins.csv";
      a.click();
      URL.revokeObjectURL(url);
      setExportMsg("Downloaded.");
    },
  });

  const busy = m.isPending || spinning;

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-8 text-white">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6">
        <div className="flex items-center gap-6 rounded-2xl bg-white px-6 py-3">
          <img src={labLogo.url} alt="Tarek Lab" className="h-14 w-auto" />
          <span className="text-2xl text-neutral-400">×</span>
          <img src={gymLogo.url} alt="Gold's Gym Elite Shaikh Zayed" className="h-14 w-auto" />
        </div>
        <h1 className="text-center text-4xl font-black uppercase tracking-tight">Spin &amp; Win</h1>

        <div className="relative" style={{ width: "min(90vw, 400px)", aspectRatio: "1" }}>
          <div className="absolute left-1/2 -top-2 z-10 h-0 w-0 -translate-x-1/2 border-x-[16px] border-t-[30px] border-x-transparent border-t-yellow-400" />
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="h-full w-full rounded-full border-8 border-yellow-500 shadow-2xl"
            style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? "transform 5s cubic-bezier(0.17,0.67,0.12,0.99)" : "none" }}
          >
            {WHEEL_WEDGES.map((label, i) => {
              const mid = i * WEDGE_ANGLE + WEDGE_ANGLE / 2;
              return (
                <g key={i}>
                  <path d={wedgePath(i)} fill={WEDGE_COLORS[i % WEDGE_COLORS.length]} stroke="#fff" strokeWidth={2} />
                  <text
                    x={R + R * 0.58}
                    y={R + 5}
                    transform={`rotate(${mid - 90} ${R} ${R})`}
                    fill="#fff"
                    fontSize={14}
                    fontWeight={700}
                    textAnchor="middle"
                  >
                    {label}
                  </text>
                </g>
              );
            })}
            <circle cx={R} cy={R} r={28} fill="#d4a017" stroke="#fff" strokeWidth={4} />
          </svg>
        </div>

        {result ? (
          <div className="w-full rounded-2xl bg-yellow-400 p-6 text-center text-neutral-950">
            <p className="text-sm font-bold uppercase">You won</p>
            <p className="text-3xl font-black">{result.prize}</p>
            <p className="mt-2">{result.description}</p>
            <p className="mt-3 text-sm">Show this screen at Tarek Lab to redeem.</p>
          </div>
        ) : (
          <form
            className="flex w-full flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              m.mutate({ data: { name, phone } });
            }}
          >
            <input required maxLength={100} placeholder="Your name" aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg bg-neutral-800 px-4 py-3" />
            <input required minLength={5} maxLength={30} type="tel" placeholder="Phone number" aria-label="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-lg bg-neutral-800 px-4 py-3" />
            <button disabled={busy} className="rounded-lg bg-yellow-400 py-3 text-lg font-black uppercase text-neutral-950 disabled:opacity-60">
              {busy ? "Spinning…" : "Spin"}
            </button>
            {m.isError && <p className="text-red-400">Something went wrong. Please try again.</p>}
          </form>
        )}

        <details className="w-full text-sm text-neutral-400">
          <summary className="cursor-pointer">Staff: export results</summary>
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); setExportMsg(""); ex.mutate({ data: { password: pw } }); }}>
            <input type="password" aria-label="Staff password" placeholder="Staff password" value={pw} onChange={(e) => setPw(e.target.value)} className="flex-1 rounded-lg bg-neutral-800 px-3 py-2 text-white" />
            <button className="rounded-lg bg-neutral-700 px-4 py-2 text-white">Download CSV</button>
          </form>
          {exportMsg && <p className="mt-1">{exportMsg}</p>}
        </details>
      </div>
    </main>
  );
}
