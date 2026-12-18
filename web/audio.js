// Nhạc nền deep house 129 BPM (Mi thứ) + ding/whoosh tự tổng hợp, trộn với giọng thành 1 track.
const SR = 48000;
const cache = new Map();
async function load(url) {
  if (!cache.has(url)) {
    const buf = await (await fetch(url)).arrayBuffer();
    cache.set(url, await new OfflineAudioContext(2, 1, SR).decodeAudioData(buf));
  }
  return cache.get(url);
}

function tone(ctx, out, t, freq, dur, vol, type = 'sine', slide) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(ctx, out, buf, t, dur, vol, from, to) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur);
}

export async function mix(project, mediaUrl) {
  const dur = Math.max(1, project.duration);
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * SR), SR);
  const voiceUrl = mediaUrl || project.voice;
  if (voiceUrl) {
    try {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = await load(voiceUrl); g.gain.value = 1;
      s.connect(g).connect(ctx.destination); s.start(0);
    } catch (e) { console.warn('Không đọc được tiếng', e); }
  }
  const nb = ctx.createBuffer(1, SR, SR); let seed = 7;
  nb.getChannelData(0).forEach((_, i, a) => { seed = (seed * 16807) % 2147483647; a[i] = seed / 1073741823 - 1; });

  if (project.musicOn) {
    const m = ctx.createGain(); m.gain.value = (project.musicVol ?? 40) / 100 * 0.45; m.connect(ctx.destination);
    const beat = 60 / 129, bar = beat * 4;
    const chords = [[164.8, 196, 246.9], [130.8, 164.8, 196], [146.8, 185, 220], [123.5, 146.8, 185]];
    const drop = Math.min(dur * 0.2, 6);
    for (let i = 0; i * beat < dur; i++) {
      const t = i * beat, chord = chords[Math.floor(t / bar) % 4];
      if (t >= drop) { tone(ctx, m, t, 130, 0.22, 0.9, 'sine', 45); tone(ctx, m, t + beat / 2, chord[0] / 2, 0.2, 0.35, 'triangle'); }
      noise(ctx, m, nb, t + beat / 2, 0.06, 0.18, 8000, 9000);
      if (i % 2 === 1) chord.forEach(f => tone(ctx, m, t + beat / 2, f * 2, 0.28, 0.08, 'triangle'));
      if (i % 4 === 0) chord.forEach(f => tone(ctx, m, t, f, Math.min(bar, dur - t), 0.07));
    }
  }
  if (project.sfxOn) {
    const s = ctx.createGain(); s.gain.value = 0.55; s.connect(ctx.destination);
    const notes = [659.3, 784, 987.8, 587.3];
    let n = 0, last = -1;
    for (const c of [...project.clips].sort((a, b) => a.start - b.start)) {
      if (c.track === 'sub' || c.props.kind === 'progress') continue;
      const t = c.start;
      if (c.props.kind === 'punch') { tone(ctx, s, t, 120, 0.4, 0.7, 'sine', 42); noise(ctx, s, nb, Math.max(0, t - 0.08), 0.14, 0.2, 1500, 5000); continue; }
      if (c.track === 'scene' || c.track === 'media') { if (t > 0.1) noise(ctx, s, nb, Math.max(0, t - 0.12), 0.3, 0.28, 500, 3500); }
      else if (t - last > 0.3) {
        const f = notes[n++ % 4]; last = t;
        [1, 2, 3, 4].forEach(h => tone(ctx, s, t + 0.02, f * h, 0.5 / h + 0.1, 0.16 / h));
      }
    }
    for (const t of project.media?.joins || []) noise(ctx, s, nb, Math.max(0, t - 0.12), 0.3, 0.3, 500, 3500); // chuyển video
  }
  return ctx.startRendering();
}

export function toWav(buf) {
  const n = buf.length, ch = 2, v = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * 2, true);
  v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const data = [buf.getChannelData(0), buf.getChannelData(1)];
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2)
    v.setInt16(o, Math.max(-1, Math.min(1, data[c][i])) * 32767, true);
  return new Blob([v], { type: 'audio/wav' });
}
