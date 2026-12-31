import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FireworksCanvas,
  type FireworksCanvasHandle,
} from "./components/FireworksCanvas";
import {
  CountdownStage,
  type CelebrationPhase,
} from "./components/CountdownStage";
import { WishStudio } from "./components/WishStudio";
import { ShareBand } from "./components/ShareBand";
import { computeCityCountdown } from "./lib/cities";
import { fireworksAudio } from "./lib/fireworksAudio";
import { UI_COPY, type Language } from "./lib/i18n";

export default function App() {
  const fireworksRef = useRef<FireworksCanvasHandle | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const celebrationEndRef = useRef<number | null>(null);
  const midnightTriggeredRef = useRef(false);

  const [lang, setLang] = useState<Language>("tl");
  const copy = UI_COPY[lang];

  const localTimeZone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    []
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [volume, setVolume] = useState(0.78);
  const [autoShow, setAutoShow] = useState(true);
  const [skyFocused, setSkyFocused] = useState(false);
  const [phase, setPhase] = useState<CelebrationPhase>("counting");
  const [previewSeconds, setPreviewSeconds] = useState(10);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [visitCount, setVisitCount] = useState<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "https://midnight2027.app";
    return window.location.origin + window.location.pathname;
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  // Keep <html lang="..."> synced with toggle
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Live 1-second clock tick
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Enable fireworks audio by default and unlock seamlessly on first gesture
  useEffect(() => {
    fireworksAudio.setVolume(volume);
    fireworksAudio.setEnabled(audioEnabled);
  }, [audioEnabled, volume]);

  useEffect(() => {
    if (!audioEnabled) return;
    const unlockOnce = () => {
      fireworksAudio.setEnabled(true);
    };
    window.addEventListener("pointerdown", unlockOnce, { passive: true });
    window.addEventListener("keydown", unlockOnce, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
  }, [audioEnabled]);

  // Lazily load Firestore visitor counter after initial paint so UI never blocks
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ testConnection }, { recordAndFetchVisitCount }] =
          await Promise.all([
            import("./lib/firebase"),
            import("./lib/visitCounter"),
          ]);
        if (cancelled) return;
        void testConnection();
        const count = await recordAndFetchVisitCount();
        if (!cancelled && count !== null) {
          setVisitCount(count);
        }
      } catch {
        // Structured error details already logged by handleFirestoreError
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const snapshot = useMemo(
    () => computeCityCountdown(localTimeZone, nowMs, 2027),
    [localTimeZone, nowMs]
  );

  // Trigger fireworks + chime once when real local midnight arrives
  useEffect(() => {
    if (snapshot.isArrived && phase === "counting" && !midnightTriggeredRef.current) {
      midnightTriggeredRef.current = true;
      fireworksAudio.playMidnightChime();
      fireworksRef.current?.launchFinale();
    }
  }, [snapshot.isArrived, phase]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearInterval(previewTimerRef.current);
      }
      if (celebrationEndRef.current !== null) {
        window.clearTimeout(celebrationEndRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleLanguageChange = useCallback((nextLang: Language) => {
    setLang(nextLang);
    showToast(UI_COPY[nextLang].toasts.languageSwitched);
  }, [showToast]);

  const handleToggleAudio = useCallback(async () => {
    const next = !audioEnabled;
    const active = await fireworksAudio.setEnabled(next);
    setAudioEnabled(active);
    if (active) {
      fireworksAudio.setVolume(volume);
      fireworksRef.current?.launchBurst(2);
      showToast(UI_COPY[lang].toasts.audioOn);
    } else {
      showToast(UI_COPY[lang].toasts.audioOff);
    }
  }, [audioEnabled, volume, showToast, lang]);

  const handleVolumeChange = useCallback((nextVolume: number) => {
    setVolume(nextVolume);
    fireworksAudio.setVolume(nextVolume);
  }, []);

  const handleLaunchBurst = useCallback(() => {
    fireworksAudio.unlock();
    fireworksRef.current?.launchBurst(5);
  }, []);

  const handleStartFinale = useCallback(() => {
    setSkyFocused(false);
    setAutoShow(true);
    fireworksAudio.unlock();

    const stageEl = document.getElementById("countdown");
    if (stageEl && window.scrollY > 120) {
      stageEl.scrollIntoView({ behavior: "smooth" });
    }

    if (previewTimerRef.current !== null) {
      window.clearInterval(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    if (celebrationEndRef.current !== null) {
      window.clearTimeout(celebrationEndRef.current);
      celebrationEndRef.current = null;
    }

    setPhase("preview-countdown");
    setPreviewSeconds(10);
    fireworksAudio.playCountdownTick(10);

    let remaining = 10;
    previewTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setPreviewSeconds(remaining);
        fireworksAudio.playCountdownTick(remaining);
        if (remaining <= 3) {
          fireworksRef.current?.launchBurst(2);
        }
      } else {
        if (previewTimerRef.current !== null) {
          window.clearInterval(previewTimerRef.current);
          previewTimerRef.current = null;
        }
        setPhase("celebrating");
        fireworksAudio.playMidnightChime();
        fireworksRef.current?.launchFinale();

        celebrationEndRef.current = window.setTimeout(() => {
          setPhase("counting");
        }, 12000);
      }
    }, 1000);
  }, []);

  const handleSkyInteract = useCallback(() => {
    if (!audioEnabled) return;
    fireworksAudio.unlock();
  }, [audioEnabled]);

  const handleHeroPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          "button, a, input, select, textarea, [role='tablist'], [data-no-firework]"
        )
      ) {
        return;
      }
      if (audioEnabled) {
        fireworksAudio.setEnabled(true);
      }
      fireworksRef.current?.launchAt(e.clientX, e.clientY);
    },
    [audioEnabled]
  );

  const handleFireworksNav = useCallback(() => {
    const el = document.getElementById("countdown");
    if (el) el.scrollIntoView({ behavior: "smooth" });
    setSkyFocused(false);
    fireworksRef.current?.launchBurst(4);
  }, []);

  const handleMessageRevealed = useCallback(() => {
    fireworksRef.current?.launchBurst(3);
  }, []);

  const brandName = lang === "tl" ? "Hatinggabi 2027" : "Midnight 2027";

  return (
    <div className="min-h-screen bg-[#07080C] text-[#F8F4EC]">
      {/* Fixed 3-Zone Top Bar */}
      <header className="fixed top-0 right-0 left-0 z-40 border-b border-[#E5C17B]/12 bg-[#07080C]/72 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-10">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#countdown"
            className="font-display text-xl font-semibold tracking-wide text-[#FFF7E6] transition-colors hover:text-[#F4DCAA] whitespace-nowrap shrink-0 sm:text-2xl"
          >
            {brandName}
          </a>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#C9C0B1] md:flex"
          >
            <a
              href="#countdown"
              className="underline-offset-4 transition-colors hover:text-[#FFF7E6] hover:underline whitespace-nowrap shrink-0"
            >
              {copy.nav.countdown}
            </a>
            <button
              type="button"
              onClick={handleFireworksNav}
              className="cursor-pointer underline-offset-4 transition-colors hover:text-[#FFF7E6] hover:underline whitespace-nowrap shrink-0"
            >
              {copy.nav.fireworks}
            </button>
            <a
              href="#wish-studio"
              className="underline-offset-4 transition-colors hover:text-[#FFF7E6] hover:underline whitespace-nowrap shrink-0"
            >
              {copy.nav.messages}
            </a>
            <a
              href="#share"
              className="underline-offset-4 transition-colors hover:text-[#FFF7E6] hover:underline whitespace-nowrap shrink-0"
            >
              {copy.nav.share}
            </a>
          </nav>

          {/* Zone 3: Language toggle + single primary action */}
          <div className="flex items-center gap-2.5 shrink-0 sm:gap-3">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-lg border border-[#E5C17B]/20 bg-[#0B0E17]/80 p-0.5"
            >
              <button
                type="button"
                onClick={() => handleLanguageChange("tl")}
                aria-pressed={lang === "tl"}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  lang === "tl"
                    ? "bg-[#E5C17B] text-[#07080C]"
                    : "text-[#B8AE9E] hover:text-[#FFF7E6]"
                }`}
              >
                TL
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange("en")}
                aria-pressed={lang === "en"}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  lang === "en"
                    ? "bg-[#E5C17B] text-[#07080C]"
                    : "text-[#B8AE9E] hover:text-[#FFF7E6]"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleStartFinale}
              className="hidden cursor-pointer rounded-lg bg-[#E5C17B] px-4 py-2 text-xs font-semibold text-[#07080C] transition-colors duration-150 hover:bg-[#F4DCAA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0 sm:inline-flex sm:text-sm"
            >
              {copy.nav.previewFinale}
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Full-bleed hero sky & countdown stage */}
        <section
          id="countdown"
          onPointerDown={handleHeroPointerDown}
          className="relative min-h-screen w-full cursor-crosshair touch-manipulation overflow-hidden bg-[#07080C]"
        >
          <div className="absolute inset-0">
            <FireworksCanvas
              ref={fireworksRef}
              autoShow={autoShow}
              isFinaleActive={phase === "celebrating"}
              reducedMotion={reducedMotion}
              onSkyInteract={handleSkyInteract}
            />
          </div>

          <CountdownStage
            copy={copy}
            snapshot={snapshot}
            phase={phase}
            previewSeconds={previewSeconds}
            audioEnabled={audioEnabled}
            volume={volume}
            onToggleAudio={handleToggleAudio}
            onVolumeChange={handleVolumeChange}
            autoShow={autoShow}
            onToggleAutoShow={() => setAutoShow((prev) => !prev)}
            onLaunchBurst={handleLaunchBurst}
            onStartFinale={handleStartFinale}
            skyFocused={skyFocused}
            onToggleSkyFocused={() => setSkyFocused((prev) => !prev)}
            visitCount={visitCount}
          />
        </section>

        {/* Suspenseful Click-to-Reveal Tagalog Messages (50 handcrafted, no AI) */}
        <WishStudio
          copy={copy}
          onNotify={showToast}
          shareUrl={shareUrl}
          onMessageRevealed={handleMessageRevealed}
        />

        {/* Dedicated Social Sharing Band */}
        <ShareBand copy={copy} shareUrl={shareUrl} onNotify={showToast} />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E5C17B]/12 bg-[#07080C] px-4 py-10 sm:px-6 lg:px-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div className="font-display text-lg font-medium text-[#E5C17B]">
            {brandName}
          </div>
          <p className="text-xs text-[#9A9286]">
            {copy.footer.tagline}
            {visitCount !== null && (
              <>
                {" · "}
                <span className="text-[#E5C17B] tabular-nums">
                  {copy.stage.visitCount(visitCount.toLocaleString())}
                </span>
              </>
            )}
          </p>
          <div className="flex items-center gap-5 text-xs text-[#B8AE9E]">
            <a
              href="#countdown"
              className="transition-colors hover:text-[#FFF7E6] whitespace-nowrap"
            >
              {copy.footer.top}
            </a>
            <a
              href="#wish-studio"
              className="transition-colors hover:text-[#FFF7E6] whitespace-nowrap"
            >
              {copy.footer.messages}
            </a>
            <a
              href="#share"
              className="transition-colors hover:text-[#FFF7E6] whitespace-nowrap"
            >
              {copy.footer.share}
            </a>
          </div>
        </div>
      </footer>

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-6 left-1/2 z-50 rounded-lg border border-[#E5C17B]/35 bg-[#0E121D]/95 px-4 py-2.5 text-sm font-medium text-[#FFF7E6] shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
