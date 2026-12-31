export type ShellAudioKind =
  | "chrysanthemum"
  | "peony"
  | "willow"
  | "brocade"
  | "crossette"
  | "palm"
  | "doubleRing";

/**
 * Generates a realistic soft-clipping curve (subtle analog air saturation)
 * so layered firework cracks and booms glue together without harsh digital clipping.
 */
function createSaturationCurve(amount = 2.4): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const k = Math.max(0.5, amount);
  const norm = Math.tanh(k);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(k * x) / norm;
  }
  return curve;
}

class FireworksAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private saturator: WaveShaperNode | null = null;

  private whiteBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private cracklePopBuffer: AudioBuffer | null = null;

  private enabled = false;
  private volume = 0.78;
  private lastExplosionAt = 0;
  private lastLaunchAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      const sampleRate = ctx.sampleRate;

      // Subtle analog saturation + concert PA compressor
      const saturator = ctx.createWaveShaper();
      saturator.curve = createSaturationCurve(2.6);
      saturator.oversample = "2x";

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, ctx.currentTime);
      compressor.knee.setValueAtTime(12, ctx.currentTime);
      compressor.ratio.setValueAtTime(7.5, ctx.currentTime);
      compressor.attack.setValueAtTime(0.002, ctx.currentTime);
      compressor.release.setValueAtTime(0.24, ctx.currentTime);

      // El Grande Mastering EQ: Bass / Mid-clarity / Treble / Tweeter
      const bassEQ = ctx.createBiquadFilter();
      bassEQ.type = "lowshelf";
      bassEQ.frequency.setValueAtTime(95, ctx.currentTime);
      bassEQ.gain.setValueAtTime(7.5, ctx.currentTime);

      const midScoop = ctx.createBiquadFilter();
      midScoop.type = "peaking";
      midScoop.frequency.setValueAtTime(420, ctx.currentTime);
      midScoop.Q.setValueAtTime(0.8, ctx.currentTime);
      midScoop.gain.setValueAtTime(-2.5, ctx.currentTime);

      const trebleEQ = ctx.createBiquadFilter();
      trebleEQ.type = "peaking";
      trebleEQ.frequency.setValueAtTime(3200, ctx.currentTime);
      trebleEQ.Q.setValueAtTime(0.7, ctx.currentTime);
      trebleEQ.gain.setValueAtTime(6.0, ctx.currentTime);

      const tweeterEQ = ctx.createBiquadFilter();
      tweeterEQ.type = "highshelf";
      tweeterEQ.frequency.setValueAtTime(7600, ctx.currentTime);
      tweeterEQ.gain.setValueAtTime(8.0, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(this.enabled ? this.volume : 0, ctx.currentTime);

      const dryBus = ctx.createGain();
      dryBus.gain.setValueAtTime(1.05, ctx.currentTime);

      // Store EQ wiring target on instance via compressor -> EQ chain -> masterGain
      compressor.connect(bassEQ);
      bassEQ.connect(midScoop);
      midScoop.connect(trebleEQ);
      trebleEQ.connect(tweeterEQ);
      tweeterEQ.connect(masterGain);

      // 1. White noise buffer (3.0s) for sharp air-snap transients
      const noiseLen = Math.floor(sampleRate * 3.0);
      const whiteBuffer = ctx.createBuffer(1, noiseLen, sampleRate);
      const whiteData = whiteBuffer.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        whiteData[i] = Math.random() * 2 - 1;
      }

      // 2. Pink noise buffer (Paul Kellet's filter) — natural acoustic explosion body
      const pinkBuffer = ctx.createBuffer(1, noiseLen, sampleRate);
      const pinkData = pinkBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < noiseLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        pinkData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.14;
        b6 = w * 0.115926;
      }

      // 3. Brown noise buffer (4.0s) — deep rolling outdoor thunder rumble
      const brownLen = Math.floor(sampleRate * 4.0);
      const brownBuffer = ctx.createBuffer(1, brownLen, sampleRate);
      const brownData = brownBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < brownLen; i++) {
        const w = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.032 * w) / 1.032;
        brownData[i] = lastOut * 3.4;
      }

      // 4. Short impulse pop buffer (25ms) for realistic individual crackle snaps
      const popLen = Math.floor(sampleRate * 0.025);
      const cracklePopBuffer = ctx.createBuffer(1, popLen, sampleRate);
      const popData = cracklePopBuffer.getChannelData(0);
      for (let i = 0; i < popLen; i++) {
        const t = i / popLen;
        // Very sharp asymmetric transient like a tiny bursting star capsule
        const env = Math.pow(1 - t, 4.5) * (t < 0.04 ? t / 0.04 : 1);
        popData[i] = (Math.random() * 2 - 1) * env;
      }

      // 5. Realistic open-harbor rolling reverb IR (3.3s stereo with early city/water reflections)
      const irLen = Math.floor(sampleRate * 3.3);
      const irBuffer = ctx.createBuffer(2, irLen, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const channel = irBuffer.getChannelData(ch);
        let lp1 = 0;
        let lp2 = 0;
        // Slight asymmetric early reflections simulating distant buildings across a harbor
        const echoOffsets =
          ch === 0
            ? [0.09, 0.18, 0.31, 0.47, 0.68]
            : [0.11, 0.22, 0.36, 0.54, 0.76];
        for (let i = 0; i < irLen; i++) {
          const t = i / sampleRate;
          const normT = i / irLen;
          // Smooth rolling tail (darker over time as high frequencies dissipate in air)
          const env = Math.pow(1 - normT, 2.35) * (1 - Math.exp(-t * 45));
          let sample = (Math.random() * 2 - 1) * env * 0.55;

          // Distinct distant slapback echoes from waterfront architecture
          for (let e = 0; e < echoOffsets.length; e++) {
            const diff = Math.abs(t - echoOffsets[e]);
            if (diff < 0.025) {
              const bump = Math.exp(-(diff * diff) / 0.00018) * (0.42 / (e + 1));
              sample += (Math.random() * 2 - 1) * bump;
            }
          }

          // Two-pole lowpass so the outdoor echo sounds massive, dark, and natural
          const cutoffMix = 0.28 + 0.55 * normT;
          lp1 = lp1 * cutoffMix + sample * (1 - cutoffMix);
          lp2 = lp2 * 0.58 + lp1 * 0.42;
          channel[i] = lp2 * 1.6;
        }
      }

      const reverbNode = ctx.createConvolver();
      reverbNode.buffer = irBuffer;

      const reverbGain = ctx.createGain();
      reverbGain.gain.setValueAtTime(0.58, ctx.currentTime);

      dryBus.connect(saturator);
      saturator.connect(compressor);
      reverbNode.connect(reverbGain);
      reverbGain.connect(compressor);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.saturator = saturator;
      this.compressor = compressor;
      this.dryBus = dryBus;
      this.reverbNode = reverbNode;
      this.reverbGain = reverbGain;
      this.masterGain = masterGain;

      this.whiteBuffer = whiteBuffer;
      this.pinkBuffer = pinkBuffer;
      this.brownBuffer = brownBuffer;
      this.cracklePopBuffer = cracklePopBuffer;
    }
    return this.ctx;
  }

  public async setEnabled(nextEnabled: boolean): Promise<boolean> {
    this.enabled = nextEnabled;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (nextEnabled) {
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {
          return false;
        }
      }
      if (this.masterGain) {
        const now = ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.volume, now, 0.04);
      }
    } else if (this.masterGain) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.05);
    }

    return this.enabled;
  }

  public setVolume(nextVolume: number) {
    this.volume = Math.max(0, Math.min(1, nextVolume));
    if (this.ctx && this.masterGain && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended" && this.enabled) {
      ctx.resume().catch(() => {});
    }
  }

  private createPanner(ctx: AudioContext, panValue: number): AudioNode {
    const clamped = Math.max(-0.85, Math.min(0.85, panValue));
    if (typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamped, ctx.currentTime);
      return panner;
    }
    return ctx.createGain();
  }

  /**
   * Realistic mortar lift-charge "THOOMP" (hollow cardboard tube pop + faint puff of air).
   * No whistles, no sirens, no tweeting tones.
   */
  public playLaunch(panX = 0, intensity = 1) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (
      !ctx ||
      ctx.state !== "running" ||
      !this.dryBus ||
      !this.reverbNode ||
      !this.pinkBuffer
    ) {
      return;
    }

    const now = ctx.currentTime;
    if (now - this.lastLaunchAt < 0.08) return;
    this.lastLaunchAt = now;

    const panner = this.createPanner(ctx, panX);
    panner.connect(this.dryBus);

    // Light distance reverb send on mortar thump
    const verbSend = ctx.createGain();
    verbSend.gain.setValueAtTime(0.22, now);
    panner.connect(verbSend);
    verbSend.connect(this.reverbNode);

    const size = Math.max(0.75, Math.min(1.25, intensity));

    // 1. Hollow mortar tube resonance ("thoomp")
    const thump = ctx.createOscillator();
    thump.type = "sine";
    const startHz = 95 + Math.random() * 24;
    thump.frequency.setValueAtTime(startHz, now);
    thump.frequency.exponentialRampToValueAtTime(42 + Math.random() * 8, now + 0.14);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.14 * size, now + 0.007);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    thump.connect(thumpGain);
    thumpGain.connect(panner);
    thump.start(now);
    thump.stop(now + 0.2);

    // 2. Short low-end air puff exiting the tube
    const puff = ctx.createBufferSource();
    puff.buffer = this.pinkBuffer;

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(340 + Math.random() * 90, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.2);

    const puffGain = ctx.createGain();
    puffGain.gain.setValueAtTime(0.0001, now);
    puffGain.gain.linearRampToValueAtTime(0.095 * size, now + 0.01);
    puffGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    puff.connect(lp);
    lp.connect(puffGain);
    puffGain.connect(panner);
    puff.start(now, Math.random() * 1.4, 0.26);
  }

  /**
   * Realistic multi-stage aerial firework burst:
   * - Distance-scaled acoustic delay and air absorption
   * - Supersonic crack transient
   * - Pink/brown noise expanding pressure wave & rolling thunder tail
   * - Shell-specific crackle & secondary crossette pops
   */
  public playExplosion(
    panX = 0,
    scale = 1,
    kind: ShellAudioKind = "chrysanthemum",
    distanceNorm = 0.45
  ) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (
      !ctx ||
      ctx.state !== "running" ||
      !this.dryBus ||
      !this.reverbNode ||
      !this.whiteBuffer ||
      !this.pinkBuffer ||
      !this.brownBuffer
    ) {
      return;
    }

    const baseNow = ctx.currentTime;
    if (baseNow - this.lastExplosionAt < 0.042) return;
    this.lastExplosionAt = baseNow;

    // Subtle distance modeling (0 = closer/brighter, 1 = higher/farther/warmer)
    const dist = Math.max(0.1, Math.min(1, distanceNorm));
    const speedDelay = 0.025 + dist * 0.095;
    const now = baseNow + speedDelay;
    const airCutoffFactor = 1.15 - dist * 0.42;

    const panner = this.createPanner(ctx, panX);
    panner.connect(this.dryBus);

    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(0.48 + dist * 0.34, now);
    panner.connect(reverbSend);
    reverbSend.connect(this.reverbNode);

    const size = Math.max(0.7, Math.min(1.45, scale));
    const isHeavy = kind === "brocade" || kind === "chrysanthemum" || kind === "doubleRing";
    const isSoft = kind === "willow" || kind === "palm";

    // Layer 1: Supersonic treble crack transient (sharp physical shell break)
    const crack = ctx.createBufferSource();
    crack.buffer = this.whiteBuffer;

    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = "bandpass";
    crackFilter.frequency.setValueAtTime((2400 + Math.random() * 1400) * airCutoffFactor, now);
    crackFilter.Q.setValueAtTime(0.65, now);

    const crackGain = ctx.createGain();
    const crackPeak = (isSoft ? 0.3 : isHeavy ? 0.52 : 0.42) * size;
    crackGain.gain.setValueAtTime(0.0001, now);
    crackGain.gain.linearRampToValueAtTime(crackPeak, now + 0.002);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + (isHeavy ? 0.095 : 0.07));

    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(panner);
    crack.start(now, Math.random() * 1.5, 0.14);

    // Layer 1B: Hi-fi Tweeter Sparkle Burst (crisp 6.5kHz–12kHz sizzle flash)
    const tweeterBurst = ctx.createBufferSource();
    tweeterBurst.buffer = this.whiteBuffer;

    const tweeterHp = ctx.createBiquadFilter();
    tweeterHp.type = "highpass";
    tweeterHp.frequency.setValueAtTime((6200 + Math.random() * 1600) * airCutoffFactor, now);

    const tweeterGain = ctx.createGain();
    const twPeak = (isSoft ? 0.16 : isHeavy ? 0.28 : 0.22) * size;
    tweeterGain.gain.setValueAtTime(0.0001, now);
    tweeterGain.gain.linearRampToValueAtTime(twPeak, now + 0.003);
    tweeterGain.gain.exponentialRampToValueAtTime(twPeak * 0.28, now + 0.14 * size);
    tweeterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52 * size);

    tweeterBurst.connect(tweeterHp);
    tweeterHp.connect(tweeterGain);
    tweeterGain.connect(panner);
    tweeterBurst.start(now, Math.random() * 1.2, 0.6 * size);

    // Layer 2: Natural pink-noise explosion body sweeping downward
    const body = ctx.createBufferSource();
    body.buffer = this.pinkBuffer;

    const bodyLp = ctx.createBiquadFilter();
    bodyLp.type = "lowpass";
    bodyLp.frequency.setValueAtTime((1450 + Math.random() * 340) * airCutoffFactor, now);
    bodyLp.frequency.exponentialRampToValueAtTime(78, now + 1.05 * size);
    bodyLp.Q.setValueAtTime(0.85, now);

    const bodyGain = ctx.createGain();
    const bodyPeak = (isSoft ? 0.5 : 0.78) * size;
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(bodyPeak, now + 0.005);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.12 * size);

    body.connect(bodyLp);
    bodyLp.connect(bodyGain);
    bodyGain.connect(panner);
    body.start(now, Math.random() * 1.1, 1.25 * size);

    // Layer 3: El Grande brown-noise rolling thunder tail
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.brownBuffer;

    const rumbleLp = ctx.createBiquadFilter();
    rumbleLp.type = "lowpass";
    rumbleLp.frequency.setValueAtTime(240 + Math.random() * 65, now);
    rumbleLp.frequency.exponentialRampToValueAtTime(52, now + 2.35 * size);

    const rumbleGain = ctx.createGain();
    const rumblePeak = (isSoft ? 0.62 : 0.92) * size;
    rumbleGain.gain.setValueAtTime(0.0001, now);
    rumbleGain.gain.linearRampToValueAtTime(rumblePeak, now + 0.028);
    rumbleGain.gain.exponentialRampToValueAtTime(rumblePeak * 0.48, now + 0.34 * size);
    rumbleGain.gain.exponentialRampToValueAtTime(rumblePeak * 0.3, now + 0.72 * size);
    rumbleGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.45 * size);

    rumble.connect(rumbleLp);
    rumbleLp.connect(rumbleGain);
    rumbleGain.connect(panner);
    rumble.start(now, Math.random() * 1.4, 2.6 * size);

    // Layer 4: Dual Sub-Bass Cannon (stadium chest thump + low pressure wave)
    const subKick = ctx.createOscillator();
    subKick.type = "sine";
    subKick.frequency.setValueAtTime(112 + Math.random() * 18, now);
    subKick.frequency.exponentialRampToValueAtTime(28 + Math.random() * 5, now + 0.36 * size);

    const subKickGain = ctx.createGain();
    subKickGain.gain.setValueAtTime(0.0001, now);
    subKickGain.gain.linearRampToValueAtTime((isSoft ? 0.34 : 0.5) * size, now + 0.008);
    subKickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46 * size);

    subKick.connect(subKickGain);
    subKickGain.connect(panner);
    subKick.start(now);
    subKick.stop(now + 0.5 * size);

    const subDeep = ctx.createOscillator();
    subDeep.type = "sine";
    subDeep.frequency.setValueAtTime(60 + Math.random() * 10, now);
    subDeep.frequency.exponentialRampToValueAtTime(22, now + 0.65 * size);

    const subDeepGain = ctx.createGain();
    subDeepGain.gain.setValueAtTime(0.0001, now);
    subDeepGain.gain.linearRampToValueAtTime((isSoft ? 0.24 : 0.38) * size, now + 0.025);
    subDeepGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78 * size);

    subDeep.connect(subDeepGain);
    subDeepGain.connect(panner);
    subDeep.start(now);
    subDeep.stop(now + 0.82 * size);

    // Layer 5: Shell-specific El Grande acoustics
    if (kind === "doubleRing") {
      this.playSecondarySnap(panX + 0.08, speedDelay + 0.075, 0.9 * size);
      this.playCrackleCluster(panX, 12, speedDelay + 0.2, 0.62 * size, 1.0);
    } else if (kind === "crossette") {
      for (let c = 0; c < 4; c++) {
        const splitPan = panX + (c % 2 === 0 ? -1 : 1) * (0.08 + Math.random() * 0.14);
        this.playSecondarySnap(
          splitPan,
          speedDelay + 0.32 + c * 0.055 + Math.random() * 0.08,
          0.68 * size
        );
      }
      this.playCrackleCluster(panX, 14, speedDelay + 0.38, 0.65 * size, 1.15);
    } else if (kind === "brocade") {
      this.playCrackleCluster(panX, 26, speedDelay + 0.2, 1.0 * size, 1.45);
    } else if (kind === "willow" || kind === "palm") {
      this.playGentleFizz(panX, speedDelay + 0.1, 0.88 * size, 1.55);
      this.playCrackleCluster(panX, 10, speedDelay + 0.38, 0.48 * size, 1.3);
    } else if (kind === "peony" || kind === "chrysanthemum") {
      this.playCrackleCluster(panX, 14, speedDelay + 0.22, 0.68 * size, 1.05);
    }
  }

  private playSecondarySnap(panX: number, delayOffset: number, intensity: number) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.reverbNode || !this.pinkBuffer || !this.whiteBuffer) {
      return;
    }

    const start = ctx.currentTime + delayOffset;
    const panner = this.createPanner(ctx, panX);
    panner.connect(this.dryBus);

    const verbSend = ctx.createGain();
    verbSend.gain.setValueAtTime(0.42, start);
    panner.connect(verbSend);
    verbSend.connect(this.reverbNode);

    const snap = ctx.createBufferSource();
    snap.buffer = this.whiteBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1400 + Math.random() * 500, start);
    bp.Q.setValueAtTime(0.85, start);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, start);
    sg.gain.linearRampToValueAtTime(0.24 * intensity, start + 0.002);
    sg.gain.exponentialRampToValueAtTime(0.0001, start + 0.065);

    snap.connect(bp);
    bp.connect(sg);
    sg.connect(panner);
    snap.start(start, Math.random(), 0.1);

    const thump = ctx.createBufferSource();
    thump.buffer = this.pinkBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(520, start);
    lp.frequency.exponentialRampToValueAtTime(95, start + 0.35);

    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, start);
    tg.gain.linearRampToValueAtTime(0.32 * intensity, start + 0.006);
    tg.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);

    thump.connect(lp);
    lp.connect(tg);
    tg.connect(panner);
    thump.start(start, Math.random(), 0.42);
  }

  private playGentleFizz(
    panX: number,
    delayOffset: number,
    intensity: number,
    duration: number
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.pinkBuffer) return;

    const start = ctx.currentTime + delayOffset;
    const panner = this.createPanner(ctx, panX);
    panner.connect(this.dryBus);

    const src = ctx.createBufferSource();
    src.buffer = this.pinkBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2200 + Math.random() * 600, start);
    bp.frequency.exponentialRampToValueAtTime(1100, start + duration);
    bp.Q.setValueAtTime(0.65, start);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.045 * intensity, start + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(bp);
    bp.connect(g);
    g.connect(panner);
    src.start(start, Math.random(), duration + 0.08);
  }

  /**
   * Authentic "dragon egg" crackling star pops using tiny impulsive noise bursts
   * scattered unevenly across stereo width and time.
   */
  public playCrackleCluster(
    panX = 0,
    count = 12,
    delayOffset = 0.22,
    intensity = 0.75,
    spreadSeconds = 1.0
  ) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (
      !ctx ||
      ctx.state !== "running" ||
      !this.dryBus ||
      !this.reverbNode ||
      !this.cracklePopBuffer
    ) {
      return;
    }

    const baseTime = ctx.currentTime + delayOffset;
    for (let i = 0; i < count; i++) {
      // Cluster slightly thicker near the start, tapering organically
      const u = Math.pow(Math.random(), 0.72);
      const start = baseTime + u * spreadSeconds;
      const localPan = panX + (Math.random() - 0.5) * 0.42;
      const panner = this.createPanner(ctx, localPan);
      panner.connect(this.dryBus);

      const src = ctx.createBufferSource();
      src.buffer = this.cracklePopBuffer;
      // Wide playback rate for distinct treble & tweeter diamond star pops
      src.playbackRate.setValueAtTime(0.85 + Math.random() * 1.35, start);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2400 + Math.random() * 5600, start);
      bp.Q.setValueAtTime(0.95, start);

      const g = ctx.createGain();
      const fade = 1 - u * 0.52;
      const peak = (0.2 + Math.random() * 0.28) * intensity * fade;
      g.gain.setValueAtTime(peak, start);

      src.connect(bp);
      bp.connect(g);
      g.connect(panner);
      src.start(start);
    }
  }

  public playCountdownTick(secondsLeft: number) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running" || !this.compressor) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    const freq = secondsLeft <= 3 ? 880 : 660;
    osc.frequency.setValueAtTime(freq, now);

    const overtone = ctx.createOscillator();
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(secondsLeft <= 3 ? 0.14 : 0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    osc.connect(gain);
    overtone.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.36);
    overtone.stop(now + 0.36);
  }

  public playMidnightChime() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running" || !this.compressor || !this.reverbNode) {
      return;
    }

    const now = ctx.currentTime;
    // Radiant warm major-9th celebration chord (C5, G5, B5, D6, G6)
    const notes = [523.25, 783.99, 987.77, 1174.66, 1567.98];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.14;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      const harmonic = ctx.createOscillator();
      harmonic.type = "triangle";
      harmonic.frequency.setValueAtTime(freq * 2, start);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.11 / (1 + idx * 0.15), start + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 2.6);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.0001, start);
      hGain.gain.linearRampToValueAtTime(0.03, start + 0.015);
      hGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);

      osc.connect(g);
      harmonic.connect(hGain);
      hGain.connect(g);
      g.connect(this.compressor!);
      g.connect(this.reverbNode!);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + 2.7);
      harmonic.stop(start + 0.8);
    });
  }

  public playSuspenseTick(step: number) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running" || !this.compressor || !this.reverbNode) {
      return;
    }

    const now = ctx.currentTime;
    const freqs = [392.0, 493.88, 587.33]; // G4 -> B4 -> D5 gentle rising anticipation
    const freq = freqs[Math.min(step, freqs.length - 1)];

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    osc.connect(g);
    g.connect(this.compressor);
    g.connect(this.reverbNode);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public playRevealChime() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running" || !this.compressor || !this.reverbNode) {
      return;
    }

    const now = ctx.currentTime;
    // Delicate shimmering golden chord reveal (G4, B4, D5, F#5, A5, D6)
    const notes = [392.0, 493.88, 587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.065;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.072 / (1 + idx * 0.1), start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.8);

      osc.connect(g);
      g.connect(this.compressor!);
      g.connect(this.reverbNode!);
      osc.start(start);
      osc.stop(start + 1.85);
    });
  }
}

export const fireworksAudio = new FireworksAudioEngine();
