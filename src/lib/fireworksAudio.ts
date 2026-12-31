export type ShellAudioKind =
  | "chrysanthemum"
  | "peony"
  | "willow"
  | "brocade"
  | "crossette"
  | "palm"
  | "doubleRing"
  | "salute"
  | "kamuro"
  | "strobe"
  | "tourbillon"
  | "crackle";

export type LaunchAudioProfile =
  | "mortar"
  | "whistle"
  | "screamer"
  | "hissTail"
  | "spinnerTail";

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
  private saluteImpulseBuffer: AudioBuffer | null = null;

  private enabled = false;
  private volume = 0.78;
  private lastExplosionAt = 0;
  private lastLaunchAt = 0;
  private lastWhistleAt = 0;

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
      compressor.attack.setValueAtTime(0.0015, ctx.currentTime);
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

      // Compressor -> Bass -> Mid -> Treble -> Tweeter -> Master
      compressor.connect(bassEQ);
      bassEQ.connect(midScoop);
      midScoop.connect(trebleEQ);
      trebleEQ.connect(tweeterEQ);
      tweeterEQ.connect(masterGain);

      // 1. White noise buffer (3.0s) for sharp air-snap transients & spark sizzle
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
        const env = Math.pow(1 - t, 4.5) * (t < 0.04 ? t / 0.04 : 1);
        popData[i] = (Math.random() * 2 - 1) * env;
      }

      // 5. Razor-sharp supersonic shockwave impulse (85ms) for Titanium Salute / Sharp Crack
      const saluteLen = Math.floor(sampleRate * 0.085);
      const saluteImpulseBuffer = ctx.createBuffer(1, saluteLen, sampleRate);
      const saluteData = saluteImpulseBuffer.getChannelData(0);
      for (let i = 0; i < saluteLen; i++) {
        const t = i / saluteLen;
        // Near-instantaneous shock front (< 0.8ms) + crisp N-wave slap + fast decay
        const shockFront = t < 0.01 ? 1.0 : Math.pow(1 - t, 3.2);
        const nWave = t < 0.035 ? Math.sin((t / 0.035) * Math.PI * 2) * 0.55 : 0;
        const snap = (Math.random() * 2 - 1) * shockFront;
        saluteData[i] = Math.max(-1, Math.min(1, snap * 0.92 + nWave));
      }

      // 6. Realistic open-harbor rolling reverb IR (3.3s stereo with early city/water reflections)
      const irLen = Math.floor(sampleRate * 3.3);
      const irBuffer = ctx.createBuffer(2, irLen, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const channel = irBuffer.getChannelData(ch);
        let lp1 = 0;
        let lp2 = 0;
        const echoOffsets =
          ch === 0
            ? [0.09, 0.18, 0.31, 0.47, 0.68]
            : [0.11, 0.22, 0.36, 0.54, 0.76];
        for (let i = 0; i < irLen; i++) {
          const t = i / sampleRate;
          const normT = i / irLen;
          const env = Math.pow(1 - normT, 2.35) * (1 - Math.exp(-t * 45));
          let sample = (Math.random() * 2 - 1) * env * 0.55;

          for (let e = 0; e < echoOffsets.length; e++) {
            const diff = Math.abs(t - echoOffsets[e]);
            if (diff < 0.025) {
              const bump = Math.exp(-(diff * diff) / 0.00018) * (0.42 / (e + 1));
              sample += (Math.random() * 2 - 1) * bump;
            }
          }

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
      this.saluteImpulseBuffer = saluteImpulseBuffer;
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
   * Multi-profile pyrotechnic launch engine:
   * - "mortar": deep hollow cardboard tube "THOOMP"
   * - "whistle": pressurized pyrotechnic whistle rocket (breathy air-jet + flutter resonance)
   * - "screamer": high-energy piercing screaming rocket paired with Sharp Crack / Salute
   * - "hissTail": sparkling golden/silver tiger-tail sizzle ascent
   * - "spinnerTail": corkscrew tourbillon whirring spin ascent
   */
  public playLaunch(
    panX = 0,
    intensity = 1,
    profile: LaunchAudioProfile = "mortar",
    flightSeconds = 0.85
  ) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (
      !ctx ||
      ctx.state !== "running" ||
      !this.dryBus ||
      !this.reverbNode ||
      !this.pinkBuffer ||
      !this.whiteBuffer
    ) {
      return;
    }

    const now = ctx.currentTime;
    if (now - this.lastLaunchAt < 0.045) return;
    this.lastLaunchAt = now;

    const panner = this.createPanner(ctx, panX);
    panner.connect(this.dryBus);

    const verbSend = ctx.createGain();
    verbSend.gain.setValueAtTime(
      profile === "screamer" || profile === "whistle" ? 0.32 : 0.22,
      now
    );
    panner.connect(verbSend);
    verbSend.connect(this.reverbNode);

    const size = Math.max(0.75, Math.min(1.3, intensity));
    const ascentDur = Math.max(0.36, Math.min(1.25, flightSeconds - 0.06));

    // Base mortar tube thump (present on mortar/hissTail/spinnerTail, lighter snap on screamer/whistle)
    const thump = ctx.createOscillator();
    thump.type = "sine";
    const startHz =
      profile === "screamer" || profile === "whistle"
        ? 118 + Math.random() * 24
        : 95 + Math.random() * 24;
    thump.frequency.setValueAtTime(startHz, now);
    thump.frequency.exponentialRampToValueAtTime(42 + Math.random() * 8, now + 0.14);

    const thumpGain = ctx.createGain();
    const thumpLevel =
      profile === "screamer" || profile === "whistle" ? 0.095 : 0.145;
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(thumpLevel * size, now + 0.007);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    thump.connect(thumpGain);
    thumpGain.connect(panner);
    thump.start(now);
    thump.stop(now + 0.2);

    // Low-end air puff exiting the tube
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

    // Specialized rocket ascent sound layers
    if (profile === "whistle" || profile === "screamer") {
      // Prevent piling during dense finale barrages
      if (now - this.lastWhistleAt < 0.24) return;
      this.lastWhistleAt = now;
      const isScreamer = profile === "screamer";
      const psstDur = isScreamer
        ? 0.17 + Math.random() * 0.04
        : 0.13 + Math.random() * 0.04;
      // Schedule short "psst!" right before apex so it hits "psst -> BANG/BOOM!"
      const psstStart = now + Math.max(0, flightSeconds - psstDur - 0.025);
      this.playRocketWhistleOrScreamer(
        ctx,
        panner,
        psstStart,
        psstDur,
        size,
        isScreamer
      );
    } else if (profile === "hissTail") {
      this.playTailSizzle(ctx, panner, now, Math.min(0.36, ascentDur), size);
    } else if (profile === "spinnerTail") {
      this.playTourbillonSpin(ctx, panner, now, ascentDur, size);
    }
  }

  /**
   * Short, razor-sharp pressurized "PSST!" timed tightly right before BANG/BOOM:
   * - Crisp "P-" ignition snap (0–18ms)
   * - Tight high-velocity "ssst" air-jet zip (130–210ms)
   * - Instant "-T" cutoff leading straight into the shell crack/boom
   */
  private playRocketWhistleOrScreamer(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    duration: number,
    size: number,
    isScreamer: boolean
  ) {
    if (!this.whiteBuffer || !this.pinkBuffer) return;

    const hissDur = Math.max(0.12, Math.min(0.22, duration));

    // 1. Sharp "P-" nozzle snap (0–18ms)
    const pop = ctx.createBufferSource();
    pop.buffer = this.saluteImpulseBuffer || this.whiteBuffer;

    const popBp = ctx.createBiquadFilter();
    popBp.type = "bandpass";
    popBp.frequency.setValueAtTime(isScreamer ? 2900 : 2300, now);
    popBp.Q.setValueAtTime(1.15, now);

    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.0001, now);
    popGain.gain.linearRampToValueAtTime((isScreamer ? 0.38 : 0.28) * size, now + 0.002);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);

    pop.connect(popBp);
    popBp.connect(popGain);
    popGain.connect(dest);
    pop.start(now, 0, 0.028);

    // 2. Short pressurized "ssst" jet core (white noise + fast upward sibilant zip)
    const jet = ctx.createBufferSource();
    jet.buffer = this.whiteBuffer;

    const jetHp = ctx.createBiquadFilter();
    jetHp.type = "highpass";
    jetHp.frequency.setValueAtTime(isScreamer ? 3400 : 2800, now);
    jetHp.Q.setValueAtTime(0.9, now);

    const sibilancePeak = ctx.createBiquadFilter();
    sibilancePeak.type = "peaking";
    const fStart = isScreamer ? 4600 + Math.random() * 450 : 3600 + Math.random() * 400;
    const fPeak = isScreamer ? 9200 + Math.random() * 800 : 7200 + Math.random() * 700;
    sibilancePeak.frequency.setValueAtTime(fStart, now);
    sibilancePeak.frequency.exponentialRampToValueAtTime(fPeak, now + hissDur * 0.82);
    sibilancePeak.Q.setValueAtTime(isScreamer ? 2.5 : 2.1, now);
    sibilancePeak.gain.setValueAtTime(isScreamer ? 10.0 : 8.0, now);

    const jetGain = ctx.createGain();
    const jetPeak = (isScreamer ? 0.34 : 0.25) * size;
    jetGain.gain.setValueAtTime(0.0001, now);
    jetGain.gain.linearRampToValueAtTime(jetPeak, now + 0.01);
    jetGain.gain.setValueAtTime(jetPeak * 0.9, now + Math.max(0.03, hissDur - 0.028));
    // Razor-sharp "-T" cutoff straight into BANG/BOOM
    jetGain.gain.exponentialRampToValueAtTime(0.0001, now + hissDur);

    jet.connect(jetHp);
    jetHp.connect(sibilancePeak);
    sibilancePeak.connect(jetGain);
    jetGain.connect(dest);

    // 3. Razor-sharp tweeter "sst" air-slice edge (7kHz–13kHz)
    const sizzle = ctx.createBufferSource();
    sizzle.buffer = this.whiteBuffer;

    const sizzleHp = ctx.createBiquadFilter();
    sizzleHp.type = "highpass";
    sizzleHp.frequency.setValueAtTime(isScreamer ? 7400 : 6400, now);

    const sizzleGain = ctx.createGain();
    const sizzlePeak = (isScreamer ? 0.26 : 0.18) * size;
    sizzleGain.gain.setValueAtTime(0.0001, now);
    sizzleGain.gain.linearRampToValueAtTime(sizzlePeak, now + 0.008);
    sizzleGain.gain.exponentialRampToValueAtTime(sizzlePeak * 0.72, now + hissDur * 0.8);
    sizzleGain.gain.exponentialRampToValueAtTime(0.0001, now + hissDur);

    sizzle.connect(sizzleHp);
    sizzleHp.connect(sizzleGain);
    sizzleGain.connect(dest);

    // 4. Physical propellant throat whoosh body ("fshhh" underneath the sharp "psssst")
    const rush = ctx.createBufferSource();
    rush.buffer = this.pinkBuffer;

    const rushBp = ctx.createBiquadFilter();
    rushBp.type = "bandpass";
    rushBp.frequency.setValueAtTime(1350, now);
    rushBp.frequency.exponentialRampToValueAtTime(2600, now + hissDur * 0.8);
    rushBp.Q.setValueAtTime(0.95, now);

    const rushGain = ctx.createGain();
    rushGain.gain.setValueAtTime(0.0001, now);
    rushGain.gain.linearRampToValueAtTime((isScreamer ? 0.16 : 0.12) * size, now + 0.02);
    rushGain.gain.exponentialRampToValueAtTime(0.0001, now + hissDur);

    rush.connect(rushBp);
    rushBp.connect(rushGain);
    rushGain.connect(dest);

    jet.start(now, Math.random() * 1.2, hissDur + 0.03);
    sizzle.start(now, Math.random() * 1.2, hissDur + 0.03);
    rush.start(now, Math.random() * 1.2, hissDur + 0.03);
  }

  /**
   * Sparkling comet/tiger-tail propellant sizzle as the rocket rises.
   */
  private playTailSizzle(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    duration: number,
    size: number
  ) {
    if (!this.whiteBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.whiteBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(3400, now);
    bp.frequency.exponentialRampToValueAtTime(7800, now + duration * 0.85);
    bp.Q.setValueAtTime(1.1, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085 * size, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, Math.random() * 1.2, duration + 0.05);
  }

  /**
   * Spinning tourbillon/corkscrew rocket whirring ascent (AM-modulated spark jet).
   */
  private playTourbillonSpin(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    duration: number,
    size: number
  ) {
    if (!this.whiteBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.whiteBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(4800, now + duration);
    bp.Q.setValueAtTime(2.6, now);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.065 * size, now);

    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(18, now);
    lfo.frequency.linearRampToValueAtTime(29, now + duration);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.042 * size, now);
    lfo.connect(lfoGain);
    lfoGain.connect(amp.gain);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(1.0, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(bp);
    bp.connect(amp);
    amp.connect(env);
    env.connect(dest);

    lfo.start(now);
    src.start(now, Math.random() * 1.2, duration + 0.05);
    lfo.stop(now + duration + 0.05);
  }

  /**
   * Realistic multi-stage aerial firework burst:
   * - Dedicated Titanium Sharp Crack / Salute engine
   * - Distance-scaled acoustic delay and air absorption
   * - Supersonic treble crack + hi-fi tweeter sparkle flash
   * - Dual sub-bass cannon + El Grande rolling thunder tail
   * - Specialty acoustics for Kamuro shimmer, Strobe twinkles, Tourbillon zips, and Dragon-Egg Crackle storms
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
    if (baseNow - this.lastExplosionAt < 0.038) return;
    this.lastExplosionAt = baseNow;

    const dist = Math.max(0.1, Math.min(1, distanceNorm));
    const speedDelay = kind === "salute" ? 0.015 + dist * 0.055 : 0.025 + dist * 0.095;
    const now = baseNow + speedDelay;
    const airCutoffFactor = 1.15 - dist * 0.42;

    const panner = this.createPanner(ctx, panX);
    panner.connect(this.dryBus);

    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(
      kind === "salute" ? 0.62 + dist * 0.25 : 0.48 + dist * 0.34,
      now
    );
    panner.connect(reverbSend);
    reverbSend.connect(this.reverbNode);

    const size = Math.max(0.7, Math.min(1.48, scale));

    // Dedicated Titanium Sharp Crack / Salute acoustics
    if (kind === "salute") {
      this.playSaluteCrack(ctx, panner, panX, now, size, airCutoffFactor);
      return;
    }

    const isHeavy =
      kind === "brocade" ||
      kind === "chrysanthemum" ||
      kind === "doubleRing" ||
      kind === "kamuro";
    const isSoft = kind === "willow" || kind === "palm";

    // Layer 1: Supersonic treble crack transient (sharp physical shell break)
    const crack = ctx.createBufferSource();
    crack.buffer = this.whiteBuffer;

    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = "bandpass";
    crackFilter.frequency.setValueAtTime((2400 + Math.random() * 1400) * airCutoffFactor, now);
    crackFilter.Q.setValueAtTime(0.65, now);

    const crackGain = ctx.createGain();
    const crackPeak = (isSoft ? 0.3 : isHeavy ? 0.54 : 0.44) * size;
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
    const twPeak = (isSoft ? 0.18 : isHeavy ? 0.3 : 0.24) * size;
    tweeterGain.gain.setValueAtTime(0.0001, now);
    tweeterGain.gain.linearRampToValueAtTime(twPeak, now + 0.003);
    tweeterGain.gain.exponentialRampToValueAtTime(twPeak * 0.28, now + 0.14 * size);
    tweeterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.54 * size);

    tweeterBurst.connect(tweeterHp);
    tweeterHp.connect(tweeterGain);
    tweeterGain.connect(panner);
    tweeterBurst.start(now, Math.random() * 1.2, 0.62 * size);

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

    // Layer 5: Shell-specific El Grande & Specialty Effect acoustics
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
      this.playSparkleShimmer(panX, speedDelay + 0.12, 0.85 * size, 1.7);
      this.playCrackleCluster(panX, 26, speedDelay + 0.2, 1.0 * size, 1.45);
    } else if (kind === "kamuro") {
      // Cascading golden rain tweeter shimmer + trailing glitter crackle
      this.playSparkleShimmer(panX, speedDelay + 0.08, 1.15 * size, 2.35);
      this.playGentleFizz(panX, speedDelay + 0.16, 0.95 * size, 2.1);
      this.playCrackleCluster(panX, 22, speedDelay + 0.32, 0.85 * size, 1.85);
    } else if (kind === "strobe") {
      // Shimmering glitter strobe twinkles
      this.playSparkleShimmer(panX, speedDelay + 0.08, 0.95 * size, 1.65);
      this.playStrobeTwinkles(panX, speedDelay + 0.14, 16, 0.78 * size, 1.45);
    } else if (kind === "tourbillon") {
      // Darting whistling bees / swimming fish swarm zips
      this.playSwarmZips(panX, speedDelay + 0.09, 5, 0.85 * size);
      this.playSparkleShimmer(panX, speedDelay + 0.12, 0.7 * size, 1.15);
    } else if (kind === "crackle") {
      // Dramatic dragon-egg popping flower storm after a brief suspension beat
      this.playCrackleCluster(panX, 38, speedDelay + 0.32, 1.15 * size, 1.25);
    } else if (kind === "willow" || kind === "palm") {
      this.playGentleFizz(panX, speedDelay + 0.1, 0.88 * size, 1.55);
      this.playSparkleShimmer(panX, speedDelay + 0.14, 0.65 * size, 1.5);
      this.playCrackleCluster(panX, 10, speedDelay + 0.38, 0.48 * size, 1.3);
    } else if (kind === "peony" || kind === "chrysanthemum") {
      this.playCrackleCluster(panX, 14, speedDelay + 0.22, 0.68 * size, 1.05);
    }
  }

  /**
   * Razor-sharp Titanium Salute / Sharp Crack ("CRAAACK-BOOM!"):
   * - Instantaneous supersonic impulse shockwave
   * - High-energy metallic whip-crack in treble & tweeter bands
   * - Tight chest-thumping pressure punch
   * - Crisp outdoor canyon/harbor slap-back echoes
   */
  private playSaluteCrack(
    ctx: AudioContext,
    panner: AudioNode,
    panX: number,
    now: number,
    size: number,
    airCutoffFactor: number
  ) {
    if (!this.saluteImpulseBuffer || !this.whiteBuffer || !this.brownBuffer) return;

    // 1. Primary supersonic shock impulse (razor-sharp whip crack)
    const shock = ctx.createBufferSource();
    shock.buffer = this.saluteImpulseBuffer;

    const shockHp = ctx.createBiquadFilter();
    shockHp.type = "highpass";
    shockHp.frequency.setValueAtTime(680, now);

    const shockPeak = ctx.createBiquadFilter();
    shockPeak.type = "peaking";
    shockPeak.frequency.setValueAtTime(3400 * airCutoffFactor, now);
    shockPeak.Q.setValueAtTime(0.9, now);
    shockPeak.gain.setValueAtTime(8.5, now);

    const shockGain = ctx.createGain();
    shockGain.gain.setValueAtTime(0.98 * size, now);
    shockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.082);

    shock.connect(shockHp);
    shockHp.connect(shockPeak);
    shockPeak.connect(shockGain);
    shockGain.connect(panner);
    shock.start(now);

    // 2. Blinding metallic tweeter flash crack (5.5kHz–12kHz)
    const flash = ctx.createBufferSource();
    flash.buffer = this.whiteBuffer;
    const flashHp = ctx.createBiquadFilter();
    flashHp.type = "highpass";
    flashHp.frequency.setValueAtTime(5200 * airCutoffFactor, now);

    const flashGain = ctx.createGain();
    flashGain.gain.setValueAtTime(0.0001, now);
    flashGain.gain.linearRampToValueAtTime(0.55 * size, now + 0.0012);
    flashGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    flash.connect(flashHp);
    flashHp.connect(flashGain);
    flashGain.connect(panner);
    flash.start(now, Math.random() * 1.2, 0.18);

    // 3. Tight, violent chest-punch shockwave kick (faster & harder than a floral shell)
    const punch = ctx.createOscillator();
    punch.type = "sine";
    punch.frequency.setValueAtTime(142 + Math.random() * 18, now);
    punch.frequency.exponentialRampToValueAtTime(30, now + 0.19);

    const punchGain = ctx.createGain();
    punchGain.gain.setValueAtTime(0.0001, now);
    punchGain.gain.linearRampToValueAtTime(0.68 * size, now + 0.003);
    punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    punch.connect(punchGain);
    punchGain.connect(panner);
    punch.start(now);
    punch.stop(now + 0.38);

    // 4. Concussive thunder rumble following the crack
    const thunder = ctx.createBufferSource();
    thunder.buffer = this.brownBuffer;
    const thLp = ctx.createBiquadFilter();
    thLp.type = "lowpass";
    thLp.frequency.setValueAtTime(340, now);
    thLp.frequency.exponentialRampToValueAtTime(48, now + 2.1);

    const thGain = ctx.createGain();
    thGain.gain.setValueAtTime(0.0001, now);
    thGain.gain.linearRampToValueAtTime(0.85 * size, now + 0.012);
    thGain.gain.exponentialRampToValueAtTime(0.26 * size, now + 0.38);
    thGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

    thunder.connect(thLp);
    thLp.connect(thGain);
    thGain.connect(panner);
    thunder.start(now, Math.random() * 1.2, 2.3);

    // 5. Crisp outdoor building/harbor slap-back crack echoes (+135ms & +275ms)
    this.playSecondarySnap(panX * -0.55, 0.135 + Math.random() * 0.025, 0.42 * size);
    this.playSecondarySnap(panX * 0.35, 0.275 + Math.random() * 0.035, 0.22 * size);
  }

  /**
   * Airy high-frequency golden sparkle & glitter rain curtain (5.5kHz–11kHz).
   */
  private playSparkleShimmer(
    panX: number,
    delayOffset: number,
    intensity: number,
    duration: number
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.whiteBuffer) return;

    const start = ctx.currentTime + delayOffset;
    const panner = this.createPanner(ctx, panX);
    panner.connect(this.dryBus);

    const src = ctx.createBufferSource();
    src.buffer = this.whiteBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(5600, start);

    const peak = ctx.createBiquadFilter();
    peak.type = "peaking";
    peak.frequency.setValueAtTime(8600, start);
    peak.Q.setValueAtTime(1.2, start);
    peak.gain.setValueAtTime(6.0, start);

    // Gentle shimmering amplitude modulation like falling embers catching air
    const shimmerLfo = ctx.createOscillator();
    shimmerLfo.type = "sine";
    shimmerLfo.frequency.setValueAtTime(11 + Math.random() * 6, start);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.018 * intensity, start);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.055 * intensity, start + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    lfoGain.connect(g.gain);

    src.connect(hp);
    hp.connect(peak);
    peak.connect(g);
    g.connect(panner);

    shimmerLfo.start(start);
    src.start(start, Math.random() * 0.6, duration + 0.06);
    shimmerLfo.stop(start + duration + 0.06);
  }

  /**
   * Rapid glittering strobe twinkle pops for strobe peonies & diamond spark bursts.
   */
  private playStrobeTwinkles(
    panX: number,
    delayOffset: number,
    count: number,
    intensity: number,
    spreadSeconds: number
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.cracklePopBuffer) return;

    const baseTime = ctx.currentTime + delayOffset;
    for (let i = 0; i < count; i++) {
      const u = i / Math.max(1, count) + Math.random() * 0.08;
      const start = baseTime + u * spreadSeconds;
      const panner = this.createPanner(ctx, panX + (Math.random() - 0.5) * 0.5);
      panner.connect(this.dryBus);

      const src = ctx.createBufferSource();
      src.buffer = this.cracklePopBuffer;
      src.playbackRate.setValueAtTime(1.4 + Math.random() * 1.1, start);

      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(4800 + Math.random() * 3400, start);

      const g = ctx.createGain();
      const fade = Math.max(0.25, 1 - u * 0.65);
      g.gain.setValueAtTime((0.12 + Math.random() * 0.14) * intensity * fade, start);

      src.connect(hp);
      hp.connect(g);
      g.connect(panner);
      src.start(start);
    }
  }

  /**
   * Darting mini-whistle zips ("bees / tourbillon fish" specialty swarm effect).
   */
  private playSwarmZips(
    panX: number,
    delayOffset: number,
    count: number,
    intensity: number
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.whiteBuffer) return;

    const baseTime = ctx.currentTime + delayOffset;
    for (let i = 0; i < count; i++) {
      const start = baseTime + i * 0.075 + Math.random() * 0.16;
      const dur = 0.22 + Math.random() * 0.2;
      const panner = this.createPanner(ctx, panX + (Math.random() - 0.5) * 0.65);
      panner.connect(this.dryBus);

      // Crisp pressurized hiss zips (darting pyrotechnic spinners/fish)
      const src = ctx.createBufferSource();
      src.buffer = this.whiteBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      const f0 = 4200 + Math.random() * 2200;
      const f1 = f0 * (0.72 + Math.random() * 0.65);
      bp.frequency.setValueAtTime(f0, start);
      bp.frequency.exponentialRampToValueAtTime(f1, start + dur);
      bp.Q.setValueAtTime(3.2, start);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.14 * intensity, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(panner);
      src.start(start, Math.random() * 1.4, dur + 0.04);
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
    bp.frequency.setValueAtTime(1600 + Math.random() * 700, start);
    bp.Q.setValueAtTime(0.85, start);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, start);
    sg.gain.linearRampToValueAtTime(0.26 * intensity, start + 0.002);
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
    g.gain.linearRampToValueAtTime(0.048 * intensity, start + 0.08);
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
      const u = Math.pow(Math.random(), 0.72);
      const start = baseTime + u * spreadSeconds;
      const localPan = panX + (Math.random() - 0.5) * 0.48;
      const panner = this.createPanner(ctx, localPan);
      panner.connect(this.dryBus);

      const src = ctx.createBufferSource();
      src.buffer = this.cracklePopBuffer;
      src.playbackRate.setValueAtTime(0.85 + Math.random() * 1.35, start);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2400 + Math.random() * 5800, start);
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
    const freqs = [392.0, 493.88, 587.33];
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
