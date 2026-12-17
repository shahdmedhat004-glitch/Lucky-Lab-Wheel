import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { BrandLockup } from "@/components/brand-lockup";
import { getSpinState, savePrize, spinWheel } from "@/lib/spins.functions";
import { isValidEgyptianPhone, isValidPlayerName } from "@/lib/validation";
import {
  WEDGE_ANGLE,
  WEDGE_COLORS,
  WEDGE_TEXT_COLORS,
  WHEEL_WEDGES,
  finalRotation,
} from "@/lib/wheel";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Spin the wheel — Lucky Lab Wheel" },
      { name: "description", content: "Enter your name and number, spin, and see your prize." },
      { property: "og:title", content: "Spin the wheel — Lucky Lab Wheel" },
      {
        property: "og:description",
        content: "Enter your name and number, spin, and see your prize.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlayerPage,
});

const SIZE = 400;
const RADIUS = SIZE / 2;

type SpinResult = {
  token: string;
  name: string;
  phone: string;
  prize: string;
  description: string;
};

function wedgePath(index: number): string {
  const start = ((index * WEDGE_ANGLE - 90) * Math.PI) / 180;
  const end = (((index + 1) * WEDGE_ANGLE - 90) * Math.PI) / 180;
  const x0 = RADIUS + RADIUS * Math.cos(start);
  const y0 = RADIUS + RADIUS * Math.sin(start);
  const x1 = RADIUS + RADIUS * Math.cos(end);
  const y1 = RADIUS + RADIUS * Math.sin(end);
  return `M${RADIUS},${RADIUS} L${x0},${y0} A${RADIUS},${RADIUS} 0 0 1 ${x1},${y1} Z`;
}

