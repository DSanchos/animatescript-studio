/* Deterministic video-only WebM output. Timestamps use 100 microsecond ticks. */
window.AnimeOfflineVideo = (() => {
  'use strict';
  const bytes = (...values) => Uint8Array.of(...values);
  const text = value => new TextEncoder().encode(value);
  function floating(value) {
    const out = new Uint8Array(8);
    new DataView(out.buffer).setFloat64(0, value);
    return out;
  }
  function integer(value, count = Math.max(1, Math.ceil(Math.log2(value + 1) / 8))) {
    return Uint8Array.from({length: count}, (_, index) => Math.floor(value / 256 ** (count - index - 1)) % 256);
  }
  function size(value) {
    let width = 1;
    while (value >= 2 ** (7 * width) - 1) width++;
    return integer(value + 2 ** (7 * width), width);
  }
  function element(id, ...data) {
    return [integer(id), size(data.reduce((sum, value) => sum + value.length, 0)), ...data];
  }
  const field = (id, value) => element(id, typeof value === 'number' ? integer(value) : text(value));
  const soundSpec = {codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000};
  function header(width, height, fps, total, opus) {
    const sampleSkip = opus ? new DataView(opus.buffer, opus.byteOffset, opus.byteLength).getUint16(10, true) : 0;
    const audio = opus ? element(0xae, ...field(0xd7, 2), ...field(0x73c5, 2), ...field(0x83, 2),
      ...field(0x86, 'A_OPUS'), ...element(0x63a2, opus), ...field(0x56aa, Math.round(sampleSkip * 1e9 / 48000)),
      ...field(0x56bb, 80000000), ...element(0xe1, ...element(0xb5, floating(48000)), ...field(0x9f, 2))) : [];
    return [
      ...element(0x1a45dfa3, ...field(0x4286, 1), ...field(0x42f7, 1), ...field(0x42f2, 4), ...field(0x42f3, 8),
        ...field(0x4282, 'webm'), ...field(0x4287, 4), ...field(0x4285, 2)),
      integer(0x18538067), bytes(0x01, 255, 255, 255, 255, 255, 255, 255),
      ...element(0x1549a966, ...field(0x2ad7b1, 100000), ...element(0x4489, floating(total * 10000 / fps)),
        ...field(0x4d80, 'AnimeScript'), ...field(0x5741, 'AnimeScript')),
      ...element(0x1654ae6b, ...element(0xae, ...field(0xd7, 1), ...field(0x73c5, 1), ...field(0x83, 1),
        ...field(0x86, 'V_VP8'), ...field(0x23e383, Math.round(1e9 / fps)),
        ...element(0xe0, ...field(0xb0, width), ...field(0xba, height))), ...audio)
    ];
  }
  async function config(width, height, fps, withAudio = false) {
    if (!window.VideoEncoder || !window.VideoFrame) return null;
    const candidate = {codec: 'vp8', width, height, framerate: fps, bitrate: 7000000,
      latencyMode: 'quality', hardwareAcceleration: 'prefer-software'};
    try {
      if (withAudio && (!window.AudioEncoder || !window.AudioData || !(await AudioEncoder.isConfigSupported(soundSpec)).supported)) return null;
      return (await VideoEncoder.isConfigSupported(candidate)).supported ? candidate : null;
    }
    catch { return null; }
  }
  function soundBlock(cues, from, start, length) {
    const pcm = new Float32Array(length * 2);
    for (const cue of cues) {
      const first = Math.max(0, Math.ceil((cue.start - from) * 48000) - start);
      const last = Math.min(length, Math.ceil((cue.end - from) * 48000) - start);
      if (last <= first) continue;
      const rate = cue.buffer.sampleRate;
      const left = cue.buffer.getChannelData(0);
      const right = cue.buffer.numberOfChannels > 1 ? cue.buffer.getChannelData(1) : left;
      for (let i = first; i < last; i++) {
        const offset = (from + (start + i) / 48000 - cue.start + cue.offset) * rate;
        const frame = Math.floor(offset);
        if (frame < 0 || frame >= left.length) continue;
        const fraction = offset - frame;
        pcm[i * 2] += ((left[frame + 1] ?? 0) * fraction + left[frame] * (1 - fraction)) * cue.gain;
        pcm[i * 2 + 1] += ((right[frame + 1] ?? 0) * fraction + right[frame] * (1 - fraction)) * cue.gain;
      }
    }
    return pcm.map(value => Math.max(-1, Math.min(1, value)));
  }
  async function encode({project, from, until, render, spec, signal, writer, progress, audio = []}) {
    const {width, height, framerate: fps} = spec;
    const total = Math.max(1, Math.ceil((until - from) * fps - 1e-8));
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    const parts = [];
    async function write(buffer) {
      signal.throwIfAborted();
      if (writer) await writer.write(new Blob(buffer));
      else parts.push(...buffer);
    }
    let packets = [], sounds = [], failure, opus, audioPosition = 0;
    const packet = (chunk, track) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      return {track, timestamp: Math.round(chunk.timestamp / 100), key: chunk.type === 'key', data};
    };
    const encoder = new VideoEncoder({
      error(error) { failure = error; },
      output(chunk) { packets.push(packet(chunk, 1)); }
    });
    const audioEncoder = audio.length ? new AudioEncoder({
      error(error) { failure = error; },
      output(chunk, metadata) {
        const description = metadata?.decoderConfig?.description;
        if (description) opus = description instanceof ArrayBuffer ? new Uint8Array(description) :
          new Uint8Array(description.buffer, description.byteOffset, description.byteLength);
        sounds.push(packet(chunk, 2));
      }
    }) : null;
    try {
      encoder.configure(spec);
      audioEncoder?.configure(soundSpec);
      for (let start = 0; start < total; start += fps) {
        const end = Math.min(total, start + fps);
        for (let index = start; index < end; index++) {
          signal.throwIfAborted();
          render(ctx, project, from + index / fps);
          const timestamp = Math.round(index * 1e6 / fps);
          const frame = new VideoFrame(canvas, {timestamp, duration: Math.round((index + 1) * 1e6 / fps) - timestamp});
          try { encoder.encode(frame, {keyFrame: index === start}); }
          finally { frame.close(); }
        }
        if (audioEncoder) {
          const stopAudio = Math.round(end * 48000 / fps);
          while (audioPosition < stopAudio) {
            const count = Math.min(960, stopAudio - audioPosition);
            const data = soundBlock(audio, from, audioPosition, count);
            const frame = new AudioData({format: 'f32', sampleRate: 48000, numberOfFrames: count,
              numberOfChannels: 2, timestamp: Math.round(audioPosition * 1e6 / 48000), data});
            try { audioEncoder.encode(frame); } finally { frame.close(); }
            audioPosition += count;
          }
          await audioEncoder.flush();
          if (!opus || opus.length < 19) throw new Error('Браузер не сформировал заголовок Opus.');
        }
        await encoder.flush();
        if (failure) throw failure;
        if (packets.length !== end - start || !packets[0].key) throw new Error('Проверьте поддержку покадрового кодирования VP8 в браузере.');
        if (!start) await write(header(width, height, fps, total, opus));
        const ordered = [...packets, ...sounds].sort((a, b) => a.timestamp - b.timestamp || a.track - b.track);
        const timestamp = Math.max(0, ordered[0].timestamp);
        const cluster = field(0xe7, timestamp);
        for (const packet of ordered) {
          const offset = packet.timestamp - timestamp;
          cluster.push(...element(0xa3, bytes(0x80 | packet.track, offset >> 8, offset & 255, packet.key ? 0x80 : 0), packet.data));
        }
        await write(element(0x1f43b675, ...cluster));
        packets = [];
        sounds = [];
        progress(end, total);
      }
      signal.throwIfAborted();
      if (writer) await writer.close();
      return writer ? null : new Blob(parts, {type: 'video/webm'});
    } finally {
      if (encoder.state !== 'closed') encoder.close();
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    }
  }
  return {config, encode};
})();
