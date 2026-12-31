import { useEffect, useRef, useState } from "react";
import {
  Copy,
  Check,
  Sparkles,
  Share2,
  Send,
  Mail,
  MessageCircle,
  Lock,
} from "lucide-react";
import { TAGALOG_NEW_YEAR_MESSAGES } from "../lib/tagalogMessages";
import type { UIStrings } from "../lib/i18n";
import { fireworksAudio } from "../lib/fireworksAudio";

interface WishStudioProps {
  copy: UIStrings;
  onNotify: (message: string) => void;
  shareUrl: string;
  onMessageRevealed?: () => void;
}

type RevealPhase = "sealed" | "revealing" | "revealed";

const LAST_MSG_STORAGE_KEY = "midnight2027_last_message_index";

function randomInt(maxExclusive: number): number {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return buf[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function createShuffledDeck(length: number, avoidFirst?: number | null): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (
    avoidFirst !== null &&
    avoidFirst !== undefined &&
    arr.length > 1 &&
    arr[0] === avoidFirst
  ) {
    const swapIdx = 1 + randomInt(arr.length - 1);
    [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
  }
  return arr;
}

function readLastMessageIndex(): number | null {
  try {
    const raw = window.localStorage.getItem(LAST_MSG_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isNaN(parsed) ? null : parsed;
  } catch {
    return null;
  }
}

export function WishStudio({
  copy,
  onNotify,
  shareUrl,
  onMessageRevealed,
}: WishStudioProps) {
  const deckRef = useRef<number[] | null>(null);
  const cursorRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const [phase, setPhase] = useState<RevealPhase>("sealed");
  const [suspenseStep, setSuspenseStep] = useState(0);
  const [currentMessage, setCurrentMessage] = useState("");
  const [revealNumber, setRevealNumber] = useState(0);
  const [revealKey, setRevealKey] = useState(0);
  const [deckResetNotice, setDeckResetNotice] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const handleRevealClick = () => {
    if (phase === "revealing") return;

    fireworksAudio.unlock();
    clearTimers();
    setCopied(false);
    setDeckResetNotice(false);

    // Draw next unique random message from a crypto-shuffled 50-message deck
    if (deckRef.current === null) {
      deckRef.current = createShuffledDeck(
        TAGALOG_NEW_YEAR_MESSAGES.length,
        readLastMessageIndex()
      );
      cursorRef.current = 0;
    } else if (cursorRef.current >= deckRef.current.length) {
      const lastIndex = deckRef.current[deckRef.current.length - 1];
      deckRef.current = createShuffledDeck(
        TAGALOG_NEW_YEAR_MESSAGES.length,
        lastIndex
      );
      cursorRef.current = 0;
      setDeckResetNotice(true);
    }

    const messageIdx = deckRef.current[cursorRef.current];
    const nextNumber = cursorRef.current + 1;
    cursorRef.current += 1;

    try {
      window.localStorage.setItem(LAST_MSG_STORAGE_KEY, String(messageIdx));
    } catch {
      // Ignore storage errors in restricted contexts
    }

    // Dramatic 3-beat suspense build-up (~1.95 seconds)
    setPhase("revealing");
    setSuspenseStep(0);
    fireworksAudio.playSuspenseTick(0);

    const t1 = window.setTimeout(() => {
      setSuspenseStep(1);
      fireworksAudio.playSuspenseTick(1);
    }, 680);

    const t2 = window.setTimeout(() => {
      setSuspenseStep(2);
      fireworksAudio.playSuspenseTick(2);
    }, 1360);

    const t3 = window.setTimeout(() => {
      setCurrentMessage(TAGALOG_NEW_YEAR_MESSAGES[messageIdx]);
      setRevealNumber(nextNumber);
      setRevealKey((k) => k + 1);
      setPhase("revealed");
      fireworksAudio.playRevealChime();
      onMessageRevealed?.();
    }, 1960);

    timersRef.current.push(t1, t2, t3);
  };

  const getShareText = () => {
    const body = currentMessage.trim();
    if (!body) return shareUrl;
    return `${body}\n\n${copy.wish.sharePrefix} ${shareUrl}`;
  };

  const handleCopyMessage = async () => {
    if (!currentMessage) return;
    try {
      await navigator.clipboard.writeText(getShareText());
      setCopied(true);
      onNotify(copy.toasts.messageCopied);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(copy.toasts.clipboardError);
    }
  };

  const handleNativeShare = async () => {
    if (!currentMessage) return;
    if (typeof navigator.share !== "function") {
      await handleCopyMessage();
      return;
    }
    try {
      await navigator.share({
        title: copy.wish.emailSubject,
        text: currentMessage,
        url: shareUrl,
      });
    } catch {
      // Dismissed by user
    }
  };

  const encodedMessage = encodeURIComponent(getShareText());
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTextOnly = encodeURIComponent(currentMessage.trim());
  const encodedSubject = encodeURIComponent(copy.wish.emailSubject);

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const totalMessages = TAGALOG_NEW_YEAR_MESSAGES.length;

  return (
    <section
      id="wish-studio"
      aria-label={copy.wish.kicker}
      className="relative border-t border-[#E5C17B]/15 bg-[#080A10] px-4 py-16 sm:px-6 lg:px-10 lg:py-24"
    >
      <div className="mx-auto max-w-3xl text-center">
        {/* Suspenseful single-message click-to-reveal card */}
        <div className="overflow-hidden rounded-xl border border-[#E5C17B]/25 bg-[#0C0F18] p-7 shadow-[0_24px_60px_rgba(0,0,0,0.45)] sm:p-11">
          {phase === "sealed" && (
            <div className="flex flex-col items-center py-6 sm:py-10">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-[#E5C17B]/40 bg-[#E5C17B]/10 text-[#F4DCAA]">
                <Lock className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="text-xs font-medium tracking-wide text-[#E5C17B]">
                {copy.wish.sealedLabel}
              </p>
              <p className="font-display text-balance mt-3 max-w-md text-2xl leading-snug text-[#FFF7E6] sm:text-3xl">
                {copy.wish.sealedPrompt}
              </p>
              <button
                type="button"
                onClick={handleRevealClick}
                className="mt-8 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#E5C17B] px-7 py-3.5 text-sm font-semibold text-[#07080C] transition-colors duration-150 hover:bg-[#F4DCAA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap sm:text-base"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {copy.wish.revealButton}
              </button>
            </div>
          )}

          {phase === "revealing" && (
            <div
              aria-live="assertive"
              className="flex min-h-[260px] flex-col items-center justify-center py-8 sm:min-h-[290px]"
            >
              <div className="animate-seal-anticipation mb-7 flex h-16 w-16 items-center justify-center rounded-full border border-[#E5C17B]/65 bg-[#E5C17B]/18 text-[#FFF7E6]">
                <Sparkles className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="font-display text-balance text-2xl font-medium tracking-wide text-[#F4DCAA] sm:text-3xl">
                {copy.wish.suspenseSteps[suspenseStep]}
              </p>
              <div className="mt-6 flex items-center gap-2" aria-hidden="true">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      suspenseStep >= dot
                        ? "w-8 bg-[#E5C17B]"
                        : "w-3 bg-[#E5C17B]/25"
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {phase === "revealed" && (
            <div className="text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5C17B]/14 pb-4 text-xs font-medium text-[#B8AE9E]">
                <span>{copy.wish.metaTagalog}</span>
                <span className="text-[#E5C17B] tabular-nums">
                  {copy.wish.deckProgress(revealNumber, totalMessages)}
                </span>
              </div>

              {deckResetNotice && (
                <p className="mt-3 text-xs text-[#E5C17B]/90">
                  {copy.wish.deckComplete}
                </p>
              )}

              <div key={revealKey} className="animate-message-unveil py-8 sm:py-10">
                <p className="font-display text-balance text-[clamp(1.6rem,3.4vw,2.25rem)] leading-[1.42] font-normal text-[#FFF7E6]">
                  “{currentMessage}”
                </p>
              </div>

              {/* Action row: reveal next + copy + share */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5C17B]/14 pt-6">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRevealClick}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#E5C17B] px-5 py-2.5 text-sm font-semibold text-[#07080C] transition-colors duration-150 hover:bg-[#F4DCAA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    {copy.wish.nextButton}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E5C17B]/35 px-4 py-2.5 text-sm font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C17B]/70 hover:bg-white/6 whitespace-nowrap shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4 text-[#E5C17B]" aria-hidden="true" />
                        {copy.wish.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-[#E5C17B]" aria-hidden="true" />
                        {copy.wish.copyMessage}
                      </>
                    )}
                  </button>

                  {canNativeShare && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2.5 text-sm font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C17B]/60 hover:bg-white/6 whitespace-nowrap shrink-0"
                    >
                      <Share2 className="h-4 w-4 text-[#E5C17B]" aria-hidden="true" />
                      {copy.wish.share}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`https://wa.me/?text=${encodedMessage}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-[#E5DDD0] transition-colors hover:border-[#E5C17B]/45 hover:text-[#FFF7E6] whitespace-nowrap shrink-0"
                  >
                    <MessageCircle
                      className="h-3.5 w-3.5 text-[#E5C17B]"
                      aria-hidden="true"
                    />
                    WhatsApp
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodedTextOnly}&url=${encodedUrl}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-[#E5DDD0] transition-colors hover:border-[#E5C17B]/45 hover:text-[#FFF7E6] whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
                    X
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedTextOnly}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-[#E5DDD0] transition-colors hover:border-[#E5C17B]/45 hover:text-[#FFF7E6] whitespace-nowrap shrink-0"
                  >
                    Facebook
                  </a>
                  <a
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-[#E5DDD0] transition-colors hover:border-[#E5C17B]/45 hover:text-[#FFF7E6] whitespace-nowrap shrink-0"
                  >
                    LinkedIn
                  </a>
                  <a
                    href={`mailto:?subject=${encodedSubject}&body=${encodedMessage}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-[#E5DDD0] transition-colors hover:border-[#E5C17B]/45 hover:text-[#FFF7E6] whitespace-nowrap shrink-0"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
                    Email
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
