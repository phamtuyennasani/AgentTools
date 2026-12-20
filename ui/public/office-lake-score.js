// Tây Hồ · ngũ cung Rê, 16 ô nhịp 4/4. Thời điểm tính bằng phách, cao độ theo MIDI.
const BEAT = 60 / 80;
const LOOP = BEAT * 64;
const hz = note => 440 * 2 ** ((note - 69) / 12);
const phase = t => (t % LOOP + LOOP) % LOOP;

// Đàn tranh. Mỗi dây có lực gảy riêng, tham số cuối là số bán âm nhấn lên sau khi gảy.
const STRINGS = [
  [0, 50, .80], [.14, 57, .57], [.29, 62, .64], [.46, 66, .90], [1.48, 69, .76],
  [2.23, 71, .84, .34], [2.97, 69, .63], [3.51, 66, .58],
  [4, 45, .72], [4.09, 64, .88, 2], [5.55, 62, .67], [6.06, 59, .55],
  [7.18, 62, .33], [7.32, 64, .41], [7.46, 66, .51], [7.60, 69, .62],

  [8, 47, .74], [8.52, 54, .42], [9.49, 62, .41], [10.75, 59, .58], [11.52, 54, .41],
  [12, 50, .75], [12.14, 57, .57], [13.52, 62, .49], [14.48, 66, .71], [15.03, 64, .46],
  [16, 45, .69], [16.52, 52, .44], [17.49, 57, .50], [18.98, 64, .56, .29],
  [20, 52, .63], [20.16, 59, .49], [21.49, 64, .37], [22, 50, .70], [22.51, 57, .42],

  [24, 47, .69], [24.11, 59, .45], [24.23, 66, .71], [24.51, 71, .82, 3],
  [25.53, 69, .58], [26.01, 66, .66], [26.78, 64, .58], [27.29, 62, .56],
  [28, 45, .67], [28.16, 57, .48], [28.31, 64, .64], [28.48, 69, .78],
  [29.51, 71, .60], [29.76, 74, .69], [30, 76, .75, .25], [31.01, 74, .53],
  [32, 50, .80], [32.54, 57, .51], [33.52, 66, .40], [34.76, 62, .51], [35.48, 57, .41],
  [36, 47, .65], [36.18, 54, .48], [36.35, 59, .51], [37.51, 66, .55],
  [38.47, 69, .62], [39.02, 66, .59], [39.5, 64, .44],

  [40, 52, .72], [40.54, 59, .43], [41.53, 64, .42], [42.74, 59, .46], [43.5, 54, .35],
  [44, 45, .68], [44.19, 52, .43], [45.49, 57, .48], [46.51, 64, .74, 2],
  [47.25, 69, .51], [47.53, 71, .58],
  [48, 47, .72], [48.51, 54, .49], [49.52, 62, .54], [51, 59, .45],
  [52, 50, .75], [52.17, 57, .42], [52.38, 62, .51], [53.48, 66, .49], [54.76, 64, .48],
  [56, 45, .66], [56.54, 52, .49], [57.47, 57, .52], [58.53, 64, .69, .32],
  [59.22, 66, .53], [59.52, 64, .48], [60, 50, .80], [60.19, 57, .58],
  [60.41, 62, .67], [61.54, 69, .52], [62.07, 74, .44],
];

// Mỗi câu sáo đi liền một hơi. Số đầu là phách buông hơi, tiếp theo là từng lần đổi ngón.
const FLUTE = [
  [14.37, [7.84, 69], [8, 71], [9.36, 74], [10, 76], [10.49, 74], [12, 71], [12.79, 69]],
  [23.16, [15.54, 66], [16, 69], [17.42, 71], [18, 74], [18.52, 71], [19, 69],
    [20, 64], [21.03, 66], [21.61, 64], [22, 62]],
  [38.34, [31.78, 71], [32, 74], [33.42, 76], [34, 78], [34.78, 76],
    [34.93, 78], [35.45, 76], [36, 74], [37.44, 71]],
  [46.17, [39.84, 69], [40, 71], [41.5, 74], [42, 76], [43.47, 74],
    [44, 71], [44.55, 69]],
  [54.33, [47.86, 71], [48, 74], [49.52, 71], [50, 69], [50.49, 66],
    [51.76, 64], [52, 66], [53.5, 69]],
  [60.78, [55.5, 66], [56, 64], [57.47, 66], [58, 64], [59.82, 62]],
];

