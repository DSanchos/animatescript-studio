/* WebM capture can stream chunks to a selected file for long episodes. */
window.AnimeRecorder = (() => {
  'use strict';
  async function file(name) {
    if (!window.showSaveFilePicker) throw new Error('Для длинной записи выберите экспорт текущего плана или откройте студию в Chrome / Edge.');
    const handle = await window.showSaveFilePicker({suggestedName: name, types: [
      {description: 'WebM', accept: {'video/webm': ['.webm']}}
    ]});
    return handle.createWritable();
  }
  function start({canvas, fps, audioContext, writer, finish}) {
    const withAudio = Boolean(audioContext);
    const candidates = withAudio ? ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm']
      : ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm'];
    const mimeType = candidates.find(mime => MediaRecorder.isTypeSupported(mime));
    if (!mimeType) throw new Error('Браузер не поддерживает запись WebM');
    const stream = canvas.captureStream(fps);
    const videoTrack = stream.getVideoTracks()[0];
    const chunks = [];
    let recorder, destination, failure, settled = false, saved = 0, queued = 0;
    let writes = Promise.resolve();
    function stop() { if (recorder.state === 'recording') recorder.stop(); }
    function fail(error) { failure ??= error; stop(); }
    async function complete() {
      if (settled) return;
      settled = true;
      stream.getTracks().forEach(track => track.stop());
      await writes;
      try {
        if (failure) throw failure;
        if (!saved) throw new Error('Браузер не сформировал видео');
        if (writer) await writer.close();
        finish(writer ? null : new Blob(chunks, {type: 'video/webm'}));
      } catch (error) {
        if (writer) await writer.abort().catch(() => {});
        finish(null, error);
      }
    }
    try {
      destination = audioContext?.createMediaStreamDestination();
      destination?.stream.getAudioTracks().forEach(track => stream.addTrack(track));
      recorder = new MediaRecorder(stream, {mimeType, videoBitsPerSecond: 6500000});
      recorder.ondataavailable = ({data}) => {
        if (failure || !data.size) return;
        saved += data.size;
        if (!writer) { chunks.push(data); return; }
        queued += data.size;
        if (queued > 32 * 1024 * 1024) { fail(new Error('Накопитель не успевает записывать видео.')); return; }
        writes = writes.then(async () => {
          if (!failure) await writer.write(data);
        }).catch(fail).finally(() => { queued -= data.size; });
      };
      recorder.onstop = complete;
      recorder.onerror = () => fail(new Error('Запись видео прервалась'));
      recorder.start(500);
    } catch (error) {
      stream.getTracks().forEach(track => track.stop());
      throw error;
    }
    return {stop, destination, requestFrame: () => videoTrack?.requestFrame?.(),
      cancel: () => fail(new DOMException('Запись отменена.', 'AbortError'))};
  }
  return {file, start};
})();
