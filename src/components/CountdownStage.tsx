import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  Sparkles,
  Eye,
  EyeOff,
  Flame,
  Globe,
  Users,
} from "lucide-react";
import type { CountdownSnapshot } from "../lib/cities";
import type { UIStrings } from "../lib/i18n";

export type CelebrationPhase = "counting" | "preview-countdown" | "celebrating";

interface CountdownStageProps {
  copy: UIStrings;
  snapshot: CountdownSnapshot;
  phase: CelebrationPhase;
  previewSeconds: number;
  audioEnabled: boolean;
  volume: number;
  onToggleAudio: () => void;
  onVolumeChange: (val: number) => void;
  autoShow: boolean;
  onToggleAutoShow: () => void;
  onLaunchBurst: () => void;
  onStartFinale: () => void;
  skyFocused: boolean;
  onToggleSkyFocused: () => void;
  visitCount: number | null;
}

function pad(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function CountdownStage({
  copy,
  snapshot,
  phase,
  previewSeconds,
  audioEnabled,
  volume,
  onToggleAudio,
  onVolumeChange,
  autoShow,
  onToggleAutoShow,
  onLaunchBurst,
  onStartFinale,
  skyFocused,
  onToggleSkyFocused,
  visitCount,
}: CountdownStageProps) {
  const isCelebrating = phase === "celebrating" || snapshot.isArrived;
  const isPreviewCountdown = phase === "preview-countdown";

  const cityDisplayLabel = copy.stage.localTimeLabel;

  return (
    <div className="pointer-events-none relative z-10 flex min-h-screen w-full flex-col justify-between px-4 pt-24 pb-6 sm:px-6 lg:px-10">
      {/* Center focal anchor */}
      <div
        className={`mx-auto flex w-full max-w-5xl flex-1 select-none flex-col items-center justify-center text-center transition-opacity duration-300 ${
          skyFocused ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div
          className="relative flex flex-col items-center px-6 py-8 sm:px-10 sm:py-10"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(7,8,12,0.58) 0%, rgba(7,8,12,0.22) 56%, rgba(7,8,12,0) 78%)",
          }}
        >
          {/* Quiet unboxed metadata line */}
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2 text-xs font-medium tracking-wide text-[#B8AE9E] sm:text-sm">
            <span className="inline-flex items-center gap-1.5 text-[#F4DCAA]">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              {cityDisplayLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{snapshot.offsetLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{snapshot.localClock}</span>
          </div>

          {isPreviewCountdown ? (
            <>
              <h1 className="font-display text-balance text-2xl font-medium tracking-wide text-[#F4DCAA] sm:text-3xl">
                {copy.stage.previewTitle}
              </h1>
              <div
                aria-live="assertive"
                className="font-display my-2 text-[clamp(6.5rem,20vw,13rem)] leading-none font-semibold text-[#FFF7E6] tabular-nums drop-shadow-[0_0_40px_rgba(229,193,123,0.42)] transition-transform duration-150"
              >
                {previewSeconds}
              </div>
              <p className="text-sm text-[#B8AE9E]">{copy.stage.previewHint}</p>
            </>
          ) : isCelebrating ? (
            <>
              <h1 className="font-display text-balance text-[clamp(2.8rem,7.8vw,6rem)] leading-[0.98] font-semibold tracking-tight text-[#FFF7E6] drop-shadow-[0_4px_30px_rgba(229,193,123,0.32)]">
                {copy.stage.happyNewYear}
              </h1>
              <p className="mt-4 max-w-xl text-balance text-base text-[#E2D9C9] sm:text-lg">
                {snapshot.isArrived && phase !== "celebrating"
                  ? copy.stage.arrivedMessage(cityDisplayLabel)
                  : copy.stage.finaleMessage}
              </p>
              <div className="pointer-events-auto mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onStartFinale}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#E5C17B] px-5 py-2.5 text-sm font-semibold text-[#07080C] transition-all duration-150 hover:bg-[#F4DCAA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0"
                >
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  {copy.stage.replayFinale}
                </button>
                <a
                  href="#wish-studio"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5C17B]/35 bg-[#0E121D]/75 px-5 py-2.5 text-sm font-medium text-[#F8F4EC] transition-colors duration-150 hover:border-[#E5C17B]/70 hover:bg-[#151B2B]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0"
                >
                  {copy.stage.openMessageCta}
                </a>
              </div>
              {visitCount !== null && (
                <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#F4DCAA]/85 sm:text-sm">
                  <Users className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
                  <span className="tabular-nums">
                    {copy.stage.visitCount(visitCount.toLocaleString())}
                  </span>
                </p>
              )}
            </>
          ) : (
            <>
              <h1 className="font-display text-balance text-[clamp(2.3rem,5vw,4.35rem)] leading-[1.06] font-semibold tracking-tight text-[#FFF7E6]">
                {copy.stage.countingTitle}
              </h1>

              {/* Monumental tabular countdown */}
              <div
                aria-label={`${snapshot.days} ${copy.stage.days}, ${snapshot.hours} ${copy.stage.hours}, ${snapshot.minutes} ${copy.stage.minutes}, ${snapshot.seconds} ${copy.stage.seconds}`}
                className="mt-7 grid grid-cols-4 gap-3 sm:mt-9 sm:gap-6 md:gap-8"
              >
                {[
                  { label: copy.stage.days, value: pad(snapshot.days) },
                  { label: copy.stage.hours, value: pad(snapshot.hours) },
                  { label: copy.stage.minutes, value: pad(snapshot.minutes) },
                  { label: copy.stage.seconds, value: pad(snapshot.seconds) },
                ].map((unit, idx) => (
                  <div
                    key={unit.label}
                    className="relative flex min-w-[68px] flex-col items-center sm:min-w-[108px] md:min-w-[132px]"
                  >
                    <span className="font-display text-[clamp(2.5rem,7.2vw,5.75rem)] leading-none font-semibold tracking-tight text-[#FFF7E6] tabular-nums drop-shadow-[0_2px_20px_rgba(229,193,123,0.2)]">
                      {unit.value}
                    </span>
                    <span className="mt-2.5 text-xs font-medium tracking-wider text-[#E5C17B] sm:text-sm">
                      {unit.label}
                    </span>
                    {idx < 3 && (
                      <span
                        aria-hidden="true"
                        className="font-display absolute -right-2 top-1/2 hidden -translate-y-3/4 text-3xl text-[#E5C17B]/40 sm:-right-4 sm:block md:-right-5 md:text-5xl"
                      >
                        :
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <p className="mt-6 text-sm text-[#B8AE9E]">{copy.stage.skyHint}</p>
              {visitCount !== null && (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#F4DCAA]/85 sm:text-sm">
                  <Users className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
                  <span className="tabular-nums">
                    {copy.stage.visitCount(visitCount.toLocaleString())}
                  </span>
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Slim interactive stage control dock */}
      <div
        data-no-firework
        className="pointer-events-auto mx-auto flex w-full max-w-fit cursor-default flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[#E5C17B]/20 bg-[#0B0E17]/84 px-2.5 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-md sm:gap-2 sm:px-3"
      >
        <button
          type="button"
          onClick={onToggleAudio}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0 sm:text-sm ${
            audioEnabled
              ? "bg-[#E5C17B]/16 text-[#F4DCAA] hover:bg-[#E5C17B]/24"
              : "bg-[#E5C17B] text-[#07080C] hover:bg-[#F4DCAA]"
          }`}
        >
          {audioEnabled ? (
            <>
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              {copy.stage.soundOn}
            </>
          ) : (
            <>
              <VolumeX className="h-4 w-4" aria-hidden="true" />
              {copy.stage.enableSound}
            </>
          )}
        </button>

        {audioEnabled && (
          <div className="hidden items-center gap-2 px-1.5 sm:flex">
            <label htmlFor="fireworks-volume" className="sr-only">
              {copy.stage.volumeLabel}
            </label>
            <input
              id="fireworks-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="gala-slider w-20 cursor-pointer"
            />
          </div>
        )}

        <span aria-hidden="true" className="hidden h-5 w-px bg-[#E5C17B]/18 sm:block" />

        <button
          type="button"
          onClick={onToggleAutoShow}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#E8E0D2] transition-colors duration-150 hover:bg-white/8 hover:text-[#FFF7E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0 sm:text-sm"
        >
          {autoShow ? (
            <Pause className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
          )}
          {autoShow ? copy.stage.autoShow : copy.stage.paused}
        </button>

        <button
          type="button"
          onClick={onLaunchBurst}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#E8E0D2] transition-colors duration-150 hover:bg-white/8 hover:text-[#FFF7E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0 sm:text-sm"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
          {copy.stage.launchBurst}
        </button>

        <button
          type="button"
          onClick={onStartFinale}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#E8E0D2] transition-colors duration-150 hover:bg-white/8 hover:text-[#FFF7E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0 sm:text-sm"
        >
          <Flame className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
          {copy.stage.grandFinale}
        </button>

        <span aria-hidden="true" className="hidden h-5 w-px bg-[#E5C17B]/18 sm:block" />

        <button
          type="button"
          onClick={onToggleSkyFocused}
          aria-pressed={skyFocused}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#B8AE9E] transition-colors duration-150 hover:bg-white/8 hover:text-[#FFF7E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0 sm:text-sm"
        >
          {skyFocused ? (
            <>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.stage.showClock}
            </>
          ) : (
            <>
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.stage.skyOnly}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