// Độ mở miệng và ba tần số cộng hưởng của từng nguyên âm. Ca nương ngân lúc sáo nghỉ.
const VOWELS = {
  'ư': [.60, 365, 1530, 2780],
  'ô': [.77, 485, 925, 2650],
  'a': [1, 805, 1310, 2920],
};
const VOICE = [
  [7.42, [.84, 62, 'ư'], [2.08, 66, 'a'], [3.48, 64, 'ô'], [5.36, 59, 'ô'], [6.03, 57, 'ư']],
  [31.35, [23.62, 59, 'ô'], [24.83, 62, 'ô'], [25.39, 66, 'a'], [26.83, 64, 'a'],
    [27.45, 62, 'ô'], [28.18, 59, 'ư'], [29, 57, 'ô'], [30.19, 59, 'ư']],
  [63.55, [61.23, 66, 'ô'], [61.92, 64, 'ô'], [62.39, 62, 'ư']],
];

function ease(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}

// Dùng chung đường bao cho âm lượng giọng và miệng ca nương trên sân khấu.
export function vocalLevel(t = 0) {
  const beat = phase(t) / BEAT;
  for (const line of VOICE) {
    const end = line[0], start = line[1][0];
    if (beat < start || beat >= end) continue;
    let open = VOWELS[line[1][2]][0];
    for (let i = 2; i < line.length; i++) {
      const [at, , vowel] = line[i];
      if (at > beat) break;
      open += (VOWELS[vowel][0] - open) * ease((beat - at) / .29);
    }
    const breath = .94 + .04 * Math.sin(beat * 5.3) + .02 * Math.sin(beat * 11.2);
    return open * breath * ease((beat - start) / .31) * ease((end - beat) / .46);
  }
  return 0;
}

function noise(ctx, seconds, channels = 1) {
  const buffer = ctx.createBuffer(channels, seconds * ctx.sampleRate, ctx.sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

// Mỗi dây chỉ tạo mẫu một lần. Dùng truy hồi của sóng sin tắt dần để không phải
// khởi tạo hàng nghìn oscillator khi người dùng bấm nghe lần đầu.
function stringSample(ctx, note) {
  const f = hz(note), rate = ctx.sampleRate;
  const duration = 3.1 * (220 / f) ** .32;
  const sample = ctx.createBuffer(1, duration * rate, rate);
  const data = sample.getChannelData(0);
  for (let k = 1; k <= 12; k++) {
    // Hoạ âm cao tắt nhanh hơn, hơi chênh do độ cứng của dây.
    const partial = f * k * Math.sqrt(1 + .000075 * k * k);
    const angle = 2 * Math.PI * partial / rate;
    const end = Math.floor(data.length / (1 + .115 * (k - 1)));
    const level = Math.abs(Math.sin(k * .57)) / k ** 1.18;
    const decay = (.00005 / level) ** (1 / end);
    const a = 2 * decay * Math.cos(angle), b = decay * decay;
    let prev = 0, value = level * Math.sin(angle);
    for (let i = 1; i < end; i++) {
      data[i] += value;
      const next = a * value - b * prev;
      prev = value;
      value = next;
    }
  }
  for (let i = 0; i < .06 * rate; i++) {
    const attack = Math.min(1, i / (.0035 * rate));
    const pick = .07 * (Math.random() * 2 - 1) * Math.exp(-i / (.009 * rate));
    data[i] = (data[i] + pick) * attack;
  }
  return sample;
}

function playStrings(ctx, output) {
  const samples = {};
  const track = ctx.createBuffer(1, ctx.length, ctx.sampleRate);
  const mix = track.getChannelData(0);
  for (const [beat, note, strength, bend] of STRINGS) {
    const t = beat * BEAT;
    const buffer = samples[note] ??= stringSample(ctx, note);
    // Trộn thẳng những nốt gảy thường. Chỉ cần điều khiển cao độ riêng cho dây được nhấn.
    if (!bend) {
      const data = buffer.getChannelData(0);
      const offset = Math.round(t * ctx.sampleRate);
      for (let i = 0; i < data.length; i++) mix[offset + i] += strength * data[i];
      continue;
    }
    const source = new AudioBufferSourceNode(ctx, { buffer });
    source.detune.setTargetAtTime(bend * 100, t + .12, .082);
    source.detune.setTargetAtTime(bend * 94, t + .54, .15);
    source.connect(new GainNode(ctx, { gain: strength })).connect(output);
    source.start(t);
  }
  const source = new AudioBufferSourceNode(ctx, { buffer: track });
  source.connect(output);
  source.start();
}

function phrase(ctx, output, breath, wave, [release, ...notes]) {
  const start = notes[0][0] * BEAT, end = release * BEAT + .24;
  const pipe = new OscillatorNode(ctx, { periodicWave: wave, frequency: hz(notes[0][1] - .56) });
  const air = new AudioBufferSourceNode(ctx, { buffer: breath, loop: true });
  const hiss = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2450, Q: .85 });
  const pressure = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 7 });
  const tone = new GainNode(ctx, { gain: 0 });
  const tremolo = new OscillatorNode(ctx, { frequency: 4.6 });
  const depth = new GainNode(ctx, { gain: 0 });
  tremolo.frequency.setValueAtTime(4.6, start);
  tremolo.frequency.linearRampToValueAtTime(5.45, end);
  tremolo.connect(depth).connect(pipe.detune);
  // Hơi thổi và tiếng sáo cùng đi qua một đường bao. Luyến nhanh, rồi mới rung ở đuôi nốt.
  air.connect(pressure).connect(new GainNode(ctx, { gain: 120 })).connect(pipe.detune);
  air.connect(hiss).connect(new GainNode(ctx, { gain: .15 })).connect(tone);
  pipe.connect(tone).connect(output);
  for (const [beat, note] of notes) {
    const t = beat * BEAT;
    const level = .38 * (440 / hz(note)) ** .25;
    pipe.frequency.setTargetAtTime(hz(note), t, .026);
    tone.gain.setTargetAtTime(level * .73, t, .031);
    tone.gain.setTargetAtTime(level, t + .063, .082);
    depth.gain.setTargetAtTime(1, t, .025);
    depth.gain.setTargetAtTime(14, t + .1, .27);
  }
  tone.gain.setTargetAtTime(.22, release * BEAT - .2, .11);
  tone.gain.setTargetAtTime(0, release * BEAT, .046);
  for (const source of [pipe, air, tremolo]) {
    source.start(start);
    source.stop(end);
  }
}

