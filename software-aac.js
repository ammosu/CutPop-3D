import { t as tr } from "./language.js";
// Use only the AAC-LC module, never the optional HE-AAC encoder.
let library;
export async function softwareAAC(samples, mux, signal) {
  library ??= import("./node_modules/@audio/encode-aac/src/aac.wasm.js").then(
    (module) => module.default(),
  );
  const m = await library;
  const h = m._ae_create(48000, 1, 128000);
  if (!h) throw Error(tr("無法啟動內建 AAC 編碼器。"));
  try {
    const length = m._ae_frame_length(h);
    let cursor = -m._ae_delay(h);
    const us = (n) => Math.round((n * 1e6) / 48000);
    function drain(size) {
      if (size < 0) throw Error(tr("內建 AAC 編碼失敗。"));
      const ptr = m._ae_output_ptr(h);
      const data = m.HEAPU8.subarray(ptr, ptr + size);
      // The bridge emits complete ADTS packets without CRC. MP4 needs raw access units.
      for (let i = 0; i < size;) {
        const bytes =
          ((data[i + 3] & 3) << 11) | (data[i + 4] << 3) | (data[i + 5] >> 5);
        if (
          data[i] !== 255 ||
          !(data[i + 1] & 1) ||
          bytes <= 7 ||
          i + bytes > size
        )
          throw Error(tr("AAC 音訊封包不完整。"));
        // Discard the priming frame. All tracks begin with silence before the first strike.
        if (cursor >= 0 && cursor < samples.length) {
          mux.addAudioChunkRaw(
            data.slice(i + 7, i + bytes),
            "key",
            us(cursor),
            us(Math.min(cursor + length, samples.length)) - us(cursor),
            cursor === 0
              ? {
                  decoderConfig: {
                    codec: "mp4a.40.2",
                    sampleRate: 48000,
                    numberOfChannels: 1,
                    description: new Uint8Array([0x11, 0x88]),
                  },
                }
              : undefined,
          );
        }
        cursor += length;
        i += bytes;
      }
      m._ae_output_reset(h);
    }
    for (let i = 0; i < samples.length; i += 32768) {
      signal.throwIfAborted();
      const block = samples.subarray(i, i + 32768);
      const input = m._ae_input(h, block.length);
      if (!input) throw Error(tr("音訊編碼記憶體不足。"));
      m.HEAPF32.set(block, input >>> 2);
      drain(m._ae_encode(h, block.length));
      if (i % 131072 === 0)
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
    drain(m._ae_flush(h));
    if (cursor < samples.length) throw Error(tr("AAC 音軌不完整。"));
  } finally {
    m._ae_destroy(h);
  }
}
