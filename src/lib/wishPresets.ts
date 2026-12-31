export const RELATIONSHIPS = [
  "Everyone",
  "Friends",
  "Family",
  "Colleagues",
  "Group Chat",
  "Best Friend",
  "Partner",
] as const;

export type RelationshipType = (typeof RELATIONSHIPS)[number];

export const TONES = [
  "Heartfelt",
  "Witty & Playful",
  "Poetic & Grand",
  "Short & Punchy",
  "Grateful",
  "Encouraging",
] as const;

export type ToneType = (typeof TONES)[number];

export interface WishVariation {
  label: string;
  message: string;
}

export function buildPresetWishes(params: {
  recipientName: string;
  senderName: string;
  relationship: RelationshipType;
  tone: ToneType;
  sharedMemory: string;
}): WishVariation[] {
  const rawRecipient = params.recipientName.trim();
  const isUniversal =
    !rawRecipient ||
    rawRecipient.toLowerCase() === "everyone" ||
    params.relationship === "Everyone";

  const sender = params.senderName.trim();
  const memory = params.sharedMemory.trim();
  const signOff = sender ? ` — ${sender}` : "";
  const memoryLine = memory
    ? ` Still smiling about ${memory.replace(/\.$/, "")} from 2026.`
    : "";

  // Universal greetings addressed warmly to everyone
  if (isUniversal && !rawRecipient) {
    if (params.tone === "Short & Punchy") {
      return [
        {
          label: "Universal Toast",
          message: `Happy New Year 2027 to everyone near and far! Wishing you good health, peace, and moments worth remembering all year long.${signOff}`,
        },
        {
          label: "Golden Spark",
          message: `Cheers to 2027, everyone. May the year ahead bring fresh starts, brighter days, and plenty of reasons to smile.${signOff}`,
        },
        {
          label: "Simple Wish",
          message: `Wishing you all a joyful, peaceful, and prosperous 2027. Here is to everything good ahead.${signOff}`,
        },
      ];
    }

    if (params.tone === "Witty & Playful") {
      return [
        {
          label: "Playful Cheers",
          message: `Happy New Year 2027, everyone! Let's keep the best memories from 2026, quietly forget the plot twists, and step into the new year with great energy.${memoryLine} Wishing you all laughter and effortless wins.${signOff}`,
        },
        {
          label: "Lighthearted",
          message: `To everyone reading this: may 2027 bring you longer weekends, better coffee, kind surprises, and dreams that actually stick past February.${memoryLine} Happy New Year!${signOff}`,
        },
        {
          label: "Midnight Spirit",
          message: `2027 is officially here, everyone. Wishing you bold adventures, good company, and far more celebrations than alarms this year.${signOff}`,
        },
      ];
    }

    if (params.tone === "Poetic & Grand") {
      return [
        {
          label: "Midnight Sky",
          message: `As midnight opens the door to 2027, wishing everyone across every time zone a year luminous with peace, wonder, and quiet joy.${memoryLine} May every new chapter ahead shine as brightly as tonight's sky.${signOff}`,
        },
        {
          label: "Starlit Wish",
          message: `Happy New Year 2027 to one and all. May time be generous to your hopes, gentle with your days, and full of warmth shared with the people who matter most.${signOff}`,
        },
        {
          label: "Champagne Verse",
          message: `Here is to unhurried mornings, courageous new beginnings, and moments that stay warm long after the lights fade. Wishing everyone an extraordinary 2027.${signOff}`,
        },
      ];
    }

    if (params.tone === "Grateful") {
      return [
        {
          label: "Open Thanks",
          message: `Happy New Year 2027, everyone. Stepping into this new year with deep gratitude for every kindness, conversation, and shared smile from 2026.${memoryLine} Wishing peace, health, and abundance to you all.${signOff}`,
        },
        {
          label: "Warm Gratitude",
          message: `To all my friends, family, and everyone near and far—thank you for making 2026 lighter and more meaningful. May 2027 return every bit of warmth you put into the world.${signOff}`,
        },
        {
          label: "Full Hearts",
          message: `Before the new year settles in, thank you to everyone who brought joy, patience, and good company along the way. Wishing you all a genuinely bright 2027.${signOff}`,
        },
      ];
    }

    if (params.tone === "Encouraging") {
      return [
        {
          label: "Fresh Horizon",
          message: `Happy New Year 2027 to everyone! Whatever 2026 asked of you, you made it here stronger and wiser.${memoryLine} Wishing you steady courage, renewed hope, and pride in every step ahead.${signOff}`,
        },
        {
          label: "New Chapter",
          message: `May 2027 be the year everyone feels free to let go of what weighs them down and step boldly toward what lights them up. Wishing you all a hopeful, thriving year.${signOff}`,
        },
        {
          label: "Steady Light",
          message: `Sending strength and good wishes to everyone entering 2027. May your hard work bear fruit, your days feel lighter, and every corner of the year hold good surprises.${signOff}`,
        },
      ];
    }

    // Heartfelt universal default
    return [
      {
        label: "For Everyone",
        message: `Happy New Year 2027 to everyone near and far. Wishing you and your loved ones lasting peace, good health, warm company, and moments of genuine joy all year long.${memoryLine}${signOff}`,
      },
      {
        label: "Warm Classic",
        message: `As we welcome 2027, here is to leaving behind what felt heavy and carrying forward kindness, hope, and gratitude. Wishing every single one of you a bright and fulfilling year ahead.${signOff}`,
      },
      {
        label: "Simple Grace",
        message: `Raising a glass to everyone stepping into 2027. May your homes be filled with laughter, your days with calm, and your year with dreams coming quietly to life.${signOff}`,
      },
    ];
  }

  // Personalized fallback when a specific recipient name is provided
  const recipient = rawRecipient || "everyone";
  const salutation =
    params.relationship === "Group Chat" ||
    params.relationship === "Friends" ||
    params.relationship === "Colleagues"
      ? `${recipient},`
      : `Dear ${recipient},`;

  if (params.tone === "Short & Punchy") {
    return [
      {
        label: "Crisp Toast",
        message: `Cheers to 2027, ${recipient}! Wishing you big wins, unforgettable moments, and every good thing ahead.${signOff}`,
      },
      {
        label: "Golden Note",
        message: `Happy New Year 2027, ${recipient}. May the year ahead be brighter, calmer, and full of joy.${signOff}`,
      },
      {
        label: "Warm Spark",
        message: `Here's to fresh starts and bold adventures in 2027, ${recipient}. Let's make it one to remember.${signOff}`,
      },
    ];
  }

  if (params.tone === "Witty & Playful") {
    return [
      {
        label: "Playful Toast",
        message: `${salutation} 2027 is officially open—let's keep the best parts of 2026 and upgrade the rest.${memoryLine} Wishing you great stories, good coffee, and effortless wins.${signOff}`,
      },
      {
        label: "Lighthearted",
        message: `Happy New Year 2027, ${recipient}! Here's to collecting even better memories and keeping the laughter rolling all year long.${memoryLine}${signOff}`,
      },
      {
        label: "Cheeky Gala",
        message: `Raising a glass to 2027, ${recipient}. May ambitions stay tall, weekends stay long, and every bold plan fall into place.${signOff}`,
      },
    ];
  }

  if (params.tone === "Poetic & Grand") {
    return [
      {
        label: "Midnight Sky",
        message: `${salutation} As midnight clears the sky for 2027, wishing you a year luminous with wonder, quiet peace, and doors opening where you least expect them.${memoryLine}${signOff}`,
      },
      {
        label: "Starlit Wish",
        message: `Happy New Year 2027, ${recipient}. May time be generous to your dreams, gentle with your days, and rich with the people who make every season worth celebrating.${signOff}`,
      },
      {
        label: "Champagne Verse",
        message: `${salutation} Here is to unhurried mornings, courageous leaps, and moments that glow long after the lights fade. Wishing you an extraordinary 2027.${signOff}`,
      },
    ];
  }

  if (params.tone === "Grateful") {
    return [
      {
        label: "Deep Thanks",
        message: `${salutation} Stepping into 2027 with genuine gratitude for every conversation, kindness, and steady moment from this past year.${memoryLine} Wishing you abundant happiness ahead.${signOff}`,
      },
      {
        label: "Appreciation",
        message: `Happy New Year 2027, ${recipient}. Thank you for making 2026 lighter and more meaningful. I hope this new year returns every bit of warmth you share.${signOff}`,
      },
      {
        label: "Warm Gratitude",
        message: `${salutation} Before the calendar turns, thank you for showing up and bringing real joy into the year. Here is to an extraordinary 2027.${signOff}`,
      },
    ];
  }

  if (params.tone === "Encouraging") {
    return [
      {
        label: "Bold Horizon",
        message: `${salutation} You carry so much promise into 2027—trust the momentum you built and keep backing your biggest ideas.${memoryLine} Wishing you courage and pride in every milestone ahead.${signOff}`,
      },
      {
        label: "Fresh Chapter",
        message: `Happy New Year 2027, ${recipient}. May this be the year you say yes to what lights you up and let go of what weighs you down.${signOff}`,
      },
      {
        label: "Steady Lift",
        message: `${salutation} Whatever 2027 holds, remember how resilient and capable you already are. Cheering for your health, happiness, and every dream on your horizon.${signOff}`,
      },
    ];
  }

  return [
    {
      label: "Warm Classic",
      message: `${salutation} Wishing you health, peace, laughter, and deeply fulfilling moments all throughout 2027.${memoryLine}${signOff}`,
    },
    {
      label: "Midnight Note",
      message: `Happy New Year 2027, ${recipient}. May your days ahead be filled with genuine calm, exciting milestones, and time with the people you love most.${signOff}`,
    },
    {
      label: "Simple Grace",
      message: `${salutation} Here's to leaving behind everything heavy and carrying forward kindness, clarity, and good company into 2027.${signOff}`,
    },
  ];
}
