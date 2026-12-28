#include <stdlib.h>
#include <string.h>
#include <libavcodec/avcodec.h>
#include <libavutil/channel_layout.h>
#include <libavutil/frame.h>

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define EXPORT EMSCRIPTEN_KEEPALIVE
#else
#define EXPORT
#endif

/* One FFmpeg `aac` encoder (libavcodec, LGPL-2.1-or-later; AAC-LC): planar float PCM in, ADTS frames out.
   Public API only: avcodec_find_encoder / avcodec_open2 / avcodec_send_frame / avcodec_receive_packet.
   JS writes input into `in` (ae_input), encodes it (ae_encode / ae_flush), then drains `out` and resets it,
   so nothing waits between calls but the part of a frame the input has not completed yet. */
typedef struct {
	AVCodecContext *ctx;
	AVFrame *frame;   /* the frame being filled: frame_size samples a channel */
	AVPacket *pkt;
	float *in;        /* planar input, channel c at in + c * n for n frames */
	int inCap;
	int fill;         /* samples in `frame` so far */
	int64_t pts;
	uint8_t *out;
	int outLen, outCap;
	int ch, aot, sfi, chcfg;
} Enc;

static int lastError = 0;

/* channel count → the layout FFmpeg codes with an AAC channel configuration (no PCE), WAV channel order */
static const AVChannelLayout layouts[8] = {
	AV_CHANNEL_LAYOUT_MONO, AV_CHANNEL_LAYOUT_STEREO, AV_CHANNEL_LAYOUT_SURROUND, AV_CHANNEL_LAYOUT_4POINT0,
	AV_CHANNEL_LAYOUT_5POINT0_BACK, AV_CHANNEL_LAYOUT_5POINT1_BACK, { 0 }, AV_CHANNEL_LAYOUT_7POINT1,
};

EXPORT void ae_destroy(Enc *e);

EXPORT Enc *ae_create(int sampleRate, int ch, int bitrate) {
	av_log_set_level(AV_LOG_QUIET); /* a rejected configuration is reported by its error code */
	if (ch < 1 || ch > 8 || !layouts[ch - 1].nb_channels) { lastError = AVERROR(EINVAL); return 0; }
	const AVCodec *codec = avcodec_find_encoder(AV_CODEC_ID_AAC);
	if (!codec) { lastError = AVERROR_ENCODER_NOT_FOUND; return 0; }
	Enc *e = calloc(1, sizeof(Enc));
	if (!e) { lastError = AVERROR(ENOMEM); return 0; }
	e->ch = ch;
	if (!(e->ctx = avcodec_alloc_context3(codec)) || !(e->frame = av_frame_alloc()) || !(e->pkt = av_packet_alloc())) { lastError = AVERROR(ENOMEM); goto fail; }
	e->ctx->sample_rate = sampleRate;
	e->ctx->sample_fmt = AV_SAMPLE_FMT_FLTP;
	e->ctx->bit_rate = bitrate;
	e->ctx->time_base = (AVRational){ 1, sampleRate };
	av_channel_layout_copy(&e->ctx->ch_layout, &layouts[ch - 1]);
	if ((lastError = avcodec_open2(e->ctx, codec, NULL)) < 0) goto fail;
	/* the AudioSpecificConfig the encoder wrote: audioObjectType(5) samplingFrequencyIndex(4) channelConfiguration(4) */
	const uint8_t *asc = e->ctx->extradata;
	if (e->ctx->extradata_size < 2) { lastError = AVERROR_BUG; goto fail; }
	e->aot = asc[0] >> 3;
	e->sfi = ((asc[0] & 7) << 1) | (asc[1] >> 7);
	e->chcfg = (asc[1] >> 3) & 15;
	e->frame->nb_samples = e->ctx->frame_size;
	e->frame->format = AV_SAMPLE_FMT_FLTP;
	e->frame->sample_rate = sampleRate;
	if ((lastError = av_channel_layout_copy(&e->frame->ch_layout, &e->ctx->ch_layout)) < 0) goto fail;
	if ((lastError = av_frame_get_buffer(e->frame, 0)) < 0) goto fail;
	return e;
fail:
	ae_destroy(e);
	return 0;
}

