import { wetCut } from "./foley.js";
import { t as tr } from "./language.js";
import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { softwareAAC } from "./software-aac.js";
import { canvas, render } from "./scene.js";
const rate = 48000;
export function track(o) {
  let pcm = new Float32Array(Math.ceil(o.plan.duration * rate)),
    seed = 7;
  function tone(start, freq, decay, gain, noise = 0) {
    let offset = Math.round(start * rate);
    for (let i = 0; i < rate * decay * 6 && i + offset < pcm.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      let t = i / rate,
        phase = 2 * Math.PI * t * freq;
      pcm[offset + i] +=
        gain *
        o.volume *
        Math.exp(-t / decay) *
        Math.min(1, t * 2500) *
        (0.68 * Math.sin(phase) +
          0.22 * Math.sin(phase * 2.02) +
          noise * (seed / 2147483648 - 1) * Math.exp(-t / 0.009));
    }
  }
  o.plan.cuts.forEach(({ end, contact, m }, i) => {
    if (o.sound >= 3) {
      const kind =
        o.sound === 3
          ? o.gel?.kind
          : ["jelly", "pudding", "crystal"][o.sound - 4];
      if (kind) {
        wetCut(pcm, o, i, o.plan.cuts[i], kind);
        tone(end, 150 + (i % 5) * 5, 0.027, 0.34, 0.51);
      }
    }
    if (o.sound === 0 || (o.sound === 3 && !o.gel)) {
      // Short friction impulse as the edge first breaks the surface.
      const duration = end - contact;
      let band = 0,
        low = 0;
      for (let j = 0; j < duration * rate; j++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const phase = j / (duration * rate);
        band += 0.39 * (seed / 2147483648 - 1 - band);
        low += 0.095 * (band - low);
        pcm[Math.floor(contact * rate) + j] +=
          (band - low) * o.volume * 0.39 * Math.sin(phase * Math.PI) ** 0.63;
      }
      tone(contact, 1030 + ((i * 131) % 150), 0.011, 0.09, 0.52);
      tone(end + 0.016, 113 + 2 * (i % 4), 0.044, 0.24, 0.1);
      tone(end + 0.036, 301 + 15 * (i % 7), 0.016, 0.09, 0.43);
      tone(end, 175 + (i % 5) * 7, 0.028, 0.73, 0.92);
      tone(end, 913, 0.009, 0.29, 0.35);
    }
    if (o.sound === 1)
      tone(
        end,
        330 * 2 ** ([0, 4, 7, 9, 12, 9, 7, 4][i % 8] / 12),
        0.069,
        0.53,
        0.1,
      );
  });
  if (o.chime)
    [523, 659, 784, 1046].forEach((f, i) =>
      tone(o.plan.reveal + i * 0.083, f, 0.135, 0.42),
    );
  for (let i = 0; i < pcm.length; i++) pcm[i] = 0.95 * Math.tanh(pcm[i]);
  return pcm;
}
export async function encode(o, short, progress, signal) {
  const long = (short * 16) / 9,
    width = o.wide ? long : short,
    cv = canvas(width, o.wide ? short : long),
    fps = o.fps || 30,
    count = Math.ceil(o.plan.duration * fps);
  const audio = o.volume > 0 && (o.chime || o.sound !== 2);
  const ac = {
    codec: "mp4a.40.2",
    numberOfChannels: 1,
    sampleRate: rate,
    bitrate: 128000,
  };
  const vc = {
    codec: fps === 60 ? "avc1.42002a" : "avc1.420028",
    width,
    height: cv.height,
    bitrate: short * short * (fps === 60 ? 16 : 11),
    framerate: fps,
    avc: { format: "avc" },
  };
  if (
    !window.VideoEncoder ||
    !(await VideoEncoder.isConfigSupported(vc)).supported
  )
    throw Error(
      tr("此瀏覽器無法編碼 H.264，請改用電腦版 Chrome 或 Edge，或降低解析度。"),
    );
  let nativeAAC = false;
  if (audio && window.AudioEncoder && window.AudioData) {
    try {
      nativeAAC = (await AudioEncoder.isConfigSupported(ac)).supported;
    } catch {
      /* Unsupported configurations can also reject the probe. */
    }
  }
  let mux = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width, height: cv.height },
    ...(audio
      ? { audio: { codec: "aac", sampleRate: rate, numberOfChannels: 1 } }
      : {}),
    fastStart: "in-memory",
    firstTimestampBehavior: "offset",
  });
  let failure, ae, ve;
  const error = (e) => (failure = e);
  async function check(enc) {
    do {
      await new Promise((r) => setTimeout(r, 2));
      signal.throwIfAborted();
      if (failure) throw failure;
    } while (enc.encodeQueueSize > 8);
  }
  try {
    if (audio && !nativeAAC) {
      await softwareAAC(track(o), mux, signal);
    } else if (audio) {
      ae = new AudioEncoder({
        output: (...v) => mux.addAudioChunk(...v),
        error,
      });
      ae.configure(ac);
      let samples = track(o);
      for (let i = 0; i < samples.length; i += 8192) {
        const data = samples.subarray(i, i + 8192);
        const block = new AudioData({
          format: "f32",
          sampleRate: rate,
          numberOfFrames: data.length,
          numberOfChannels: 1,
          timestamp: Math.round((i * 1e6) / rate),
          data,
        });
        ae.encode(block);
        block.close();
        if (ae.encodeQueueSize > 20) await check(ae);
      }
      await ae.flush();
    }
    ve = new VideoEncoder({ output: (...v) => mux.addVideoChunk(...v), error });
    ve.configure(vc);
    for (let i = 0; i < count; i++) {
      if (i % 5 === 0 || ve.encodeQueueSize > 8) {
        progress(i / count);
        await check(ve);
      }
      render(cv, i / fps, o, o.samples || 1);
      let frame = new VideoFrame(cv, {
        timestamp: Math.round((i * 1e6) / fps),
        duration:
          Math.round(((i + 1) * 1e6) / fps) - Math.round((i * 1e6) / fps),
      });
      ve.encode(frame, { keyFrame: i % 60 === 0 });
      frame.close();
    }
    await ve.flush();
    signal.throwIfAborted();
    if (failure) throw failure;
    mux.finalize();
    return new Blob([mux.target.buffer], { type: "video/mp4" });
  } finally {
    for (let enc of [ae, ve]) if (enc && enc.state !== "closed") enc.close();
  }
}
