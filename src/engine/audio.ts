import type { WeaponId } from '../../shared/types.ts';

export type FootstepSurface = 'concrete' | 'metal';
export type MoveGait = 'crouch' | 'walk' | 'sprint';

/**
 * 3A 级 Web Audio 电影声学引擎
 * 特性：母带动态压缩限幅、程序化工业大厅立体声卷积混响、空间距离低通滤波与立体声像、
 * 5层合成枪声+弹壳落地声、左右脚交替与金属/混凝土双材质脚步、护甲碎裂与全武器机械音效。
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private shaperCurve: Float32Array | null = null;
  private ambientStarted = false;
  private stepParity = 0;
  private volume = 0.85;

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain) {
      this.masterGain.gain.value = this.volume;
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // 母带动态压缩器：让重型枪声和近距离交火极具震撼力但不削波破音
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 14;
      this.compressor.ratio.value = 5.5;
      this.compressor.attack.value = 0.002;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      // 立体声工业基地混响总线
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(1.35, 2.8);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.34;
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.masterGain);

      this.createNoiseBuffer();
      this.shaperCurve = this.createDriveCurve(18);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  /** 启动极柔和的近未来轨道基地环境底噪（低频反应堆嗡鸣 + 高空微风） */
  public startAmbient(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ambientStarted) return;
    this.ambientStarted = true;

    // 1. 低频反应堆底座嗡鸣
    const drone = this.ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 54;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.022;
    drone.connect(droneGain);
    droneGain.connect(this.masterGain);
    drone.start();

    // 2. 高空工业微风循环噪声
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.4;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.016;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.masterGain);
    wind.start();
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2.0;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private createImpulseResponse(duration: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // 前 40ms 模拟工业墙壁早期反射，之后平滑指数衰减
        const early = i < ctx.sampleRate * 0.04 ? 1.25 : 1.0;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * early;
      }
    }
    return buf;
  }

  private createDriveCurve(amount: number): Float32Array {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  /** 将音源接入空间声像 + 干湿混响路由 */
  private routeSpatial(
    node: AudioNode,
    pan = 0,
    wetAmount = 0.25,
    distance = 0
  ): void {
    if (!this.ctx || !this.masterGain || !this.reverbSend) return;

    let current: AudioNode = node;

    // 远距离空气低通吸收（远处声音更低沉、有空间距离感）
    if (distance > 6) {
      const airLp = this.ctx.createBiquadFilter();
      airLp.type = 'lowpass';
      airLp.frequency.value = Math.max(900, 12000 - distance * 220);
      current.connect(airLp);
      current = airLp;
    }

    if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.92, Math.min(0.92, pan));
      current.connect(panner);
      current = panner;
    }

    current.connect(this.masterGain);

    if (wetAmount > 0.01) {
      const send = this.ctx.createGain();
      // 距离越远，混响尾音占比越高
      send.gain.value = Math.min(1.0, wetAmount + distance * 0.015);
      current.connect(send);
      send.connect(this.reverbSend);
    }
  }

  /**
   * 5 层电影级合成枪声（超低频胸腔冲击 + 瞬态爆裂 + 枪械主体 + 机械枪机 + 延迟弹壳落地叮当声）
   */
  public playShot(weapon: WeaponId, distance = 0, pan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const isLocal = distance < 0.5;
    const att = isLocal ? 1.0 : Math.max(0.06, 1 / (1 + distance * 0.075));
    const jitter = 0.96 + Math.random() * 0.08; // 每发微妙随机音高，避免机关枪“电报机”机械感

    const shotBus = this.ctx.createGain();
    shotBus.gain.value = att;

    // 轻微饱和失真让近距离枪声更有冲击力
    if (isLocal && this.shaperCurve) {
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this.shaperCurve as unknown as Float32Array<ArrayBuffer>;
      shotBus.connect(shaper);
      this.routeSpatial(shaper, pan, weapon === 'awm' ? 0.65 : 0.3, distance);
    } else {
      this.routeSpatial(shotBus, pan, weapon === 'awm' ? 0.72 : 0.42, distance);
    }

    // 狂鼠式榴弹发射器专属“咚噗 (Thump)”气动发射炮声！
    if (weapon === 'launcher') {
      const thump = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(210 * jitter, now);
      thump.frequency.exponentialRampToValueAtTime(42, now + 0.19);
      tg.gain.setValueAtTime(0.95, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      thump.connect(tg);
      tg.connect(shotBus);
      thump.start(now);
      thump.stop(now + 0.24);

      const pop = this.ctx.createBufferSource();
      pop.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.Q.value = 1.4;
      const pg = this.ctx.createGain();
      pg.gain.setValueAtTime(0.65, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      pop.connect(bp);
      bp.connect(pg);
      pg.connect(shotBus);
      pop.start(now, Math.random() * 0.4);
      pop.stop(now + 0.16);
      return;
    }

    // --- 第 1 层：超低频胸腔冲击 (Sub-Bass Kick) ---
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = weapon === 'awm' ? 'sawtooth' : 'triangle';
    const subStart =
      (weapon === 'awm'
        ? 175
        : weapon === 'ak47'
        ? 132
        : weapon === 'an94'
        ? 155
        : weapon === 'm4a1'
        ? 162
        : weapon === 'vx9'
        ? 150
        : 175) * jitter;
    const subEnd = weapon === 'awm' ? 24 : weapon === 'ak47' ? 32 : 38;
    const subDur = weapon === 'awm' ? 0.36 : weapon === 'ak47' ? 0.175 : weapon === 'vx9' ? 0.085 : 0.13;

    sub.frequency.setValueAtTime(subStart, now);
    sub.frequency.exponentialRampToValueAtTime(subEnd, now + subDur);
    subGain.gain.setValueAtTime(weapon === 'awm' ? 0.98 : weapon === 'ak47' ? 0.88 : 0.72, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + subDur);
    sub.connect(subGain);
    subGain.connect(shotBus);
    sub.start(now);
    sub.stop(now + subDur + 0.02);

    // --- 第 2 层：瞬态枪口超音速爆裂 (Transient Crack, 18ms) ---
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackHp = this.ctx.createBiquadFilter();
    crackHp.type = 'highpass';
    crackHp.frequency.value = weapon === 'vx9' ? 2600 : 1800;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(weapon === 'awm' ? 0.95 : 0.62, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    crack.connect(crackHp);
    crackHp.connect(crackGain);
    crackGain.connect(shotBus);
    crack.start(now, Math.random() * 0.5);
    crack.stop(now + 0.032);

    // --- 第 3 层：火药爆燃主体与尾音 (Body + Tail) ---
    const body = this.ctx.createBufferSource();
    body.buffer = this.noiseBuffer;
    const bodyFilter = this.ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    const bodyFreq =
      (weapon === 'awm'
        ? 980
        : weapon === 'ak47'
        ? 1080
        : weapon === 'an94'
        ? 1520
        : weapon === 'm4a1'
        ? 1720
        : weapon === 'vx9'
        ? 2250
        : 1900) * jitter;
    bodyFilter.frequency.setValueAtTime(bodyFreq, now);
    bodyFilter.frequency.exponentialRampToValueAtTime(bodyFreq * 0.38, now + (weapon === 'awm' ? 0.48 : 0.18));
    bodyFilter.Q.value = weapon === 'awm' ? 0.5 : weapon === 'ak47' ? 0.72 : 0.88;

    const bodyGain = this.ctx.createGain();
    const tailDur = weapon === 'awm' ? 0.56 : weapon === 'ak47' ? 0.25 : weapon === 'vx9' ? 0.11 : weapon === 'p22' ? 0.15 : 0.19;
    bodyGain.gain.setValueAtTime(weapon === 'awm' ? 0.95 : weapon === 'ak47' ? 0.8 : 0.65, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + tailDur);
    body.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(shotBus);
    body.start(now, Math.random() * 0.8);
    body.stop(now + tailDur + 0.03);

    // --- 第 4 层：机械枪机撞击 / AWM 延迟拉栓上膛音 ---
    if (isLocal) {
      const mech = this.ctx.createOscillator();
      const mechGain = this.ctx.createGain();
      mech.type = 'square';
      const mechStart = (weapon === 'awm' ? 680 : weapon === 'ak47' ? 760 : weapon === 'an94' ? 1480 : weapon === 'm4a1' ? 1240 : 880) * jitter;
      mech.frequency.setValueAtTime(mechStart, now + 0.012);
      mech.frequency.exponentialRampToValueAtTime(210, now + 0.07);
      mechGain.gain.setValueAtTime(0.11, now + 0.012);
      mechGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      mech.connect(mechGain);
      mechGain.connect(shotBus);
      mech.start(now + 0.012);
      mech.stop(now + 0.09);

      if (weapon === 'awm') {
        // AWM 开火 0.45s 后经典清脆拉栓退壳再推栓上膛机械音！
        [0.45, 0.68].forEach((offset, i) => {
          if (!this.ctx) return;
          const t = now + offset;
          const b = this.ctx.createOscillator();
          const bg = this.ctx.createGain();
          b.type = 'triangle';
          b.frequency.setValueAtTime(i === 0 ? 920 : 1180, t);
          b.frequency.exponentialRampToValueAtTime(340, t + 0.07);
          bg.gain.setValueAtTime(0.16, t);
          bg.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
          b.connect(bg);
          this.routeSpatial(bg, 0.2, 0.18, 0);
          b.start(t);
          b.stop(t + 0.095);
        });
      } else {
        this.scheduleShellCasing(now + 0.32 + Math.random() * 0.16);
      }
    }
  }

  private scheduleShellCasing(startTime: number): void {
    if (!this.ctx || !this.masterGain) return;
    const bounces = [0, 0.085 + Math.random() * 0.03];
    const baseFreq = 4400 + Math.random() * 1400;
    const shellPan = 0.28 + Math.random() * 0.35; // 弹壳向右侧抛出

    bounces.forEach((offset, i) => {
      if (!this.ctx) return;
      const t = startTime + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * (i === 0 ? 1 : 1.07), t);
      g.gain.setValueAtTime(i === 0 ? 0.042 : 0.022, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
      osc.connect(g);
      this.routeSpatial(g, shellPan, 0.12, 0);
      osc.start(t);
      osc.stop(t + 0.055);
    });
  }

  /** 3A 命中确认音（区分普通命中 / 护甲破碎 / 爆头脆响 / 击杀确认双音） */
  public playHitmarker(headshot: boolean, killed: boolean, armorBroken = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // 基础扎实命中声（短促点击 + 高频确认）
    const tick = this.ctx.createOscillator();
    const tickG = this.ctx.createGain();
    tick.type = headshot ? 'sine' : 'triangle';
    tick.frequency.setValueAtTime(headshot ? 2350 : 1280, now);
    tick.frequency.exponentialRampToValueAtTime(headshot ? 3450 : 680, now + 0.055);
    tickG.gain.setValueAtTime(headshot ? 0.36 : 0.24, now);
    tickG.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    tick.connect(tickG);
    tickG.connect(this.masterGain);
    tick.start(now);
    tick.stop(now + 0.085);

    // 爆头额外金属穿透“叮”声
    if (headshot) {
      const ding = this.ctx.createOscillator();
      const dingG = this.ctx.createGain();
      ding.type = 'sine';
      ding.frequency.setValueAtTime(4200, now + 0.01);
      ding.frequency.exponentialRampToValueAtTime(3600, now + 0.16);
      dingG.gain.setValueAtTime(0.22, now + 0.01);
      dingG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      ding.connect(dingG);
      dingG.connect(this.masterGain);
      ding.start(now + 0.01);
      ding.stop(now + 0.2);
    }

    // 护甲碎裂：极具爽感的玻璃/能量护甲爆裂噪声
    if (armorBroken) {
      const shat = this.ctx.createBufferSource();
      shat.buffer = this.noiseBuffer;
      const shatBp = this.ctx.createBiquadFilter();
      shatBp.type = 'bandpass';
      shatBp.frequency.setValueAtTime(3800, now);
      shatBp.frequency.exponentialRampToValueAtTime(1600, now + 0.22);
      shatBp.Q.value = 1.8;
      const shatG = this.ctx.createGain();
      shatG.gain.setValueAtTime(0.32, now);
      shatG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      shat.connect(shatBp);
      shatBp.connect(shatG);
      shatG.connect(this.masterGain);
      shat.start(now);
      shat.stop(now + 0.26);
    }

    // 击杀确认：干脆的双音上扬和弦
    if (killed) {
      [540, 810].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const t = now + 0.03 + idx * 0.045;
        const k = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(freq, t);
        k.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.14);
        kg.gain.setValueAtTime(0.22, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
        k.connect(kg);
        kg.connect(this.masterGain);
        k.start(t);
        k.stop(t + 0.21);
      });
    }
  }

  /** 4 段式精密机械换弹音（随每把枪的 reloadTime 动态编排） */
  public playReload(durationSec = 1.6): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const stages = [
      { t: 0.04, freq: 520, end: 260, vol: 0.14 }, // 弹匣卡榫解锁
      { t: durationSec * 0.24, freq: 340, end: 180, vol: 0.12 }, // 拔出空弹匣
      { t: durationSec * 0.62, freq: 680, end: 320, vol: 0.18 }, // 推入新弹匣咔哒
      { t: durationSec * 0.84, freq: 980, end: 420, vol: 0.2 }, // 拉动拉机柄上膛
    ];

    stages.forEach((st) => {
      if (!this.ctx) return;
      const t = now + st.t;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(st.freq, t);
      osc.frequency.exponentialRampToValueAtTime(st.end, t + 0.045);
      g.gain.setValueAtTime(st.vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(g);
      this.routeSpatial(g, 0.12, 0.12, 0);
      osc.start(t);
      osc.stop(t + 0.07);

      // 叠加微弱金属摩擦噪声
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = st.freq * 2.4;
      f.Q.value = 2.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(st.vol * 0.55, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      n.connect(f);
      f.connect(ng);
      this.routeSpatial(ng, 0.12, 0.08, 0);
      n.start(t, Math.random() * 0.4);
      n.stop(t + 0.06);
    });
  }

  /** 切枪机械拉栓 + 战术背带摩擦声 */
  public playWeaponSwitch(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const rustle = this.ctx.createBufferSource();
    rustle.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(1600, now + 0.11);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.11, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    rustle.connect(f);
    f.connect(rg);
    rg.connect(this.masterGain);
    rustle.start(now, Math.random() * 0.5);
    rustle.stop(now + 0.14);

    const clack = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    clack.type = 'square';
    clack.frequency.setValueAtTime(840, now + 0.07);
    clack.frequency.exponentialRampToValueAtTime(310, now + 0.12);
    cg.gain.setValueAtTime(0.1, now + 0.07);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    clack.connect(cg);
    cg.connect(this.masterGain);
    clack.start(now + 0.07);
    clack.stop(now + 0.14);
  }

  /** 开镜 / 收镜微弱光学瞄具与握把摩擦声 */
  public playAds(entering: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(entering ? 620 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 960 : 520, now + 0.05);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /**
   * 3A 级移动脚步声：左/右脚微弱声像与音高交替 + 混凝土/金属甲板双材质 + 战术装备轻微晃动声
   */
  public playFootstep(gait: MoveGait, surface: FootstepSurface = 'concrete'): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.stepParity = 1 - this.stepParity;
    const pan = this.stepParity === 0 ? -0.14 : 0.14;
    const pitchVar = (this.stepParity === 0 ? 0.96 : 1.05) * (0.95 + Math.random() * 0.1);
    const volScale = gait === 'sprint' ? 1.0 : gait === 'crouch' ? 0.36 : 0.65;

    // 1. 靴底踏地低频闷响 (Heel Thud)
    const thud = this.ctx.createOscillator();
    const thudG = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime((surface === 'metal' ? 145 : 108) * pitchVar, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.065);
    thudG.gain.setValueAtTime(0.18 * volScale, now);
    thudG.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    thud.connect(thudG);
    this.routeSpatial(thudG, pan, surface === 'metal' ? 0.24 : 0.12, 0);
    thud.start(now);
    thud.stop(now + 0.085);

    // 2. 地面材质质感（混凝土砂砾摩擦 vs 金属高架空腔共振）
    const grit = this.ctx.createBufferSource();
    grit.buffer = this.noiseBuffer;
    const gritF = this.ctx.createBiquadFilter();
    gritF.type = 'bandpass';
    gritF.frequency.value = (surface === 'metal' ? 1650 : 620) * pitchVar;
    gritF.Q.value = surface === 'metal' ? 3.5 : 0.9;
    const gritG = this.ctx.createGain();
    gritG.gain.setValueAtTime((surface === 'metal' ? 0.14 : 0.11) * volScale, now);
    gritG.gain.exponentialRampToValueAtTime(0.001, now + (surface === 'metal' ? 0.095 : 0.065));
    grit.connect(gritF);
    gritF.connect(gritG);
    this.routeSpatial(gritG, pan, surface === 'metal' ? 0.28 : 0.1, 0);
    grit.start(now, Math.random() * 0.6);
    grit.stop(now + 0.11);

    // 3. 冲刺时叠加战术背心与装备晃动声 (Gear Rustle)
    if (gait === 'sprint') {
      const gear = this.ctx.createBufferSource();
      gear.buffer = this.noiseBuffer;
      const gearF = this.ctx.createBiquadFilter();
      gearF.type = 'highpass';
      gearF.frequency.value = 2400;
      const gearG = this.ctx.createGain();
      gearG.gain.setValueAtTime(0.045, now + 0.015);
      gearG.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      gear.connect(gearF);
      gearF.connect(gearG);
      this.routeSpatial(gearG, pan * 0.5, 0.05, 0);
      gear.start(now + 0.015, Math.random() * 0.7);
      gear.stop(now + 0.1);
    }
  }

  /** 起跳：靴底蹬地 + 战术外骨骼轻微气动助力 + 装备晃动 */
  public playJump(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const push = this.ctx.createOscillator();
    const pushG = this.ctx.createGain();
    push.type = 'triangle';
    push.frequency.setValueAtTime(95, now);
    push.frequency.exponentialRampToValueAtTime(220, now + 0.09);
    pushG.gain.setValueAtTime(0.2, now);
    pushG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    push.connect(pushG);
    this.routeSpatial(pushG, 0, 0.15, 0);
    push.start(now);
    push.stop(now + 0.12);

    const air = this.ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const airF = this.ctx.createBiquadFilter();
    airF.type = 'bandpass';
    airF.frequency.setValueAtTime(1100, now);
    airF.frequency.exponentialRampToValueAtTime(2600, now + 0.12);
    const airG = this.ctx.createGain();
    airG.gain.setValueAtTime(0.11, now);
    airG.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    air.connect(airF);
    airF.connect(airG);
    airG.connect(this.masterGain);
    air.start(now, Math.random() * 0.5);
    air.stop(now + 0.15);
  }

  /** 落地：按跌落冲击速度动态触发沉重踏地 + 材质共鸣 + 装备顿挫 */
  public playLand(impactSpeed: number, surface: FootstepSurface = 'concrete'): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const strength = Math.min(1.0, Math.max(0.32, impactSpeed / 11));

    const thud = this.ctx.createOscillator();
    const thudG = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(surface === 'metal' ? 140 : 105, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.13);
    thudG.gain.setValueAtTime(0.36 * strength, now);
    thudG.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    thud.connect(thudG);
    this.routeSpatial(thudG, 0, 0.25, 0);
    thud.start(now);
    thud.stop(now + 0.16);

    const crunch = this.ctx.createBufferSource();
    crunch.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = surface === 'metal' ? 1400 : 480;
    f.Q.value = surface === 'metal' ? 2.4 : 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24 * strength, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    crunch.connect(f);
    f.connect(g);
    this.routeSpatial(g, 0, 0.22, 0);
    crunch.start(now, Math.random() * 0.6);
    crunch.stop(now + 0.18);
  }

  /** 战术滑铲：护膝高速刮地摩擦 + 减速滤波下滑 */
  public playSlide(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const scrape = this.ctx.createBufferSource();
    scrape.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1650, now);
    f.frequency.exponentialRampToValueAtTime(340, now + 0.52);
    f.Q.value = 1.1;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    scrape.connect(f);
    f.connect(g);
    this.routeSpatial(g, 0, 0.2, 0);
    scrape.start(now, Math.random() * 0.4);
    scrape.stop(now + 0.58);
  }

  /** 脉冲侦察扫描：科幻声呐低频波 + 雷达回波 */
  public playScanPulse(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const wave = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    wave.type = 'sine';
    wave.frequency.setValueAtTime(120, now);
    wave.frequency.exponentialRampToValueAtTime(920, now + 0.42);
    wave.frequency.exponentialRampToValueAtTime(240, now + 0.92);
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
    wave.connect(g);
    this.routeSpatial(g, 0, 0.5, 0);
    wave.start(now);
    wave.stop(now + 1.02);

    // 雷达回波确认滴声
    const ping = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(2200, now + 0.35);
    pg.gain.setValueAtTime(0.12, now + 0.35);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    ping.connect(pg);
    this.routeSpatial(pg, 0, 0.45, 0);
    ping.start(now + 0.35);
    ping.stop(now + 0.58);
  }

  /** 受击反馈：沉重护甲受击闷响 + 子弹擦过撕裂感 */
  public playDamaged(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const hit = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    hit.type = 'sawtooth';
    hit.frequency.setValueAtTime(140, now);
    hit.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    hit.connect(g);
    g.connect(this.masterGain);
    hit.start(now);
    hit.stop(now + 0.18);

    const rip = this.ctx.createBufferSource();
    rip.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 950;
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.22, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    rip.connect(f);
    f.connect(rg);
    rg.connect(this.masterGain);
    rip.start(now, Math.random() * 0.5);
    rip.stop(now + 0.12);
  }

  /** 手雷投掷拉开插销与破风声 */
  public playGrenadeThrow(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const pin = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pin.type = 'sine';
    pin.frequency.setValueAtTime(2600, now);
    pin.frequency.exponentialRampToValueAtTime(1400, now + 0.05);
    pg.gain.setValueAtTime(0.14, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    pin.connect(pg);
    pg.connect(this.masterGain);
    pin.start(now);
    pin.stop(now + 0.07);

    const whoosh = this.ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(550, now + 0.04);
    f.frequency.exponentialRampToValueAtTime(1400, now + 0.18);
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.18, now + 0.04);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    whoosh.connect(f);
    f.connect(wg);
    wg.connect(this.masterGain);
    whoosh.start(now + 0.04, Math.random() * 0.4);
    whoosh.stop(now + 0.24);
  }

  /** 3A 震撼多频爆炸轰鸣（超低频冲击波 + 火焰碎裂轰鸣 + 长混响回荡） */
  public playExplosion(distance = 0, pan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const att = Math.max(0.12, 1 / (1 + distance * 0.045));
    const bus = this.ctx.createGain();
    bus.gain.value = att;
    this.routeSpatial(bus, pan, 0.78, distance);

    // 1. 巨型低频冲击波
    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'triangle';
    boom.frequency.setValueAtTime(125, now);
    boom.frequency.exponentialRampToValueAtTime(22, now + 0.65);
    bg.gain.setValueAtTime(1.0, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    boom.connect(bg);
    bg.connect(bus);
    boom.start(now);
    boom.stop(now + 0.75);

    // 2. 爆炸火焰与破片宽频轰鸣
    const blast = this.ctx.createBufferSource();
    blast.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, now);
    lp.frequency.exponentialRampToValueAtTime(260, now + 0.85);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.95, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    blast.connect(lp);
    lp.connect(ng);
    ng.connect(bus);
    blast.start(now);
    blast.stop(now + 1.0);
  }

  /** 全息能量护盾展开科幻充能音 */
  public playShieldDeploy(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.28);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(lp);
    lp.connect(g);
    this.routeSpatial(g, 0, 0.35, 0);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  /** 子弹击中能量护盾的电磁弹反音 */
  public playShieldHit(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** 闪光弹爆响 + 电影级高频耳鸣啸叫 */
  public playFlashbang(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const strength = Math.max(0.15, Math.min(1, intensity));

    // 1. 瞬态爆裂音
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.85 * strength, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(this.masterGain);
    crack.start(now);
    crack.stop(now + 0.28);

    // 2. 高频耳鸣啸叫（仅正面被致盲时强烈触发）
    if (strength > 0.35) {
      const ring = this.ctx.createOscillator();
      const rg = this.ctx.createGain();
      ring.type = 'sine';
      ring.frequency.value = 3450;
      rg.gain.setValueAtTime(0.18 * strength, now + 0.04);
      rg.gain.exponentialRampToValueAtTime(0.0008, now + 1.8 + strength * 1.4);
      ring.connect(rg);
      rg.connect(this.masterGain);
      ring.start(now + 0.04);
      ring.stop(now + 3.4);
    }
  }

  /** 烟雾弹喷气嘶嘶释放音 */
  public playSmokePop(distance = 0, pan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const att = Math.max(0.08, 1 / (1 + distance * 0.06));
    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(900, now + 1.4);
    bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.42 * att, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    hiss.connect(bp);
    bp.connect(g);
    this.routeSpatial(g, pan, 0.35, distance);
    hiss.start(now);
    hiss.stop(now + 1.7);
  }

  /** 半藏拉弓绷紧弦音 */
  public playBowDraw(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.55);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  /** 半藏拉满 100% 弓弦的清脆充能确认提示音 */
  public playBowFullCharge(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.exponentialRampToValueAtTime(1980, now + 0.09);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** 半藏松弦破风射箭音（随蓄力程度增强穿透力） */
  public playBowRelease(charge: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const c = Math.max(0.2, Math.min(1, charge));

    // 1. 弓弦震颤回弹（Twang）
    const twang = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(280 + c * 220, now);
    twang.frequency.exponentialRampToValueAtTime(75, now + 0.14);
    tg.gain.setValueAtTime(0.45 * c, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    twang.connect(tg);
    this.routeSpatial(tg, 0, 0.25, 0);
    twang.start(now);
    twang.stop(now + 0.18);

    // 2. 箭矢高速破风呼啸（Whoosh）
    const whoosh = this.ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 + c * 1800, now);
    bp.frequency.exponentialRampToValueAtTime(480, now + 0.22);
    bp.Q.value = 1.8;
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.55 * c, now);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    whoosh.connect(bp);
    bp.connect(wg);
    this.routeSpatial(wg, 0, 0.22, 0);
    whoosh.start(now, Math.random() * 0.4);
    whoosh.stop(now + 0.26);
  }

  /** 狙击屏息吸气音 */
  public playHoldBreath(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(650, now);
    f.frequency.exponentialRampToValueAtTime(1100, now + 0.25);
    f.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    n.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    n.start(now, Math.random() * 0.4);
    n.stop(now + 0.36);
  }

  /** 连杀热血升调和弦 */
  public playMultiKill(streak: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const base = 440 + Math.min(4, streak) * 80;
    [1, 1.25, 1.5].forEach((mult, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.065;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(base * mult, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g);
      this.routeSpatial(g, 0, 0.4, 0);
      o.start(t);
      o.stop(t + 0.26);
    });
  }
}
