import gymLogo from "@/assets/golds-gym-logo.png.asset.json";
import labLogo from "@/assets/tarek-lab-logo.png.asset.json";

export function BrandLockup() {
  return (
    <div
      className="flex w-fit items-center justify-center gap-4 rounded-2xl border border-border bg-card px-5 py-3 shadow-[var(--shadow-soft)] sm:gap-7 sm:px-7"
      aria-label="Tarek Lab and Gold's Gym Elite Shaikh Zayed"
    >
      <img
        src={labLogo.url}
        alt="Tarek Lab"
        width={832}
        height={449}
        fetchPriority="high"
        className="h-12 w-auto max-w-[42vw] object-contain sm:h-16"
      />
      <span aria-hidden="true" className="h-10 w-px bg-border sm:h-14" />
      <img
        src={gymLogo.url}
        alt="Gold's Gym Elite Shaikh Zayed"
        width={832}
        height={475}
        fetchPriority="high"
        className="h-12 w-auto max-w-[42vw] object-contain sm:h-16"
      />
    </div>
  );
}
