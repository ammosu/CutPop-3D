#!/bin/bash
# Build the `aac` WASM encoder from a slim FFmpeg libavcodec (LGPL-2.1-or-later, no GPL components:
# configured without --enable-gpl): FFmpeg's native AAC encoder (AAC-LC) and nothing else.
# FFmpeg source: the encode repo's lib/ffmpeg (release/7.1, the commit @audio/decode builds from),
# or FFMPEG=path/to/ffmpeg. The Fraunhofer FDK build is @audio/encode-aac-fdk.
set -e
cd "$(dirname "$0")"

FFMPEG=${FFMPEG:-../../lib/ffmpeg}
BUILD=_build/aac
OUT=src/aac.wasm.js

if [ ! -f "$FFMPEG/configure" ]; then
	echo "FFmpeg source not found at $FFMPEG; from the encode repo root:" >&2
	echo "  git submodule update --init --depth 1 -- lib/ffmpeg" >&2
	echo "or point FFMPEG at a checkout of FFmpeg release/7.1" >&2
	exit 1
fi
FFMPEG=$(cd "$FFMPEG" && pwd)

mkdir -p "$BUILD"
if [ ! -f "$BUILD/libavcodec/libavcodec.a" ]; then
	(cd "$BUILD" && emconfigure "$FFMPEG/configure" \
		--cc=emcc --ar=emar --ranlib=emranlib --nm=emnm \
		--enable-cross-compile --target-os=none --arch=x86_32 \
		--disable-everything --disable-all \
		--disable-programs --disable-doc --disable-network \
		--disable-asm --disable-x86asm --disable-inline-asm \
		--disable-runtime-cpudetect --disable-debug --disable-stripping \
		--enable-avcodec --enable-avutil \
		--disable-avformat --disable-swresample --disable-swscale --disable-avfilter --disable-avdevice --disable-postproc \
		--disable-pthreads --disable-w32threads --disable-os2threads \
		--disable-autodetect \
		--enable-small \
		--extra-cflags="-Oz" \
		--enable-encoder=aac)
	(cd "$BUILD" && emmake make -j"$(sysctl -n hw.ncpu 2>/dev/null || nproc)" libavcodec/libavcodec.a libavutil/libavutil.a)
fi

# Single-file WASM, no host I/O: the module graph stays host-neutral.
emcc \
	src/aac_glue.c \
	"$BUILD/libavcodec/libavcodec.a" "$BUILD/libavutil/libavutil.a" \
	-I "$BUILD" -I "$FFMPEG" \
	-Oz \
	-flto \
	-s WASM=1 \
	-s STANDALONE_WASM=0 \
	-s EXPORTED_FUNCTIONS='[
    "_ae_create","_ae_error","_ae_delay","_ae_frame_length",
    "_ae_input","_ae_encode","_ae_flush",
    "_ae_output_ptr","_ae_output_len","_ae_output_reset",
    "_ae_destroy","_malloc","_free"
  ]' \
	-s EXPORTED_RUNTIME_METHODS='["HEAPU8","HEAPF32"]' \
	-s ALLOW_MEMORY_GROWTH=1 \
	-s INITIAL_MEMORY=33554432 \
	-s MAXIMUM_MEMORY=268435456 \
	-s MODULARIZE=1 \
	-s EXPORT_ES6=1 \
	-s EXPORT_NAME=createAacEncoder \
	-s ENVIRONMENT='web,worklet,shell' \
	-s FILESYSTEM=0 \
	-s ASSERTIONS=0 \
	-s MALLOC=emmalloc \
	-s SINGLE_FILE=1 \
	--no-entry \
	-o "$OUT"

VERSION=$(git -C "$FFMPEG" describe --tags --always 2>/dev/null || echo unknown)
echo "Built: $(wc -c < "$OUT") bytes (FFmpeg $(cat "$FFMPEG/RELEASE" 2>/dev/null) $VERSION, aac encoder, LGPL-2.1-or-later)"
