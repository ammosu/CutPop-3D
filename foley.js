import cut0 from "./sounds/cut0.pcm";
import cut1 from "./sounds/cut1.pcm";
import cut2 from "./sounds/cut2.pcm";
import cut3 from "./sounds/cut3.pcm";
import cut4 from "./sounds/cut4.pcm";
import cut5 from "./sounds/cut5.pcm";
import pop0 from "./sounds/pop0.pcm";
import pop1 from "./sounds/pop1.pcm";
import pop2 from "./sounds/pop2.pcm";
const clips = [cut0, cut1, cut2, cut3, cut4, cut5, pop0, pop1, pop2].map(
  (b) => new Int16Array(b.buffer, b.byteOffset, b.length / 2),
);
const peaks = [76, 119, 90, 126, 63, 80, 110, 105, 149];
export function wetCut(out, o, i, a, kind) {
  const pitch =
    { jelly: 1, pudding: 0.75, crystal: 1.22 }[kind] *
    (1 + (((i * 7) % 11) - 5) * 0.013);
  const fast = Math.min(1, (a.end - a.start) / 0.35);
  function play(index, time, gain, speed) {
    const clip = clips[index],
      stride = speed * 0.5;
    const first = Math.round(48000 * (time - peaks[index] / 1000 / speed));
    for (
      let j = 0, k = first;
      j < clip.length - 1 && k < out.length;
      j += stride, k++
    ) {
      if (k < 0) continue;
      const base = Math.floor(j);
      out[k] +=
        (o.volume *
          gain *
          (clip[base] + (j - base) * (clip[base + 1] - clip[base]))) /
        32768;
    }
  }
  const phase = i % 3;
  play(phase * 2, a.end, 0.78, pitch);
  play(
    phase * 2 + 1,
    a.end + 0.113 * fast,
    0.39 * fast,
    pitch * (1.1 + 0.3 * (1 - fast)),
  );
  play(
    6 + (kind === "crystal" ? 2 : phase),
    a.end + 0.056 * fast,
    kind === "crystal" ? 0.61 : 0.38,
    pitch,
  );
}
