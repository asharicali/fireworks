import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ALLOWED_RELATIONSHIPS = [
  "Everyone",
  "Friends",
  "Family",
  "Colleagues",
  "Group Chat",
  "Best Friend",
  "Partner",
];

const ALLOWED_TONES = [
  "Heartfelt",
  "Witty & Playful",
  "Poetic & Grand",
  "Short & Punchy",
  "Grateful",
  "Encouraging",
];

const wishResponseSchema = {
  type: "object",
  properties: {
    wishes: {
      type: "array",
      description: "Exactly 3 distinct, share-ready New Year 2027 greetings.",
      items: {
        type: "object",
        properties: {
          label: {
            type: "string",
            description: "A concise 2-3 word style label for this variation.",
          },
          message: {
            type: "string",
            description: "The New Year 2027 message text, ready to copy or share on social media.",
          },
        },
        required: ["label", "message"],
      },
    },
  },
  required: ["wishes"],
};

function sanitizeInput(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/generate-wish", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "AI wish generation is unavailable right now because the API key is not configured.",
        });
        return;
      }

      const rawRecipient = sanitizeInput(req.body?.recipientName, 60);
      const senderName = sanitizeInput(req.body?.senderName, 60);
      const rawRelationship = sanitizeInput(req.body?.relationship, 40);
      const rawTone = sanitizeInput(req.body?.tone, 40);
      const sharedMemory = sanitizeInput(req.body?.sharedMemory, 240);

      const relationship = ALLOWED_RELATIONSHIPS.includes(rawRelationship)
        ? rawRelationship
        : "Everyone";
      const tone = ALLOWED_TONES.includes(rawTone) ? rawTone : "Heartfelt";

      const isUniversal =
        !rawRecipient ||
        rawRecipient.toLowerCase() === "everyone" ||
        relationship === "Everyone";

      const systemInstruction = [
        "You are an eloquent writer crafting universal, share-ready New Year 2027 greetings for social media, group chats, and messaging.",
        "Return exactly 3 distinct, natural, genuinely warm variations in the requested JSON format.",
        "Rules:",
        "- Mention the year 2027 naturally.",
        isUniversal
          ? "- Write universally so the message warmly addresses everyone (friends, family, colleagues, and followers near and far). Do NOT address a single person or start awkwardly with 'Dear Everyone,'—use natural inclusive phrasing."
          : `- Address the message naturally to ${rawRecipient} (${relationship}).`,
        "- Avoid clichés, corporate buzzwords, hashtags, or excessive emojis (use at most 1 tasteful emoji per message, or none at all).",
        "- For 'Short & Punchy', keep each message 1-2 crisp sentences (under 35 words).",
        "- For all other tones, keep each message between 2 and 4 well-crafted sentences (40-85 words).",
        "- If a sender name is provided, weave a natural warm sign-off at the end of each message.",
        "- If a 2026 highlight is provided, weave it in thoughtfully and specifically rather than repeating it word-for-word.",
      ].join("\n");

      const promptParts = [
        `Audience: ${isUniversal ? "Everyone (universal greeting for social media and all friends/family)" : rawRecipient}`,
        `Relationship: ${relationship}`,
        `Tone: ${tone}`,
      ];
      if (senderName) {
        promptParts.push(`Sender: ${senderName}`);
      }
      if (sharedMemory) {
        promptParts.push(`Highlight from 2026: ${sharedMemory}`);
      }
      promptParts.push(
        isUniversal
          ? "Write 3 distinct, universal New Year 2027 greetings addressed warmly to everyone."
          : "Write 3 distinct New Year 2027 wishes that feel authentic and ready to share."
      );

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: promptParts.join("\n"),
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: wishResponseSchema,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: "No wishes were returned by the AI model. Please try again.",
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        wishes?: Array<{ label?: string; message?: string }>;
      };

      const validWishes = Array.isArray(parsed?.wishes)
        ? parsed.wishes
            .filter(
              (item) =>
                item &&
                typeof item.message === "string" &&
                item.message.trim().length > 0
            )
            .slice(0, 3)
            .map((item, idx) => ({
              label:
                typeof item.label === "string" && item.label.trim()
                  ? item.label.trim().slice(0, 32)
                  : `Variation ${idx + 1}`,
              message: item.message!.trim(),
            }))
        : [];

      if (validWishes.length === 0) {
        res.status(502).json({
          error: "Could not format the generated wishes. Please try again.",
        });
        return;
      }

      res.json({ wishes: validWishes });
    } catch (err) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === "number" ? errorObj.status : 500;
      console.error("Error generating New Year wish:", errorObj?.message || err);

      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            "Unable to reach the AI wish service. Please verify the API key configuration in Settings > Secrets.",
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error:
            "The AI wish service is temporarily busy. Please try again in a moment or use Quick Presets.",
        });
        return;
      }

      res.status(500).json({
        error:
          "Something went wrong while crafting your custom wish. Please try again.",
      });
    }
  });

  const injectAbsoluteMeta = (html: string, baseUrl: string) => {
    const cleanBase = baseUrl.replace(/\/+$/, "");
    const imageUrl = `${cleanBase}/src/assets/images/midnight_gala_fireworks_1798720904375.jpg`;
    let updated = html
      .replace(
        'content="/src/assets/images/midnight_gala_fireworks_1798720904375.jpg"',
        `content="${imageUrl}"`
      )
      .replace(
        'content="/src/assets/images/midnight_gala_fireworks_1798720904375.jpg"',
        `content="${imageUrl}"`
      );
    if (!updated.includes('property="og:url"')) {
      updated = updated.replace(
        "</head>",
        `    <meta property="og:url" content="${cleanBase}/" />\n    <link rel="canonical" href="${cleanBase}/" />\n  </head>`
      );
    }
    return updated;
  };

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === "true" ? null : {},
      },
      appType: "custom",
    });
    // Vite 8 CSS modules still import updateStyle/createHotContext from /@vite/client
    // even when hmr: false and ws: false. Serve a lightweight no-WS shim before
    // vite.middlewares so styles load cleanly without failing WebSocket errors.
    app.get("/@vite/client", (_req, res) => {
      res
        .status(200)
        .set({ "Content-Type": "application/javascript; charset=utf-8" })
        .end(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);

    app.use("*", async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(__dirname, "index.html");
        const rawTemplate = fs.readFileSync(templatePath, "utf-8");
        const transformed = await vite.transformIndexHtml(url, rawTemplate);
        const withoutViteClient = transformed.replace(
          /<script[^>]+src="\/@vite\/client"[^>]*><\/script>\s*/i,
          ""
        );
        const appUrl =
          process.env.APP_URL || `${req.protocol}://${req.get("host") || "localhost:3000"}`;
        res.status(200).set({ "Content-Type": "text/html" }).end(
          injectAbsoluteMeta(withoutViteClient, appUrl)
        );
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));

    app.use("*", (req, res) => {
      const indexPath = path.join(distPath, "index.html");
      const rawHtml = fs.readFileSync(indexPath, "utf-8");
      const appUrl =
        process.env.APP_URL || `${req.protocol}://${req.get("host") || "localhost:3000"}`;
      res.status(200).set({ "Content-Type": "text/html" }).end(
        injectAbsoluteMeta(rawHtml, appUrl)
      );
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Midnight 2027 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