function sing(ctx, output, breath, wave, [release, ...notes]) {
  const start = notes[0][0] * BEAT, end = release * BEAT;
  const voice = new OscillatorNode(ctx, { periodicWave: wave, frequency: hz(notes[0][1] - .9) });
  const air = new AudioBufferSourceNode(ctx, { buffer: breath, loop: true });
  const vibrato = new OscillatorNode(ctx, { frequency: 4.75 });
  const depth = new GainNode(ctx, { gain: 0 });
  vibrato.frequency.setValueAtTime(4.75, start);
  vibrato.frequency.linearRampToValueAtTime(5.52, end);
  vibrato.connect(depth).connect(voice.detune);
  air.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 6 }))
    .connect(new GainNode(ctx, { gain: 170 })).connect(voice.detune);

  const throat = new GainNode(ctx), level = new GainNode(ctx);
  voice.connect(throat);
  air.connect(new GainNode(ctx, { gain: .095 })).connect(throat);
  // Chuyển khẩu hình liền hơi. Cộng hưởng đầu giữ thân giọng, hai dải sau tạo màu nguyên âm.
  const formants = [3.2, 4.7, 6].map((Q, i) => {
    const filter = new BiquadFilterNode(ctx, {
      type: 'bandpass', Q, frequency: VOWELS[notes[0][2]][i + 1],
    });
    throat.connect(filter).connect(new GainNode(ctx, { gain: [1, .87, .55][i] })).connect(level);
    return filter;
  });
  for (const [beat, note, vowel] of notes) {
    const t = beat * BEAT;
    voice.frequency.setTargetAtTime(hz(note), t, .058);
    depth.gain.setTargetAtTime(3, t, .037);
    depth.gain.setTargetAtTime(22, t + .13, .28);
    formants.forEach((filter, i) => filter.frequency.setTargetAtTime(VOWELS[vowel][i + 1], t, .094));
  }
  const curve = new Float32Array(Math.ceil((end - start) * 60) + 1);
  for (let i = 0; i < curve.length; i++) {
    curve[i] = .42 * vocalLevel(start + i * (end - start) / (curve.length - 1));
  }
  level.gain.setValueCurveAtTime(curve, start, end - start);
  level.connect(output);
  for (const source of [voice, air, vibrato]) {
    source.start(start);
    source.stop(end);
  }
}

