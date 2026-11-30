/* Local Studio: editor, file library, playback and recording. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('stage');
  const ctx = canvas.getContext('2d');
  const skeleton = $('skeleton');
  const skeletonContext = skeleton.getContext('2d');
  const imageData = /^data:image\/(png|jpeg|webp|gif|bmp|x-ms-bmp);base64,/i;
  const audioData = /^data:(?:audio\/[\w.+-]+|video\/(?:webm|mp4)|application\/(?:octet-stream|ogg));base64,/i;
  const libraryId = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,79}$/;
  const emptyAssets = () => ({
    background: null, character: null, original: null, processed: null,
    images: new Map(), audio: new Map(), data: new Map()
  });
  let assets = emptyAssets();
  let scene, project, appliedText, editorDirty = false, time = 0;
  let playing = false, recording = false, busy = false, raf, startedAt, playbackFrom, playbackEnd, frameNumber;
  let audioContext, activeSounds = [];
  let selectedShot = -2, picking = false, visual, currentRecorder;
  const seconds = n => n.toFixed(2) + ' с';
  function message(element, text, error = false) {
    $(element).textContent = text;
    $(element).classList.toggle('error', error);
  }
  function updateControls() {
    for (const id of ['play', 'stop', 'seek', 'openProject', 'exportVideo', 'apply', 'loadPreset',
      'bgFile', 'charFile', 'assetFiles', 'clearBg', 'clearChar', 'remove', 'restore', 'pick']) {
      $(id).disabled = busy || recording;
    }
    $('play').textContent = playing ? 'Пауза' : 'Воспроизвести';
    $('exportVideo').textContent = recording ? 'Идёт запись…' : 'Экспорт WebM';
    $('cancelVideo').hidden = !recording;
    $('assetsList').querySelectorAll('button').forEach(button => { button.disabled = busy || recording; });
    visual?.update();
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    for (const source of activeSounds) {
      source.stop();
      source.disconnect();
    }
    activeSounds = [];
    updateControls();
  }
  function tick(now) {
    if (!playing) return;
    const end = playbackEnd;
    const elapsed = Math.min(end, playbackFrom + (now - startedAt) / 1000);
    const frame = Math.floor(Math.max(0, elapsed - playbackFrom) * project.fps + 1e-6);
    if (elapsed >= end) {
      if (!recording) draw(end);
      pause();
      currentRecorder?.stop();
    } else {
      if (frame !== frameNumber) {
        frameNumber = frame;
        draw(playbackFrom + frame / project.fps);
      }
      raf = requestAnimationFrame(tick);
    }
  }
  function launch(destination, from = time >= project.duration ? 0 : time, until = project.duration) {
    playbackFrom = from;
    playbackEnd = until;
    draw(playbackFrom);
    scheduleAudio(playbackFrom, destination, playbackEnd);
    frameNumber = 0;
    startedAt = performance.now();
    playing = true;
    updateControls();
    raf = requestAnimationFrame(tick);
  }
  function seek(value) {
    if (recording || busy) return;
    pause();
    draw(value);
  }
  function draw(value = time) {
    time = Math.max(0, Math.min(project.duration, value));
    currentRecorder?.requestFrame?.();
    if (scene.version === 1) AnimeLegacy.draw(ctx, canvas, time, assets);
    else AnimeEngine.render(ctx, project, time, assets);
    if (!skeleton.hidden) AnimeEngine.renderSkeleton(skeletonContext, project, time);
    $('seek').value = time;
    $('clock').textContent = time.toFixed(2) + ' / ' + seconds(project.duration);
    const shot = scene.version === 2 ? AnimeEngine.shotAt(project, time).shot : null;
    const index = shot ? project.shots.indexOf(shot) : -1;
    if (index !== selectedShot) {
      selectedShot = index;
      $('shotName').textContent = shot ? shot.name : 'Сцена V1';
      $('shotCounter').textContent = shot ? 'План ' + (index + 1) + ' из ' + project.shots.length : '';
      [...$('tracks').children].forEach(button => {
        button.setAttribute('aria-current', String(Number(button.dataset.shot) === index));
      });
    }
    visual?.update();
  }
  function renderTracks() {
    const root = $('tracks');
    root.replaceChildren();
    const markers = scene.version === 2
      ? project.shots.map((shot, i) => ({name: shot.name, time: shot.start, length: shot.length, shot: i}))
      : [...new Set(Object.values(scene.keyframes ?? {}).flatMap(frames =>
        (Array.isArray(frames) ? frames : []).map(frame => frame?.time).filter(Number.isFinite)
      ))].sort((a, b) => a - b).map(time => ({name: seconds(time), time, length: 1, shot: -2}));
    for (const marker of markers) {
      const button = document.createElement('button');
      button.textContent = marker.name;
      button.title = seconds(marker.time) + ' · ' + marker.name;
      button.dataset.shot = marker.shot;
      button.style.flex = marker.length + ' 1 0';
      button.onclick = () => seek(marker.time);
      root.append(button);
    }
  }
  function compile(source) {
    if (source?.version === 2) return AnimeEngine.compile(source);
    AnimeLegacy.validate(source);
    return {duration: source.duration, resolution: source.resolution, fps: source.fps, images: new Set(), audio: new Set()};
  }
  function apply(source, compiled, text) {
    visual.reset();
    pause();
    scene = source;
    project = compiled;
    appliedText = text;
    $('editor').value = text;
    if (source.version === 1) AnimeLegacy.load(source);
    [canvas.width, canvas.height] = project.resolution;
    [skeleton.width, skeleton.height] = project.resolution;
    const preview = $('rigPreview');
    preview.hidden = !project.shots?.some(shot => shot.actors.some(actor => actor.rig));
    skeleton.hidden = preview.hidden || preview.getAttribute('aria-pressed') !== 'true';
    $('seek').max = project.duration;
    $('spec').textContent = project.resolution.join(' × ') + ' · ' + project.fps + ' fps';
    $('version').textContent = 'V' + source.version;
    selectedShot = -2;
    renderTracks();
    draw(0);
    assetStatus();
  }
  function setEditor(source) {
    apply(source, compile(source), JSON.stringify(source, null, 2));
  }
  function assetStatus() {
    const missing = [...project.images].filter(name => !assets.images.has(name));
    const missingAudio = [...project.audio].filter(name => !assets.audio.has(name));
    const warnings = [];
    if (missing.length) warnings.push('Добавьте изображения ' + missing.join(', '));
    if (missingAudio.length) warnings.push('Добавьте звук ' + missingAudio.join(', '));
    if (project.shots?.some(shot => shot.background === 'uploaded') && !assets.background) warnings.push('Загрузите основной фон');
    if (project.shots?.some(shot => shot.actors.some(actor => !actor.rig)) && !assets.character) warnings.push('Загрузите цельный спрайт');
    editorDirty = $('editor').value !== appliedText;
    if (editorDirty) warnings.unshift('Есть неприменённые правки');
    message('validation', warnings.join('. ') || 'Сценарий применён');
    visual?.update();
  }
  function task(fn) {
    return async () => {
      if (busy || recording) return;
      busy = true;
      updateControls();
      try { await fn(); }
      catch (error) { message('status', error.message, true); }
      finally { busy = false; updateControls(); }
    };
  }
  $('apply').onclick = () => {
    try {
      const text = $('editor').value;
      const raw = JSON.parse(text);
      apply(raw, compile(raw), text);
    } catch (error) {
      message('validation', error.message, true);
    }
  };
  $('editor').oninput = () => assetStatus();
  $('format').onclick = () => {
    try {
      const formatted = JSON.stringify(JSON.parse($('editor').value), null, 2);
      if ($('editor').value === appliedText) appliedText = formatted;
      $('editor').value = formatted;
      assetStatus();
    } catch (error) { message('validation', error.message, true); }
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('editor').value);
      message('status', 'JSON скопирован');
    } catch {
      $('editor').focus();
      $('editor').select();
      message('status', 'JSON выделен. Скопируйте текст через Ctrl+C.');
    }
  };
  $('loadPreset').onclick = () => {
    const name = $('preset').value;
    const source = name === 'legacy' ? AnimeLegacy.preset('dialogue') : AnimeDemo[name]();
    setEditor(source);
    message('status', '');
  };
  $('rigPreview').onclick = () => {
    skeleton.hidden = !skeleton.hidden;
    $('rigPreview').setAttribute('aria-pressed', String(!skeleton.hidden));
    if (!skeleton.hidden) AnimeEngine.renderSkeleton(skeletonContext, project, time);
  };
  $('play').onclick = task(async () => {
    if (playing) { pause(); return; }
    if (hasAudio()) await getAudioContext().resume();
    launch();
  });
  $('stop').onclick = () => seek(0);
  $('seek').oninput = () => seek(Number($('seek').value));

  function readURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Не удалось прочитать ' + file.name));
      reader.readAsDataURL(file);
    });
  }
  async function loadImage(url) {
    if (typeof url !== 'string' || !imageData.test(url)) throw new Error('Используйте PNG, JPEG, WebP, GIF или BMP');
    const image = new Image();
    image.src = url;
    try { await image.decode(); }
    catch { throw new Error('Не удалось открыть изображение'); }
    return image;
  }
  function getAudioContext() {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) throw new Error('Этот браузер не поддерживает Web Audio');
    audioContext ??= new Context();
    return audioContext;
  }
  async function loadAudio(url) {
    if (typeof url !== 'string' || !audioData.test(url)) throw new Error('Неподдерживаемый формат звука');
    try {
      const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), char => char.charCodeAt(0));
      return await getAudioContext().decodeAudioData(bytes.buffer);
    } catch { throw new Error('Не удалось декодировать звук. Попробуйте WAV, MP3 или Ogg.'); }
  }
  function cues() { return project.shots?.flatMap(shot => shot.cues) ?? []; }
  function hasAudio(from = 0, until = Infinity) {
    return cues().some(cue => cue.end > from && cue.start < until && assets.audio.has(cue.asset));
  }
  function scheduleAudio(from, destination, until) {
    if (!hasAudio(from, until)) return;
    const context = getAudioContext();
    const clock = context.currentTime + .015;
    for (const cue of cues()) {
      const buffer = assets.audio.get(cue.asset);
      if (!buffer || cue.end <= from || cue.start >= until) continue;
      const offset = cue.offset + Math.max(0, from - cue.start);
      const duration = Math.min(Math.min(cue.end, until) - Math.max(from, cue.start), buffer.duration - offset);
      if (duration <= 0) continue;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = cue.gain;
      source.connect(gain);
      gain.connect(destination ?? context.destination);
      source.onended = () => {
        gain.disconnect();
        source.disconnect();
        activeSounds = activeSounds.filter(item => item !== source);
      };
      source.start(clock + Math.max(0, cue.start - from), offset, duration);
      activeSounds.push(source);
    }
  }
  function refreshAssets() {
    for (const [id, image] of [['bgPreview', assets.background], ['charPreview', assets.character]]) {
      $(id).hidden = !image;
      if (image) $(id).src = image.src;
      else $(id).removeAttribute('src');
    }
    $('clearBg').hidden = !assets.background;
    $('clearChar').hidden = !assets.character;
    $('assetsList').replaceChildren();
    for (const [name, entry] of assets.data) {
      const li = document.createElement('li');
      const title = document.createElement('code');
      title.textContent = name;
      title.title = entry.type === 'audio' ? 'Звук' : 'Изображение';
      const button = document.createElement('button');
      button.className = 'quiet';
      button.textContent = 'Убрать';
      button.setAttribute('aria-label', 'Убрать ' + name);
      button.onclick = () => {
        pause();
        assets.data.delete(name);
        assets.images.delete(name);
        assets.audio.delete(name);
        refreshAssets();
      };
      li.append(title, button);
      $('assetsList').append(li);
    }
    assetStatus();
    draw();
    updateControls();
  }
  function picker(value) {
    picking = value;
    $('pick').setAttribute('aria-pressed', String(value));
    $('charPreview').classList.toggle('picking', value);
  }
  async function standaloneImage(input, field) {
    const file = $(input).files[0];
    $(input).value = '';
    if (!file) return;
    const image = await loadImage(await readURL(file));
    if (field === 'background') assets.background = image;
    else {
      assets.original = assets.character = image;
      assets.processed = null;
      picker(false);
    }
    refreshAssets();
    message('status', 'Изображение загружено');
  }
  $('bgFile').onchange = task(() => standaloneImage('bgFile', 'background'));
  $('charFile').onchange = task(() => standaloneImage('charFile', 'character'));
  $('clearBg').onclick = () => { assets.background = null; refreshAssets(); };
  $('clearChar').onclick = () => {
    assets.original = assets.character = assets.processed = null;
    picker(false);
    refreshAssets();
  };
  $('assetFiles').onchange = task(async () => {
    const files = [...$('assetFiles').files];
    $('assetFiles').value = '';
    const batch = await Promise.all(files.map(async file => {
      const name = file.name;
      if (!libraryId.test(name)) throw new Error('Переименуйте ' + name + ' в имя из латиницы и цифр');
      const url = await readURL(file);
      const type = imageData.test(url) ? 'image' : 'audio';
      const media = await (type === 'image' ? loadImage(url) : loadAudio(url));
      return {name, type, url, media};
    }));
    for (const {name, type, url, media} of batch) {
      assets.data.set(name, {type, url});
      assets.audio.delete(name);
      assets.images.delete(name);
      (type === 'audio' ? assets.audio : assets.images).set(name, media);
    }
    refreshAssets();
    if (batch.length) message('status', 'Ресурсов загружено — ' + batch.length);
  });
  $('tol').oninput = () => { $('tolText').value = $('tol').value; };
  $('pick').onclick = () => {
    if (!assets.character) return message('status', 'Сначала загрузите цельный спрайт');
    picker(!picking);
    message('status', picking ? 'Нажмите на цвет в миниатюре спрайта' : '');
  };
  $('charPreview').onclick = event => {
    if (!picking || recording || busy) return;
    const image = assets.character;
    const r = event.target.getBoundingClientRect();
    const zoom = Math.min(r.width / image.width, r.height / image.height);
    const x = Math.floor((event.clientX - r.left - (r.width - image.width * zoom) / 2) / zoom);
    const y = Math.floor((event.clientY - r.top - (r.height - image.height * zoom) / 2) / zoom);
    if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
    const pixel = document.createElement('canvas');
    pixel.width = pixel.height = 1;
    const paint = pixel.getContext('2d');
    paint.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
    const data = paint.getImageData(0, 0, 1, 1).data;
    $('color').value = '#' + [...data].slice(0, 3).map(value => value.toString(16).padStart(2, '0')).join('');
    picker(false);
    message('status', 'Цвет фона выбран');
  };
  function chromaKey(original, color, tolerance) {
    const target = document.createElement('canvas');
    const scale = Math.min(1, 2048 / Math.max(original.width, original.height));
    const w = target.width = Math.max(1, Math.round(original.width * scale));
    const h = target.height = Math.max(1, Math.round(original.height * scale));
    const paint = target.getContext('2d');
    paint.drawImage(original, 0, 0, w, h);
    const image = paint.getImageData(0, 0, w, h), {data} = image;
    const rgb = color.slice(1).match(/../g).map(value => parseInt(value, 16));
    const queue = new Uint32Array(w * h), seen = new Uint8Array(w * h);
    let cursor = 0, tail = 0;
    function add(index) {
      if (seen[index]) return;
      seen[index] = 1;
      const i = index * 4;
      if (!data[i + 3] || Math.hypot(data[i] - rgb[0], data[i + 1] - rgb[1], data[i + 2] - rgb[2]) <= tolerance) {
        queue[tail++] = index;
        data[i + 3] = 0;
      }
    }
    for (let x = 0; x < w; x++) { add(x); add((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { add(y * w); add((y + 1) * w - 1); }
    while (cursor < tail) {
      const i = queue[cursor++];
      if (i % w) add(i - 1);
      if (i % w < w - 1) add(i + 1);
      if (i >= w) add(i - w);
      if (i < w * (h - 1)) add(i + w);
    }
    paint.putImageData(image, 0, 0);
    return target.toDataURL();
  }
  $('remove').onclick = task(async () => {
    if (!assets.original) return message('status', 'Сначала загрузите цельный спрайт');
    const image = await loadImage(chromaKey(assets.original, $('color').value, Number($('tol').value)));
    assets.processed = assets.character = image;
    refreshAssets();
    message('status', 'Фон спрайта обработан');
  });
  $('restore').onclick = () => {
    assets.character = assets.original;
    assets.processed = null;
    refreshAssets();
  };

  function download(blob, name) {
    if (!blob) { message('status', 'Браузер не смог сохранить файл', true); return; }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  $('frame').onclick = () => canvas.toBlob(blob => download(blob, 'anime-frame.png'));
  $('saveProject').onclick = () => {
    const data = {format: 'AnimeScriptProject', scene, assets: {
      background: assets.background?.src ?? null, character: assets.original?.src ?? null,
      processed: assets.processed?.src ?? null, library: Object.fromEntries(assets.data)
    }};
    download(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}), 'anime-project.json');
    message('status', $('editor').value === appliedText ? 'Проект сохранён' : 'Сохранён применённый сценарий. В редакторе есть неприменённые правки.');
  };
  $('openProject').onclick = () => $('projectFile').click();
  async function importAssets(source) {
    if (!source || typeof source !== 'object' || Array.isArray(source)) throw new Error('Некорректный раздел assets');
    const next = emptyAssets();
    [next.background, next.original, next.processed] = await Promise.all(
      [source.background, source.character, source.processed].map(url => url == null ? null : loadImage(url))
    );
    next.character = next.processed ?? next.original;
    const library = source.library ?? {};
    if (typeof library !== 'object' || Array.isArray(library)) throw new Error('Некорректная библиотека проекта');
    for (const [name, item] of Object.entries(library)) {
      if (!libraryId.test(name) || !['image', 'audio'].includes(item?.type)) throw new Error('Некорректный ресурс ' + name);
      const audio = item.type === 'audio';
      const media = await (audio ? loadAudio(item.url) : loadImage(item.url));
      next.data.set(name, {type: item.type, url: item.url});
      (audio ? next.audio : next.images).set(name, media);
    }
    return next;
  }
  $('projectFile').onchange = task(async () => {
    const file = $('projectFile').files[0];
    $('projectFile').value = '';
    if (!file) return;
    const raw = JSON.parse(await file.text());
    const bundled = raw?.format === 'AnimeScriptProject';
    const source = bundled ? raw.scene : raw;
    const compiled = compile(source);
    const next = bundled ? await importAssets(raw.assets ?? {}) : assets;
    assets = next;
    picker(false);
    apply(source, compiled, JSON.stringify(source, null, 2));
    refreshAssets();
    message('status', bundled ? 'Проект открыт' : 'Сценарий открыт');
  });

  $('exportVideo').onclick = task(async () => {
    if (!canvas.captureStream || !window.MediaRecorder) throw new Error('Для WebM используйте Chrome или Edge');
    pause();
    const from = 0;
    const until = project.duration;
    const name = 'anime-scene.webm';
    const before = time;
    let writer;
    try {
      if (until - from > 180) writer = await AnimeRecorder.file(name);
      const audio = cues().filter(cue => cue.end > from && cue.start < until && assets.audio.has(cue.asset))
        .map(cue => ({...cue, buffer: assets.audio.get(cue.asset)}));
      const spec = scene.version === 2 ? await AnimeOfflineVideo.config(...project.resolution, project.fps, Boolean(audio.length)) : null;
      if (spec) {
        const controller = new AbortController();
        currentRecorder = {cancel: () => controller.abort(new DOMException('Запись отменена.', 'AbortError'))};
        recording = true;
        updateControls();
        message('status', 'Покадровый рендер…');
        try {
          const blob = await AnimeOfflineVideo.encode({project, from, until, spec, writer, audio, signal: controller.signal,
            render: (ctx, compiled, frame) => AnimeEngine.render(ctx, compiled, frame, assets),
            progress: (done, total) => message('status', 'Кадры WebM · ' + done + ' / ' + total)});
          if (blob) download(blob, name);
          message('status', 'Видео экспортировано');
        } finally {
          currentRecorder = null;
          recording = false;
          updateControls();
        }
        return;
      }
      const audioContext = audio.length ? getAudioContext() : null;
      if (audioContext) await audioContext.resume();
      draw(from);
      currentRecorder = AnimeRecorder.start({
        canvas, fps: project.fps, audioContext, writer,
        finish(blob, error) {
          currentRecorder = null;
          recording = false;
          pause();
          draw(before);
          if (error) return message('status', error.message, error.name !== 'AbortError');
          if (blob) download(blob, name);
          message('status', 'Видео экспортировано');
        }
      });
      recording = true;
      launch(currentRecorder.destination, from, until);
      message('status', 'Видео записывается в реальном времени. Оставьте вкладку открытой.');
    } catch (error) {
      if (currentRecorder) currentRecorder.cancel();
      else if (writer) await writer.abort().catch(() => {});
      if (error.name === 'AbortError') message('status', 'Запись отменена.');
      else throw error;
    }
  });
  $('cancelVideo').onclick = () => {
    $('cancelVideo').hidden = true;
    pause();
    currentRecorder?.cancel();
  };
  picker(false);
  function editState() {
    return {scene, project, time, locked: playing || busy || recording || editorDirty};
  }
  function commitEdit(source) {
    const nextProject = compile(source);
    const text = JSON.stringify(source, null, 2);
    scene = source;
    project = nextProject;
    $('editor').value = appliedText = text;
    draw();
    assetStatus();
  }
  visual = AnimeVisualEditor.attach({
    read: editState,
    seek,
    commit(source) {
      commitEdit(source);
    }
  });
  setEditor(AnimeDemo.episode());
})();
