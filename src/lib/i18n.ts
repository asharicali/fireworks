export type Language = "tl" | "en";

export interface UIStrings {
  nav: {
    countdown: string;
    fireworks: string;
    messages: string;
    share: string;
    previewFinale: string;
  };
  stage: {
    localTimeLabel: string;
    localTimeNote: string;
    countingTitle: string;
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
    skyHint: string;
    visitCount: (count: string) => string;
    previewTitle: string;
    previewHint: string;
    happyNewYear: string;
    arrivedMessage: (city: string) => string;
    finaleMessage: string;
    replayFinale: string;
    openMessageCta: string;
    soundOn: string;
    enableSound: string;
    autoShow: string;
    paused: string;
    launchBurst: string;
    grandFinale: string;
    skyOnly: string;
    showClock: string;
    volumeLabel: string;
  };
  wish: {
    kicker: string;
    heading: string;
    subtitle: string;
    sealedLabel: string;
    sealedPrompt: string;
    revealButton: string;
    nextButton: string;
    suspenseSteps: [string, string, string];
    metaTagalog: string;
    deckProgress: (revealed: number, total: number) => string;
    deckComplete: string;
    copyMessage: string;
    copied: string;
    share: string;
    emailSubject: string;
    sharePrefix: string;
  };
  shareBand: {
    kicker: string;
    previewLabel: string;
    previewTitle: string;
    heading: string;
    description: string;
    copyLink: string;
    linkCopied: string;
    sharePage: string;
    shareInviteText: string;
  };
  footer: {
    tagline: string;
    top: string;
    messages: string;
    share: string;
  };
  toasts: {
    audioOn: string;
    audioOff: string;
    messageCopied: string;
    linkCopied: string;
    clipboardError: string;
    urlFallback: string;
    languageSwitched: string;
  };
}

