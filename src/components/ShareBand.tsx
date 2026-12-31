import { useState } from "react";
import { Check, Copy, Share2, MessageCircle, Send } from "lucide-react";
import type { UIStrings } from "../lib/i18n";

interface ShareBandProps {
  copy: UIStrings;
  shareUrl: string;
  onNotify: (msg: string) => void;
}

const PREVIEW_IMAGE_PATH =
  "/src/assets/images/midnight_gala_fireworks_1798720904375.jpg";

export function ShareBand({ copy, shareUrl, onNotify }: ShareBandProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const shareText = copy.shareBand.shareInviteText;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify(copy.toasts.linkCopied);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify(copy.toasts.urlFallback);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator.share !== "function") {
      await handleCopyLink();
      return;
    }
    try {
      await navigator.share({
        title: copy.shareBand.previewTitle,
        text: shareText,
        url: shareUrl,
      });
    } catch {
      // Dismissed by user
    }
  };

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedInvite = encodeURIComponent(`${shareText} ${shareUrl}`);

  return (
    <section
      id="share"
      aria-labelledby="share-heading"
      className="border-t border-[#E5C17B]/15 bg-[#07080C] px-4 py-20 sm:px-6 lg:px-10 lg:py-24"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Visual social share card preview */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-xl border border-[#E5C17B]/20 bg-[#0E121D]">
            <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-[#0E121D] via-[#131929] to-[#07080C]">
              {!imgFailed ? (
                <img
                  src={PREVIEW_IMAGE_PATH}
                  alt="Makukulay na fireworks para sa Bagong Taon 2027"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#141A2C] to-[#07080C] p-6 text-center">
                  <span className="font-display text-4xl font-semibold text-[#F4DCAA]">
                    Hatinggabi 2027
                  </span>
                </div>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07080C]/85 via-[#07080C]/15 to-transparent"
              />
              <div className="absolute right-5 bottom-4 left-5">
                <p className="text-xs font-medium tracking-wide text-[#F4DCAA]">
                  {copy.shareBand.previewLabel}
                </p>
                <p className="font-display text-xl font-semibold text-[#FFF7E6] sm:text-2xl">
                  {copy.shareBand.previewTitle}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Share copy and actions */}
        <div className="lg:col-span-6">
          <p className="text-sm font-medium tracking-wide text-[#E5C17B]">
            {copy.shareBand.kicker}
          </p>
          <h2
            id="share-heading"
            className="font-display text-balance mt-2 text-[clamp(1.9rem,3.5vw,2.9rem)] leading-[1.1] font-semibold tracking-tight text-[#FFF7E6]"
          >
            {copy.shareBand.heading}
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#B8AE9E]">
            {copy.shareBand.description}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#E5C17B] px-5 py-2.5 text-sm font-semibold text-[#07080C] transition-colors duration-150 hover:bg-[#F4DCAA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B] whitespace-nowrap shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {copy.shareBand.linkCopied}
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  {copy.shareBand.copyLink}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E5C17B]/30 px-4 py-2.5 text-sm font-medium text-[#F8F4EC] transition-colors hover:border-[#E5C17B]/70 hover:bg-white/6 whitespace-nowrap shrink-0"
            >
              <Share2 className="h-4 w-4 text-[#E5C17B]" aria-hidden="true" />
              {copy.shareBand.sharePage}
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <a
              href={`https://wa.me/?text=${encodedInvite}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-[#E5DDD0] transition-colors hover:border-[#E5C17B]/45 hover:text-[#FFF7E6] whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
              WhatsApp
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-[#E5DDD0] transition-colors hover:border-[#E5C17B]/45 hover:text-[#FFF7E6] whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5 text-[#E5C17B]" aria-hidden="true" />
              X
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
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
          </div>
        </div>
      </div>
    </section>
  );
}
