import { useEffect, useImperativeHandle, useRef, forwardRef } from "react";
import { fireworksAudio, type ShellAudioKind } from "../lib/fireworksAudio";

export interface FireworksCanvasHandle {
  launchBurst: (count?: number) => void;
  launchFinale: () => void;
  launchAt: (clientX: number, clientY: number) => void;
}

interface FireworksCanvasProps {
  autoShow: boolean;
  isFinaleActive: boolean;
  reducedMotion: boolean;
  onSkyInteract?: () => void;
}

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  tint: string;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  secondaryColor: string;
  kind: ShellAudioKind;
  scale: number;
  trail: Array<{ x: number; y: number }>;
  wobblePhase: number;
}

interface Particle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  size: number;
  strobe: boolean;
  strobePhase: number;
  crossette: boolean;
  willow: boolean;
  glitter: boolean;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  decay: number;
  color: string;
}

interface FlashGlow {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

interface ClickRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

const PALETTES: Array<{ primary: string; secondary: string; rgb: string }> = [
  { primary: "#F5D08A", secondary: "#FFF7E6", rgb: "245, 208, 138" }, // Champagne Gala
  { primary: "#FBBF24", secondary: "#FFE4B5", rgb: "251, 191, 36" },  // Molten Gold
  { primary: "#60A5FA", secondary: "#E0F2FE", rgb: "96, 165, 250" },  // Sapphire Spark
  { primary: "#FB7185", secondary: "#F5D08A", rgb: "251, 113, 133" }, // Ruby Rose & Gold
  { primary: "#34D399", secondary: "#FEF3C7", rgb: "52, 211, 153" },  // Emerald Prism
  { primary: "#C084FC", secondary: "#FBCFE8", rgb: "192, 132, 252" }, // Amethyst & Pearl
  { primary: "#FB923C", secondary: "#FFF1C1", rgb: "251, 146, 60" },  // Amber Coral
  { primary: "#38BDF8", secondary: "#F5D08A", rgb: "56, 189, 248" },  // Azure & Gold
];

const SHELL_TYPES: ShellAudioKind[] = [
  "chrysanthemum",
  "chrysanthemum",
  "peony",
  "willow",
  "willow",
  "brocade",
  "crossette",
  "palm",
  "doubleRing",
];

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export const FireworksCanvas = forwardRef<FireworksCanvasHandle, FireworksCanvasProps>(
  function FireworksCanvas(
    { autoShow, isFinaleActive, reducedMotion, onSkyInteract },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const autoShowRef = useRef(autoShow);
    const finaleRef = useRef(isFinaleActive);
    const reducedRef = useRef(reducedMotion);

    const widthRef = useRef(0);
    const heightRef = useRef(0);
    const starsRef = useRef<Star[]>([]);
    const rocketsRef = useRef<Rocket[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const smokesRef = useRef<SmokePuff[]>([]);
    const glowsRef = useRef<FlashGlow[]>([]);
    const ripplesRef = useRef<ClickRipple[]>([]);
    const finaleTimersRef = useRef<number[]>([]);
    const spawnRocketRef = useRef<
      (targetXRatio?: number, targetYRatio?: number, forcedKind?: ShellAudioKind, forcedScale?: number) => void
    >(() => {});

    useEffect(() => {
      autoShowRef.current = autoShow;
    }, [autoShow]);

    useEffect(() => {
      finaleRef.current = isFinaleActive;
    }, [isFinaleActive]);

    useEffect(() => {
      reducedRef.current = reducedMotion;
    }, [reducedMotion]);

    useImperativeHandle(ref, () => ({
      launchBurst: (count = 5) => {
        for (let i = 0; i < count; i++) {
          const delay = i * 160 + Math.random() * 90;
          const timer = window.setTimeout(() => {
            const xRatio = count === 1 ? 0.5 : 0.14 + (0.72 * i) / Math.max(1, count - 1) + rand(-0.06, 0.06);
            spawnRocketRef.current(xRatio, rand(0.16, 0.4), undefined, rand(1.0, 1.32));
          }, delay);
          finaleTimersRef.current.push(timer);
        }
      },
      launchFinale: () => {
        // Choreographed 7.5-second multi-wave grand finale barrage
        const waves: Array<{ delay: number; count: number; spread?: "fan" | "center" | "crown" }> = [
          { delay: 0, count: 3, spread: "fan" },
          { delay: 550, count: 4, spread: "fan" },
          { delay: 1150, count: 5, spread: "fan" },
          { delay: 1850, count: 4, spread: "center" },
          { delay: 2500, count: 6, spread: "fan" },
          { delay: 3300, count: 5, spread: "crown" },
          { delay: 4200, count: 6, spread: "fan" },
          { delay: 5100, count: 7, spread: "fan" },
          { delay: 6200, count: 5, spread: "crown" },
        ];

        waves.forEach((wave) => {
          const timer = window.setTimeout(() => {
            for (let i = 0; i < wave.count; i++) {
              const innerDelay = i * 95 + Math.random() * 60;
              const innerTimer = window.setTimeout(() => {
                let xRatio = rand(0.12, 0.88);
                let yRatio = rand(0.15, 0.42);
                let kind: ShellAudioKind | undefined;
                let scale = rand(1.05, 1.42);

                if (wave.spread === "fan") {
                  xRatio = 0.1 + (0.8 * i) / Math.max(1, wave.count - 1) + rand(-0.03, 0.03);
                  yRatio = rand(0.16, 0.36);
                } else if (wave.spread === "center") {
                  xRatio = rand(0.32, 0.68);
                  yRatio = rand(0.14, 0.28);
                  kind = "doubleRing";
                } else if (wave.spread === "crown") {
                  xRatio = 0.18 + (0.64 * i) / Math.max(1, wave.count - 1);
                  yRatio = rand(0.14, 0.25);
                  kind = i % 2 === 0 ? "willow" : "brocade";
                  scale = 1.4;
                }

                spawnRocketRef.current(xRatio, yRatio, kind, scale);
              }, innerDelay);
              finaleTimersRef.current.push(innerTimer);
            }
          }, wave.delay);
          finaleTimersRef.current.push(timer);
        });
      },
      launchAt: (clientX: number, clientY: number) => {
        onSkyInteract?.();
        const canvas = canvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        const w = rect?.width || widthRef.current || window.innerWidth;
        const h = rect?.height || heightRef.current || window.innerHeight;
        const localX = rect ? clientX - rect.left : clientX;
        const localY = rect ? clientY - rect.top : clientY;
        const xRatio = Math.max(0.05, Math.min(0.95, localX / w));
        const yRatio = Math.max(0.08, Math.min(0.74, localY / h));

        ripplesRef.current.push({
          x: xRatio * w,
          y: yRatio * h,
          r: 4,
          maxR: 58,
          alpha: 0.92,
          color: "244, 220, 170",
        });

        spawnRocketRef.current(xRatio, yRatio, undefined, rand(1.12, 1.42));
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) return;

      const initStars = (w: number, h: number) => {
        const count = Math.min(180, Math.floor((w * h) / 7200));
        const nextStars: Star[] = [];
        for (let i = 0; i < count; i++) {
          nextStars.push({
            x: Math.random() * w,
            y: Math.random() * h * 0.78,
            r: Math.random() < 0.14 ? rand(1.2, 1.9) : rand(0.45, 1.15),
            baseAlpha: rand(0.2, 0.78),
            phase: Math.random() * Math.PI * 2,
            speed: rand(0.6, 2.2),
            tint: Math.random() < 0.25 ? "#F5D08A" : Math.random() < 0.4 ? "#DBEAFE" : "#FFF7E6",
          });
        }
        starsRef.current = nextStars;
      };

      const resize = () => {
        const rect = canvas.parentElement?.getBoundingClientRect();
        const w = rect ? Math.floor(rect.width) : window.innerWidth;
        const h = rect ? Math.floor(rect.height) : window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        widthRef.current = w;
        heightRef.current = h;
        canvas.width = Math.max(1, Math.floor(w * dpr));
        canvas.height = Math.max(1, Math.floor(h * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        initStars(w, h);

        // Paint clean initial sky gradient immediately
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, "#05060A");
        sky.addColorStop(0.58, "#090C14");
        sky.addColorStop(0.86, "#101624");
        sky.addColorStop(1, "#080A10");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);
      };

      resize();
      window.addEventListener("resize", resize);

      const explode = (rocket: Rocket) => {
        const w = widthRef.current || 1;
        const h = heightRef.current || 1;
        const panX = (rocket.x / w) * 2 - 1;
        const distanceNorm = Math.max(0.1, Math.min(1, 1 - rocket.y / (h * 0.78)));
        const paletteMatch = PALETTES.find((p) => p.primary === rocket.color) || PALETTES[0];

        fireworksAudio.playExplosion(panX, rocket.scale, rocket.kind, distanceNorm);

        // Horizon flash bloom
        glowsRef.current.push({
          x: rocket.x,
          y: rocket.y,
          r: 220 * rocket.scale,
          alpha: 0.34,
          color: paletteMatch.rgb,
        });

        // Subtle atmospheric smoke clouds illuminated by explosion
        for (let i = 0; i < 3; i++) {
          smokesRef.current.push({
            x: rocket.x + rand(-22, 22),
            y: rocket.y + rand(-18, 18),
            vx: rand(-0.22, 0.22),
            vy: rand(-0.18, 0.08),
            r: rand(36, 72) * rocket.scale,
            alpha: rand(0.08, 0.14),
            decay: rand(0.0022, 0.0038),
            color: paletteMatch.rgb,
          });
        }

        const pushParticle = (p: Particle) => {
          if (particlesRef.current.length < 2400) {
            particlesRef.current.push(p);
          }
        };

        const baseSpeed = 4.6 * rocket.scale;

        if (rocket.kind === "chrysanthemum") {
          const count = Math.floor(110 * rocket.scale);
          for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + rand(-0.04, 0.04);
            const speed = baseSpeed * rand(0.75, 1.18);
            const isInner = i % 4 === 0;
            pushParticle({
              x: rocket.x,
              y: rocket.y,
              prevX: rocket.x,
              prevY: rocket.y,
              vx: Math.cos(angle) * (isInner ? speed * 0.62 : speed),
              vy: Math.sin(angle) * (isInner ? speed * 0.62 : speed),
              color: isInner ? rocket.secondaryColor : rocket.color,
              alpha: 1,
              decay: rand(0.011, 0.017),
              gravity: 0.042,
              drag: 0.982,
              size: isInner ? rand(1.6, 2.2) : rand(1.9, 2.9),
              strobe: Math.random() < 0.15,
              strobePhase: rand(0, 10),
              crossette: false,
              willow: false,
              glitter: Math.random() < 0.22,
            });
          }
        } else if (rocket.kind === "peony") {
          const count = Math.floor(125 * rocket.scale);
          for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const r = Math.pow(Math.random(), 0.45);
            const speed = baseSpeed * 1.1 * r;
            pushParticle({
              x: rocket.x,
              y: rocket.y,
              prevX: rocket.x,
              prevY: rocket.y,
              vx: Math.cos(theta) * speed,
              vy: Math.sin(theta) * speed,
              color: r < 0.45 ? "#FFF7E6" : Math.random() < 0.72 ? rocket.color : rocket.secondaryColor,
              alpha: 1,
              decay: rand(0.014, 0.022),
              gravity: 0.048,
              drag: 0.976,
              size: rand(1.8, 3.0),
              strobe: Math.random() < 0.25,
              strobePhase: rand(0, 12),
              crossette: false,
              willow: false,
              glitter: Math.random() < 0.3,
            });
          }
        } else if (rocket.kind === "willow") {
          const count = Math.floor(96 * rocket.scale);
          for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = baseSpeed * rand(0.45, 0.92);
            pushParticle({
              x: rocket.x,
              y: rocket.y,
              prevX: rocket.x,
              prevY: rocket.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 0.6,
              color: Math.random() < 0.68 ? "#F5D08A" : "#FFF3D1",
              alpha: 1,
              decay: rand(0.0055, 0.0095),
              gravity: 0.072,
              drag: 0.986,
              size: rand(1.8, 2.7),
              strobe: Math.random() < 0.32,
              strobePhase: rand(0, 15),
              crossette: false,
              willow: true,
              glitter: true,
            });
          }
        } else if (rocket.kind === "brocade") {
          const rings = 2;
          for (let ring = 0; ring < rings; ring++) {
            const count = Math.floor((ring === 0 ? 78 : 54) * rocket.scale);
            const ringSpeed = baseSpeed * (ring === 0 ? 1.08 : 0.66);
            for (let i = 0; i < count; i++) {
              const angle = (Math.PI * 2 * i) / count + rand(-0.03, 0.03);
              const s = ringSpeed * rand(0.92, 1.08);
              pushParticle({
                x: rocket.x,
                y: rocket.y,
                prevX: rocket.x,
                prevY: rocket.y,
                vx: Math.cos(angle) * s,
                vy: Math.sin(angle) * s,
                color: ring === 0 ? "#F5C45E" : rocket.color,
                alpha: 1,
                decay: rand(0.009, 0.014),
                gravity: 0.056,
                drag: 0.979,
                size: rand(2.2, 3.3),
                strobe: true,
                strobePhase: rand(0, 12),
                crossette: false,
                willow: true,
                glitter: true,
              });
            }
          }
        } else if (rocket.kind === "crossette") {
          const count = Math.floor(24 * rocket.scale);
          for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + rand(-0.06, 0.06);
            const s = baseSpeed * rand(0.85, 1.08);
            pushParticle({
              x: rocket.x,
              y: rocket.y,
              prevX: rocket.x,
              prevY: rocket.y,
              vx: Math.cos(angle) * s,
              vy: Math.sin(angle) * s,
              color: rocket.color,
              alpha: 1,
              decay: rand(0.022, 0.028),
              gravity: 0.035,
              drag: 0.985,
              size: 3.1,
              strobe: false,
              strobePhase: 0,
              crossette: true,
              willow: false,
              glitter: false,
            });
          }
        } else if (rocket.kind === "palm") {
          const fronds = 14;
          for (let f = 0; f < fronds; f++) {
            const baseAngle = (Math.PI * 2 * f) / fronds + rand(-0.08, 0.08);
            for (let j = 0; j < 7; j++) {
              const s = baseSpeed * (0.45 + j * 0.14) * rand(0.94, 1.06);
              pushParticle({
                x: rocket.x,
                y: rocket.y,
                prevX: rocket.x,
                prevY: rocket.y,
                vx: Math.cos(baseAngle) * s,
                vy: Math.sin(baseAngle) * s,
                color: j < 2 ? "#FFF7E6" : "#F5D08A",
                alpha: 1,
                decay: rand(0.009, 0.015),
                gravity: 0.068,
                drag: 0.981,
                size: 2.2 + (6 - j) * 0.18,
                strobe: j > 4,
                strobePhase: rand(0, 8),
                crossette: false,
                willow: true,
                glitter: true,
              });
            }
          }
        } else if (rocket.kind === "doubleRing") {
          const outerCount = Math.floor(64 * rocket.scale);
          const innerCount = Math.floor(38 * rocket.scale);
          const tilt = rand(-0.35, 0.35);
          for (let i = 0; i < outerCount; i++) {
            const a = (Math.PI * 2 * i) / outerCount;
            const ox = Math.cos(a) * baseSpeed * 1.08;
            const oy = Math.sin(a) * baseSpeed * 0.92;
            pushParticle({
              x: rocket.x,
              y: rocket.y,
              prevX: rocket.x,
              prevY: rocket.y,
              vx: ox * Math.cos(tilt) - oy * Math.sin(tilt),
              vy: ox * Math.sin(tilt) + oy * Math.cos(tilt),
              color: rocket.color,
              alpha: 1,
              decay: rand(0.012, 0.017),
              gravity: 0.036,
              drag: 0.982,
              size: 2.6,
              strobe: false,
              strobePhase: 0,
              crossette: false,
              willow: false,
              glitter: true,
            });
          }
          for (let i = 0; i < innerCount; i++) {
            const a = (Math.PI * 2 * i) / innerCount;
            pushParticle({
              x: rocket.x,
              y: rocket.y,
              prevX: rocket.x,
              prevY: rocket.y,
              vx: Math.cos(a) * baseSpeed * 0.56,
              vy: Math.sin(a) * baseSpeed * 0.56,
              color: rocket.secondaryColor,
              alpha: 1,
              decay: rand(0.014, 0.02),
              gravity: 0.034,
              drag: 0.981,
              size: 2.2,
              strobe: true,
              strobePhase: rand(0, 10),
              crossette: false,
              willow: false,
              glitter: false,
            });
          }
        }
      };

      const spawnRocket = (
        targetXRatio?: number,
        targetYRatio?: number,
        forcedKind?: ShellAudioKind,
        forcedScale?: number
      ) => {
        const w = widthRef.current || window.innerWidth;
        const h = heightRef.current || window.innerHeight;
        const tx = (targetXRatio !== undefined ? targetXRatio : rand(0.14, 0.86)) * w;
        const ty = (targetYRatio !== undefined ? targetYRatio : rand(0.15, 0.44)) * h;
        const startX = tx + rand(-w * 0.07, w * 0.07);
        const startY = h + 10;

        const gravity = 0.145;
        const dy = Math.max(120, startY - ty);
        const vy = -Math.sqrt(2 * gravity * dy);
        const flightFrames = Math.abs(vy) / gravity;
        const vx = (tx - startX) / Math.max(18, flightFrames);

        const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
        const kind =
          forcedKind || SHELL_TYPES[Math.floor(Math.random() * SHELL_TYPES.length)];
        const scale = forcedScale || rand(0.88, 1.3);

        rocketsRef.current.push({
          x: startX,
          y: startY,
          vx,
          vy,
          targetY: ty,
          color: palette.primary,
          secondaryColor: palette.secondary,
          kind,
          scale,
          trail: [],
          wobblePhase: Math.random() * Math.PI * 2,
        });

        fireworksAudio.playLaunch((startX / w) * 2 - 1, scale);
      };

      spawnRocketRef.current = spawnRocket;

      // Opening welcoming golden volley
      const introTimer1 = window.setTimeout(() => {
        spawnRocket(0.28, 0.28, "willow", 1.15);
      }, 280);
      const introTimer2 = window.setTimeout(() => {
        spawnRocket(0.72, 0.26, "chrysanthemum", 1.18);
      }, 620);
      const introTimer3 = window.setTimeout(() => {
        spawnRocket(0.5, 0.2, "brocade", 1.32);
      }, 980);

      let lastFrame = performance.now();
      let autoCooldown = reducedRef.current ? 3200 : 1250;
      let animId = 0;

      const frame = (now: number) => {
        const dt = Math.min(2.2, (now - lastFrame) / 16.666);
        lastFrame = now;

        const w = widthRef.current;
        const h = heightRef.current;
        const waterLine = h * 0.87;

        // Motion trail veil (preserves rich obsidian night without muddy buildup)
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "rgba(6, 8, 14, 0.22)";
        ctx.fillRect(0, 0, w, h);

        // Refresh subtle horizon midnight gradient so dark tones never flatten
        const horizonGrad = ctx.createLinearGradient(0, h * 0.56, 0, h);
        horizonGrad.addColorStop(0, "rgba(10, 14, 26, 0)");
        horizonGrad.addColorStop(0.72, "rgba(15, 20, 36, 0.24)");
        horizonGrad.addColorStop(1, "rgba(5, 7, 12, 0.42)");
        ctx.fillStyle = horizonGrad;
        ctx.fillRect(0, h * 0.56, w, h * 0.44);

        // Twinkling starfield
        for (let i = 0; i < starsRef.current.length; i++) {
          const s = starsRef.current[i];
          const twinkle = 0.65 + 0.35 * Math.sin(now * 0.001 * s.speed + s.phase);
          ctx.globalAlpha = s.baseAlpha * twinkle;
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Illuminated smoke puffs
        for (let i = smokesRef.current.length - 1; i >= 0; i--) {
          const sm = smokesRef.current[i];
          sm.x += sm.vx * dt;
          sm.y += sm.vy * dt;
          sm.r += 0.18 * dt;
          sm.alpha -= sm.decay * dt;
          if (sm.alpha <= 0.002) {
            smokesRef.current.splice(i, 1);
            continue;
          }
          const grad = ctx.createRadialGradient(sm.x, sm.y, 0, sm.x, sm.y, sm.r);
          grad.addColorStop(0, `rgba(${sm.color}, ${sm.alpha})`);
          grad.addColorStop(1, `rgba(${sm.color}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Additive lighting for rockets, blooms, and sparks
        ctx.globalCompositeOperation = "lighter";

        // Burst sky glow & subtle water reflection shimmer
        for (let i = glowsRef.current.length - 1; i >= 0; i--) {
          const g = glowsRef.current[i];
          g.alpha -= 0.015 * dt;
          if (g.alpha <= 0.005) {
            glowsRef.current.splice(i, 1);
            continue;
          }
          const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
          grad.addColorStop(0, `rgba(${g.color}, ${g.alpha})`);
          grad.addColorStop(0.5, `rgba(${g.color}, ${g.alpha * 0.35})`);
          grad.addColorStop(1, `rgba(${g.color}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
          ctx.fill();

          // Soft reflected glow on harbor waterline
          const ry = waterLine + (h - waterLine) * 0.45;
          const rGrad = ctx.createRadialGradient(g.x, ry, 0, g.x, ry, g.r * 0.85);
          rGrad.addColorStop(0, `rgba(${g.color}, ${g.alpha * 0.24})`);
          rGrad.addColorStop(1, `rgba(${g.color}, 0)`);
          ctx.fillStyle = rGrad;
          ctx.fillRect(g.x - g.r, waterLine, g.r * 2, h - waterLine);
        }

        // Tactile golden click-ring ripples
        for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
          const rp = ripplesRef.current[i];
          rp.r += (rp.maxR - rp.r) * 0.14 * dt + 0.9 * dt;
          rp.alpha -= 0.036 * dt;
          if (rp.alpha <= 0.01) {
            ripplesRef.current.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha * 0.78})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 247, 230, ${rp.alpha * 0.45})`;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, Math.max(1.5, 4.5 * rp.alpha), 0, Math.PI * 2);
          ctx.fill();
        }

        // Rising rockets
        for (let i = rocketsRef.current.length - 1; i >= 0; i--) {
          const r = rocketsRef.current[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 14) r.trail.shift();

          r.wobblePhase += 0.26 * dt;
          r.x += (r.vx + Math.sin(r.wobblePhase) * 0.2) * dt;
          r.y += r.vy * dt;
          r.vy += 0.145 * dt;

          // Draw incandescent tail
          if (r.trail.length > 1) {
            ctx.strokeStyle = "rgba(255, 232, 184, 0.7)";
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.moveTo(r.trail[0].x, r.trail[0].y);
            for (let t = 1; t < r.trail.length; t++) {
              ctx.lineTo(r.trail[t].x, r.trail[t].y);
            }
            ctx.stroke();
          }

          // Bright rocket head
          ctx.fillStyle = "#FFF7E6";
          ctx.beginPath();
          ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
          ctx.fill();

          if (r.vy >= -0.45 || r.y <= r.targetY) {
            explode(r);
            rocketsRef.current.splice(i, 1);
          }
        }

        // Burst particles
        const nextCrossettes: Particle[] = [];
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const p = particlesRef.current[i];
          p.prevX = p.x;
          p.prevY = p.y;

          const dragFactor = Math.pow(p.drag, dt);
          p.vx *= dragFactor;
          p.vy = p.vy * dragFactor + p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.alpha -= p.decay * dt;

          if (p.alpha <= 0.02 || p.y > h + 24) {
            if (p.crossette && p.alpha <= 0.04) {
              // Secondary 4-way crisp crossette crack
              for (let c = 0; c < 4; c++) {
                const a = (Math.PI / 2) * c + Math.PI / 4 + rand(-0.15, 0.15);
                nextCrossettes.push({
                  x: p.x,
                  y: p.y,
                  prevX: p.x,
                  prevY: p.y,
                  vx: Math.cos(a) * rand(2.3, 3.3),
                  vy: Math.sin(a) * rand(2.3, 3.3),
                  color: "#FFF7E6",
                  alpha: 1,
                  decay: rand(0.028, 0.042),
                  gravity: 0.055,
                  drag: 0.96,
                  size: 1.8,
                  strobe: true,
                  strobePhase: rand(0, 10),
                  crossette: false,
                  willow: false,
                  glitter: false,
                });
              }
            }
            particlesRef.current.splice(i, 1);
            continue;
          }

          let drawAlpha = p.alpha;
          if (p.strobe) {
            const blink = Math.sin(now * 0.028 + p.strobePhase);
            drawAlpha = blink > -0.15 ? p.alpha : p.alpha * 0.18;
          }

          // Tapered velocity streak
          ctx.globalAlpha = drawAlpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * (p.willow ? 0.82 : 0.95);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          // Hot luminous tip
          if (p.alpha > 0.35 || p.glitter) {
            ctx.fillStyle = p.glitter && Math.random() < 0.25 ? "#FFFFFF" : p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.52, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;

        if (nextCrossettes.length > 0) {
          for (let i = 0; i < nextCrossettes.length; i++) {
            if (particlesRef.current.length < 2500) {
              particlesRef.current.push(nextCrossettes[i]);
            }
          }
        }

        // Subtle dark horizon shoreline & distant silhouette line
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = "rgba(229, 193, 123, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, waterLine);
        ctx.lineTo(w, waterLine);
        ctx.stroke();

        // Continuous choreography
        if (autoShowRef.current) {
          autoCooldown -= dt * 16.666;
          if (autoCooldown <= 0) {
            if (finaleRef.current) {
              spawnRocket(rand(0.1, 0.9), rand(0.14, 0.36), undefined, rand(1.05, 1.38));
              if (Math.random() < 0.55) {
                spawnRocket(rand(0.15, 0.85), rand(0.18, 0.42), undefined, rand(0.95, 1.25));
              }
              autoCooldown = rand(280, 560);
            } else if (reducedRef.current) {
              spawnRocket(rand(0.2, 0.8), rand(0.18, 0.38), "chrysanthemum", 1.0);
              autoCooldown = 3600;
            } else {
              const volley = Math.random();
              if (volley < 0.22) {
                // Symmetrical gala pair
                const offset = rand(0.16, 0.32);
                spawnRocket(0.5 - offset, rand(0.18, 0.32), undefined, rand(1.0, 1.26));
                spawnRocket(0.5 + offset, rand(0.18, 0.32), undefined, rand(1.0, 1.26));
                autoCooldown = rand(1800, 2600);
              } else {
                spawnRocket(rand(0.14, 0.86), rand(0.16, 0.4), undefined, rand(0.95, 1.3));
                autoCooldown = rand(950, 1750);
              }
            }
          }
        }

        animId = window.requestAnimationFrame(frame);
      };

      animId = window.requestAnimationFrame(frame);

      return () => {
        window.cancelAnimationFrame(animId);
        window.clearTimeout(introTimer1);
        window.clearTimeout(introTimer2);
        window.clearTimeout(introTimer3);
        finaleTimersRef.current.forEach((t) => window.clearTimeout(t));
        finaleTimersRef.current = [];
        window.removeEventListener("resize", resize);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        aria-label="Interactive New Year 2027 fireworks sky. Click or tap anywhere on the hero stage to launch a firework."
        className="block h-full w-full cursor-crosshair touch-manipulation"
      />
    );
  }
);