EXPORT int ae_error(void) { return lastError; }
EXPORT int ae_delay(Enc *e) { return e->ctx->initial_padding; }
EXPORT int ae_frame_length(Enc *e) { return e->ctx->frame_size; }

/* buffer for n frames of planar input */
EXPORT float *ae_input(Enc *e, int n) {
	int need = n * e->ch;
	if (need > e->inCap) {
		float *p = realloc(e->in, need * sizeof(float));
		if (!p) return 0;
		e->in = p;
		e->inCap = need;
	}
	return e->in;
}

/* ISO/IEC 14496-3 1.A.2 adts_fixed_header and adts_variable_header, no CRC: 7 bytes before each raw frame */
static int put(Enc *e, const AVPacket *p) {
	int len = 7 + p->size;
	if (len > 8191) return AVERROR(EINVAL); /* frame_length is 13 bits */
	if (e->outCap - e->outLen < len) {
		int cap = e->outCap ? e->outCap * 2 : 65536;
		while (cap - e->outLen < len) cap *= 2;
		uint8_t *q = realloc(e->out, cap);
		if (!q) return AVERROR(ENOMEM);
		e->out = q;
		e->outCap = cap;
	}
	uint8_t *h = e->out + e->outLen;
	h[0] = 0xFF;
	h[1] = 0xF1;  /* MPEG-4, layer 0, no CRC */
	h[2] = ((e->aot - 1) & 3) << 6 | e->sfi << 2 | (e->chcfg >> 2 & 1);
	h[3] = (e->chcfg & 3) << 6 | (len >> 11 & 3);
	h[4] = len >> 3 & 0xFF;
	h[5] = (len & 7) << 5 | 0x1F;  /* buffer fullness 0x7FF: variable bit rate */
	h[6] = 0xFC;
	memcpy(h + 7, p->data, p->size);
	e->outLen += len;
	return 0;
}

/* hand `f` to the encoder (NULL: the end of the stream) and take every packet it has ready */
static int run(Enc *e, AVFrame *f) {
	int r = avcodec_send_frame(e->ctx, f);
	if (r < 0) return r;
	for (;;) {
		r = avcodec_receive_packet(e->ctx, e->pkt);
		if (r == AVERROR(EAGAIN) || r == AVERROR_EOF) return 0;
		if (r < 0) return r;
		r = put(e, e->pkt);
		av_packet_unref(e->pkt);
		if (r < 0) return r;
	}
}

/* Encode n frames from `in`. Returns bytes pending in `out`, or a negative libav error code. */
EXPORT int ae_encode(Enc *e, int n) {
	int size = e->ctx->frame_size;
	for (int i = 0; i < n;) {
		int r;
		if (!e->fill && (r = av_frame_make_writable(e->frame)) < 0) return r; /* the encoder may still hold the last one */
		int k = n - i < size - e->fill ? n - i : size - e->fill;
		for (int c = 0; c < e->ch; c++) memcpy((float *)e->frame->data[c] + e->fill, e->in + (size_t)c * n + i, k * sizeof(float));
		e->fill += k;
		i += k;
		if (e->fill == size) {
			e->frame->pts = e->pts;
			e->pts += size;
			e->fill = 0;
			if ((r = run(e, e->frame)) < 0) return r;
		}
	}
	return e->outLen;
}

/* Encode what is left, a short last frame, then drain the encoder's delay. Returns bytes pending, or an error. */
EXPORT int ae_flush(Enc *e) {
	int r;
	if (e->fill) {
		e->frame->nb_samples = e->fill;
		e->frame->pts = e->pts;
		e->pts += e->fill;
		e->fill = 0;
		if ((r = run(e, e->frame)) < 0) return r;
	}
	if ((r = run(e, NULL)) < 0) return r;
	return e->outLen;
}

EXPORT uint8_t *ae_output_ptr(Enc *e) { return e->out; }
EXPORT int ae_output_len(Enc *e) { return e->outLen; }
EXPORT void ae_output_reset(Enc *e) { e->outLen = 0; }

EXPORT void ae_destroy(Enc *e) {
	if (!e) return;
	av_frame_free(&e->frame);
	av_packet_free(&e->pkt);
	avcodec_free_context(&e->ctx);
	free(e->in);
	free(e->out);
	free(e);
}