function PlayerPage() {
  const restore = useServerFn(getSpinState);
  const spin = useServerFn(spinWheel);
  const [sessionReady, setSessionReady] = useState(false);
  const [reservationPending, setReservationPending] = useState(false);
  const initialized = useRef(false);
  const save = useServerFn(savePrize);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [saved, setSaved] = useState(false);
  const [spinError, setSpinError] = useState("");
  const [saveError, setSaveError] = useState("");
  const timer = useRef<number | null>(null);
  const spinInFlight = useRef(false);
  const saveInFlight = useRef(false);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const restoreMutation = useMutation({
    mutationFn: restore,
    onSuccess: (state) => {
      setReservationPending(state.state === "pending");
      setSpinError("");
      setSessionReady(state.state === "ready");
      if (state.state === "result") {
        setResult(state.result);
        setSaved(state.result.saved);
        setRotation(finalRotation(0, state.result.wedgeIndex, 0));
      }
    },
    onError: () => setSpinError("Couldn’t restore your first spin. Please check again."),
  });

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      restoreMutation.mutate({});
    }
  }, [restoreMutation.mutate]);

  const spinMutation = useMutation({
    mutationFn: spin,
    onSuccess: (spinResult) => {
      if (!spinResult.ok) {
        spinInFlight.current = false;
        setSpinError(spinResult.error);
        return;
      }
      if (spinResult.restored) {
        spinInFlight.current = false;
        setResult(spinResult);
        setSaved(spinResult.saved);
        setRotation(finalRotation(0, spinResult.wedgeIndex, 0));
        return;
      }
      setSpinning(true);
      setRotation((current) => finalRotation(current, spinResult.wedgeIndex));
      timer.current = window.setTimeout(() => {
        spinInFlight.current = false;
        setSpinning(false);
        setResult({
          token: spinResult.token,
          name: spinResult.name,
          phone: spinResult.phone,
          prize: spinResult.prize,
          description: spinResult.description,
        });
      }, 4050);
    },
    onError: () => {
      spinInFlight.current = false;
      setSpinError("Something went wrong. Please try again.");
    },
  });

  const saveMutation = useMutation({
    mutationFn: save,
    onSuccess: (saveResult) => {
      if (saveResult.ok) setSaved(true);
      else setSaveError(saveResult.error);
    },
    onError: () => setSaveError("We couldn’t save your prize. Please try again."),
  });

  function handleSave() {
    if (!result || saved || saveMutation.isPending || saveInFlight.current) return;
    saveInFlight.current = true;
    setSaveError("");
    saveMutation.mutate(
      { data: { token: result.token } },
      { onSettled: () => (saveInFlight.current = false) },
    );
  }

  const nameValid = isValidPlayerName(name);
  const phoneValid = isValidEgyptianPhone(phone);
  const busy = !sessionReady || spinMutation.isPending || spinning;
  const firstName = result?.name.trim().split(/\s+/)[0] ?? "";

  return (
    <main className="min-h-screen bg-background px-4 py-7 text-foreground sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-8">
        <BrandLockup />

        <header className="text-center">
          <h1 className="text-4xl font-bold tracking-tight text-brand-navy sm:text-5xl">
            Spin the wheel
          </h1>
          <p className="mt-3 text-base text-muted-foreground sm:text-lg">
            Enter your name and number, spin, and see your prize.
          </p>
        </header>

        <div className="flex w-full flex-col items-center gap-8">
          <section className="order-2 w-full rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8">
            {result ? (
              <div
                className="text-center"
                aria-live="polite"
                role="region"
                aria-label="Prize redemption card"
              >
                <p className="text-lg font-bold text-brand-navy">Tarek Lab · Prize card</p>
                <p className="text-sm font-semibold uppercase tracking-wide text-brand-blue">
                  Your result
                </p>
                <h2 className="mt-3 break-words text-3xl font-bold text-brand-navy">
                  Congratulations, {firstName}
                </h2>
                <div className="mt-5 rounded-2xl bg-secondary px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Mobile number
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-wide text-brand-navy" dir="ltr">
                    {result.phone}
                  </p>
                </div>
                <p className="mt-7 text-4xl font-bold text-brand-blue">{result.prize}</p>
                <p className="mx-auto mt-3 max-w-sm text-muted-foreground">{result.description}</p>

                <p className="mt-4 text-sm text-muted-foreground">
                  Take a screenshot of this card and show it at Tarek Lab. Save your prize to
                  confirm it.
                </p>
                {saved ? (
                  <div className="mt-7 rounded-2xl bg-secondary p-5" role="status">
                    <p className="text-lg font-semibold text-secondary-foreground">
                      Your prize has been saved.
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Show this screen at Tarek Lab to redeem.
                    </p>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={saveMutation.isPending}
                      onClick={handleSave}
                      className="mt-7 w-full rounded-xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saveMutation.isPending ? "Saving…" : "Save my prize"}
                    </button>
                    {saveError && (
                      <p className="mt-3 text-sm text-brand-navy" role="alert">
                        {saveError}
                      </p>
                    )}
                  </>
                )}
              </div>
            ) : !sessionReady ? (
              <div className="text-center" role="status">
                <p>
                  {reservationPending
                    ? "Your first spin is still being processed. Check again to see your result."
                    : restoreMutation.isPending
                      ? "Checking your first spin…"
                      : spinError || "Checking your first spin…"}
                </p>
                {!restoreMutation.isPending && (
                  <button
                    type="button"
                    onClick={() => restoreMutation.mutate({})}
                    className="mt-5 w-full rounded-xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground"
                  >
                    Check again
                  </button>
                )}
              </div>
            ) : (
              <form
                className="flex flex-col gap-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (sessionReady && nameValid && phoneValid && !busy && !spinInFlight.current) {
                    spinInFlight.current = true;
                    setSpinError("");
                    spinMutation.mutate({ data: { name: name.trim(), phone: phone.trim() } });
                  }
                }}
              >
                <div>
                  <label htmlFor="player-name" className="mb-2 block text-sm font-semibold">
                    Name
                  </label>
                  <input
                    id="player-name"
                    required
                    maxLength={100}
                    autoComplete="name"
                    placeholder="Name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="w-full rounded-xl border border-input/30 bg-background px-4 py-3.5 text-foreground placeholder:text-muted-foreground"
                  />
                </div>
                <div>
                  <label htmlFor="mobile-number" className="mb-2 block text-sm font-semibold">
                    Mobile number
                  </label>
                  <input
                    id="mobile-number"
                    required
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    maxLength={11}
                    placeholder="Mobile number"
                    aria-describedby="mobile-help"
                    value={phone}
                    onChange={(event) =>
                      setPhone(event.target.value.replace(/\D/g, "").slice(0, 11))
                    }
                    className="w-full rounded-xl border border-input/30 bg-background px-4 py-3.5 text-foreground placeholder:text-muted-foreground"
                  />
                  <p id="mobile-help" className="mt-2 text-xs text-muted-foreground">
                    11 digits, starting with 010, 011, 012 or 015.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={!nameValid || !phoneValid || busy}
                  className="w-full rounded-xl bg-primary px-6 py-3.5 text-lg font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? "Spinning…" : "Spin"}
                </button>
                {spinError && (
                  <p className="text-center text-sm text-brand-navy" role="alert">
                    {spinError}
                  </p>
                )}
              </form>
            )}
          </section>

          <div className="order-1 mx-auto w-full">
            <div className="relative mx-auto aspect-square w-full max-w-[400px] shrink-0 rounded-full bg-secondary p-3 shadow-[var(--shadow-soft)]">
              <svg
                aria-hidden="true"
                viewBox="0 0 40 34"
                className="absolute -top-1 left-1/2 z-10 h-9 w-10 -translate-x-1/2"
              >
                <polygon points="2,0 38,0 20,34" fill="var(--color-brand-blue)" />
              </svg>
              <div className="h-full w-full overflow-hidden rounded-full">
                <svg
                  viewBox={`0 0 ${SIZE} ${SIZE}`}
                  role="img"
                  aria-label="Prize wheel with ten wedges"
                  className="h-full w-full rounded-full border-4 border-brand-blue"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transition: spinning
                      ? "transform 4s cubic-bezier(0.12, 0.65, 0.12, 1)"
                      : "none",
                  }}
                >
                  {WHEEL_WEDGES.map((label, index) => {
                    const middle = index * WEDGE_ANGLE + WEDGE_ANGLE / 2;
                    const radians = (middle * Math.PI) / 180;
                    const x = RADIUS + RADIUS * 0.58 * Math.sin(radians);
                    const y = RADIUS - RADIUS * 0.58 * Math.cos(radians);
                    const labelRotation = middle - 90;
                    return (
                      <g key={`${label}-${index}`}>
                        <path
                          d={wedgePath(index)}
                          fill={WEDGE_COLORS[index % WEDGE_COLORS.length]}
                          stroke="var(--color-brand-off-white)"
                          strokeWidth={2}
                        />
                        <text
                          x={x}
                          y={y}
                          transform={`rotate(${labelRotation} ${x} ${y})`}
                          fill={WEDGE_TEXT_COLORS[index % WEDGE_TEXT_COLORS.length]}
                          fontSize={13}
                          fontWeight={700}
                          textAnchor="middle"
                          dominantBaseline="middle"
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })}
                  <circle
                    cx={RADIUS}
                    cy={RADIUS}
                    r={27}
                    fill="var(--color-brand-blue)"
                    stroke="var(--color-brand-off-white)"
                    strokeWidth={4}
                  />
                </svg>
              </div>
            </div>
            <p className="mt-4 text-center text-sm text-muted-foreground" aria-live="polite">
              {spinning ? "Your wheel is spinning…" : "Four prizes. One lucky spin."}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