export const UI_COPY: Record<Language, UIStrings> = {
  tl: {
    nav: {
      countdown: "Countdown",
      fireworks: "Fireworks",
      messages: "Mensahe",
      share: "Ibahagi",
      previewFinale: "Silipin ang Finale",
    },
    stage: {
      localTimeLabel: "Lokal na Oras",
      localTimeNote: "Awtomatikong natukoy",
      countingTitle: "Pagsalubong sa Bagong Taon 2027",
      days: "Araw",
      hours: "Oras",
      minutes: "Minuto",
      seconds: "Segundo",
      skyHint: "Pindutin ang kahit saang bahagi ng langit para sa fireworks",
      visitCount: (count) => `${count} na ang nagbukas`,
      previewTitle: "Magsisimula ang Hatinggabi sa Loob ng",
      previewHint: "Pindutin ang langit upang magdagdag ng sarili mong fireworks.",
      happyNewYear: "Manigong Bagong Taon 2027",
      arrivedMessage: (city) =>
        `Sumapit na ang hatinggabi sa ${city}. Nawa'y maging maningning ang buong taon.`,
      finaleMessage:
        "Hangad namin para sa lahat ang isang mapayapa, masagana, at masayang 2027.",
      replayFinale: "Ulitin ang Grand Finale",
      openMessageCta: "Buksan ang Mensahe",
      soundOn: "May Tunog",
      enableSound: "Buksan ang Tunog",
      autoShow: "Tuloy-tuloy",
      paused: "Nakahinto",
      launchBurst: "Fireworks",
      grandFinale: "Grand Finale",
      skyOnly: "Langit Lang",
      showClock: "Ipakita ang Oras",
      volumeLabel: "Lakas ng tunog ng fireworks",
    },
    wish: {
      kicker: "Mga Pagbati sa Bagong Taon",
      heading: "Buksan ang Isang Espesyal na Mensahe",
      subtitle:
        "Limampung taos-pusong pagbating Tagalog para sa lahat. Isang pindot, isang mensahe—buksan nang may pananabik at ibahagi sa pamilya at mga kaibigan.",
      sealedLabel: "Nakaselyong Pagbati · 2027",
      sealedPrompt:
        "May nakalaang mensahe para sa iyo at sa iyong mga mahal sa buhay. Handa ka na bang buksan ito?",
      revealButton: "Buksan ang Mensahe",
      nextButton: "Magbukas pa ng Isa",
      suspenseSteps: [
        "Binubuksan ang selyo ng 2027…",
        "Humahanda ang mensahe para sa iyo…",
        "Heto na…",
      ],
      metaTagalog: "Mensaheng Tagalog · Para sa Lahat",
      deckProgress: (revealed, total) => `${revealed} sa ${total} mensahe`,
      deckComplete: "Nabuksan na ang lahat ng 50! Magsisimula muli sa panibagong balasa.",
      copyMessage: "Kopyahin ang Mensahe",
      copied: "Nakopya na",
      share: "Ibahagi",
      emailSubject: "Manigong Bagong Taon 2027",
      sharePrefix: "Salubungin ang 2027:",
    },
    shareBand: {
      kicker: "Ibahagi ang Selebrasyon",
      previewLabel: "Preview sa Social Media",
      previewTitle: "Hatinggabi 2027 – Countdown, Fireworks at Mensahe",
      heading: "Isama ang Lahat sa Iisang Kalangitan",
      description:
        "Madaling ibahagi sa Facebook, X, WhatsApp, at iba pang group chat. May handang preview card para sabay-sabay nating salubungin ang 2027.",
      copyLink: "Kopyahin ang Link",
      linkCopied: "Nakopya na ang Link",
      sharePage: "Ibahagi ang Pahina",
      shareInviteText:
        "Salubungin ang 2027 nang may live na fireworks, countdown sa iba't ibang lungsod, at 50 espesyal na mensaheng Tagalog para sa lahat!",
    },
    footer: {
      tagline:
        "Pagsalubong sa Bagong Taon 2027 · Pindutin ang langit para sa fireworks · Maligaya at manigong bagong taon sa lahat",
      top: "Itaas",
      messages: "Mensahe",
      share: "Ibahagi",
    },
    toasts: {
      audioOn: "Bukas na ang tunog ng fireworks",
      audioOff: "Naka-mute ang tunog ng fireworks",
      messageCopied: "Nakopya na ang mensahe",
      linkCopied: "Nakopya na ang link ng selebrasyon",
      clipboardError: "Hindi mabuksan ang clipboard. Piliin na lang ang teksto.",
      urlFallback: "Kopyahin ang link mula sa address bar ng iyong browser.",
      languageSwitched: "Naka-Tagalog na ang pahina",
    },
  },
  en: {
    nav: {
      countdown: "Countdown",
      fireworks: "Fireworks",
      messages: "Messages",
      share: "Share",
      previewFinale: "Preview Finale",
    },
    stage: {
      localTimeLabel: "Local Time",
      localTimeNote: "Detected automatically",
      countingTitle: "Countdown to New Year 2027",
      days: "Days",
      hours: "Hours",
      minutes: "Minutes",
      seconds: "Seconds",
      skyHint: "Click or tap anywhere in the sky to launch fireworks",
      visitCount: (count) => `${count} total opens`,
      previewTitle: "Midnight Finale Begins In",
      previewHint: "Click or tap anywhere on the sky to add your own shells.",
      happyNewYear: "Happy New Year 2027",
      arrivedMessage: (city) =>
        `Midnight has arrived in ${city}. May the year ahead shine brightly.`,
      finaleMessage:
        "Wishing everyone a peaceful, abundant, and unforgettable 2027.",
      replayFinale: "Replay Grand Finale",
      openMessageCta: "Reveal a Message",
      soundOn: "Sound On",
      enableSound: "Enable Sound",
      autoShow: "Auto Show",
      paused: "Paused",
      launchBurst: "Launch Burst",
      grandFinale: "Grand Finale",
      skyOnly: "Sky Only",
      showClock: "Show Clock",
      volumeLabel: "Fireworks volume",
    },
    wish: {
      kicker: "New Year Greetings",
      heading: "Reveal a Tagalog New Year Message",
      subtitle:
        "Fifty heartfelt Tagalog greetings curated for everyone. One click reveals one message in suspense—ready to copy or share on social media.",
      sealedLabel: "Sealed Greeting · 2027",
      sealedPrompt:
        "A universal Tagalog greeting for 2027 is waiting inside. Ready to open it?",
      revealButton: "Reveal Message",
      nextButton: "Reveal Another",
      suspenseSteps: [
        "Breaking the 2027 seal…",
        "Preparing your greeting…",
        "Revealing now…",
      ],
      metaTagalog: "Tagalog Message · For Everyone",
      deckProgress: (revealed, total) => `${revealed} of ${total} messages`,
      deckComplete: "All 50 messages revealed! Reshuffling for a fresh round.",
      copyMessage: "Copy Message",
      copied: "Copied",
      share: "Share",
      emailSubject: "Happy New Year 2027",
      sharePrefix: "Celebrate 2027:",
    },
    shareBand: {
      kicker: "Share the Celebration",
      previewLabel: "Social Link Preview",
      previewTitle: "Midnight 2027 – Countdown, Fireworks & Messages",
      heading: "Bring Everyone Into the Same Midnight Sky",
      description:
        "Ready to share on Facebook, X, WhatsApp, and group chats. Every link includes a rich preview card so everyone can join the countdown and open Tagalog wishes.",
      copyLink: "Copy Page Link",
      linkCopied: "Link Copied",
      sharePage: "Share Page",
      shareInviteText:
        "Ring in 2027 with live interactive fireworks, global midnight countdowns, and 50 universal Tagalog New Year greetings!",
    },
    footer: {
      tagline:
        "Interactive New Year celebration · Click anywhere on the sky to launch fireworks · Wishing everyone a radiant 2027",
      top: "Top",
      messages: "Messages",
      share: "Share",
    },
    toasts: {
      audioOn: "Fireworks audio enabled",
      audioOff: "Fireworks audio muted",
      messageCopied: "Message copied to clipboard",
      linkCopied: "Celebration link copied",
      clipboardError: "Could not access clipboard. Select the text to copy.",
      urlFallback: "Copy the URL from your browser address bar.",
      languageSwitched: "Language switched to English",
    },
  },
};