// Kết xuất một lần, không cần hẹn giờ theo từng nốt khi văn phòng 3D đang chạy.
async function renderScore() {
  const rate = 24000, frames = LOOP * rate;
  const ctx = new OfflineAudioContext(2, frames + 4 * rate, rate);
  const mix = new GainNode(ctx, { gain: .26 });
  const strings = new StereoPannerNode(ctx, { pan: -.24 });
  const flute = new StereoPannerNode(ctx, { pan: .19 });
  strings.connect(mix);
  flute.connect(mix);
  mix.connect(ctx.destination);

  const room = noise(ctx, 1.2, 2);
  for (let ch = 0; ch < 2; ch++) {
    const ir = room.getChannelData(ch);
    for (let i = 0; i < ir.length; i++) ir[i] *= i < .03 * rate ? 0 : Math.exp(-4 * i / rate);
  }
  const reverb = new ConvolverNode(ctx, { buffer: room });
  mix.connect(reverb).connect(new GainNode(ctx, { gain: .49 })).connect(ctx.destination);

  const breath = noise(ctx, 2);
  const wave = ctx.createPeriodicWave(new Float32Array(11),
    new Float32Array([0, 1, .31, .18, .12, .073, .058, .034, .027, .017, .011]));
  playStrings(ctx, strings);
  for (const line of FLUTE) phrase(ctx, flute, breath, wave, line);
  const singer = new StereoPannerNode(ctx, { pan: .04 });
  singer.connect(mix);
  const glottis = ctx.createPeriodicWave(new Float32Array(19),
    Float32Array.from({ length: 19 }, (_, i) => i ? 1 / i ** 1.18 : 0));
  for (const line of VOICE) sing(ctx, singer, breath, glottis, line);

  const score = await ctx.startRendering();
  // Nối đuôi âm vang vào đầu vòng, kể cả khi bắt đầu nghe từ giữa bản nhạc.
  for (let ch = 0; ch < 2; ch++) {
    const data = score.getChannelData(ch);
    for (let i = frames; i < data.length; i++) data[i - frames] += data[i];
  }
  return score;
}

export function createLakeScore() {
  let ctx, score, active, fading, disposed = false;

  function close() {
    if (ctx && ctx.state !== 'closed') ctx.close();
    ctx = null;
    fading = null;
  }

  async function play(track, t) {
    const requested = performance.now();
    try {
      if (ctx.state !== 'running') {
        // Khi chính sách trình duyệt chặn phát, resume() có thể treo thay vì báo lỗi.
        const timeout = new Promise((resolve, reject) => {
          track.cancel = resolve;
          track.timer = setTimeout(() => reject(new Error('Trình duyệt chưa cho phép phát nhạc.')), 2000);
        });
        await Promise.race([ctx.resume(), timeout]);
        clearTimeout(track.timer);
        if (active !== track) return;
        if (ctx.state !== 'running') throw new Error('Trình duyệt chưa cho phép phát nhạc.');
      }
      score ??= renderScore().catch(error => { score = null; throw error; });
      const buffer = await score;
      if (active !== track) return;
      const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopEnd: LOOP });
      const level = new GainNode(ctx, { gain: 0 });
      source.connect(level).connect(ctx.destination);
      source.onended = () => {
        source.disconnect();
        level.disconnect();
        if (fading === source) {
          fading = null;
          if (!active) close();
        }
      };
      const now = ctx.currentTime;
      level.gain.setTargetAtTime(1, now, .032);
      source.start(now, phase(t + (performance.now() - requested) / 1000));
      track.source = source;
      track.level = level;
    } catch (error) {
      if (active !== track) return;
      stop();
      throw error;
    }
  }

  async function start(t = 0) {
    if (disposed) throw new Error('Đã đóng nhạc Tây Hồ.');
    if (active) return active.ready;
    ctx ??= new AudioContext();
    const track = active = {};
    track.ready = play(track, t);
    return track.ready;
  }

  function stop() {
    const track = active;
    if (!track) return;
    active = null;
    clearTimeout(track.timer);
    track.cancel?.();
    if (!track.source || ctx.state !== 'running') return close();
    const now = ctx.currentTime;
    fading = track.source;
    track.level.gain.setTargetAtTime(0, now, .02);
    track.source.stop(now + .15);
  }

  function dispose() {
    disposed = true;
    stop();
    close();
    score = null;
  }

  return { start, stop, dispose };
}
