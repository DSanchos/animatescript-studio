window.AnimeCelEditor = (() => {
  'use strict';
  function attach({read, seek, commit}) {
    const $ = id => document.getElementById(id);
    const panel = $('celEditor'), overlay = $('onionCanvas'), ctx = overlay.getContext('2d');
    const history = [];
    const fileOrder = new Intl.Collator(undefined, {numeric: true});
    let previousShot = -1, view;

    function select(id, items, preferred) {
      const el = $(id);
      const selected = preferred ?? el.value;
      if (items.length !== el.options.length || items.some(([value, name], i) =>
        String(value) !== el.options[i].value || name !== el.options[i].text)) {
        el.replaceChildren(...items.map(([value, name]) => new Option(name, value)));
      }
      if (items.some(([value]) => String(value) === selected)) el.value = selected;
    }
    function status(text, error = false) {
      $('celStatus').textContent = text;
      $('celStatus').classList.toggle('error', error);
    }
    function update() {
      const state = read();
      panel.hidden = state.scene?.version !== 2;
      overlay.hidden = true;
      if (panel.hidden || !panel.open) return;
      const {shot, time} = AnimeEngine.shotAt(state.project, state.time);
      const index = state.project.shots.indexOf(shot);
      const {fps} = state.project;
      const frame = AnimeCels.frameAt(time, shot.length, fps);
      const total = AnimeCels.count(shot.length, fps);
      const chosen = index !== previousShot ? String(shot.cels.length - 1) : undefined;
      previousShot = index;
      select('celLayer', shot.cels.map((layer, i) => [i, layer.name]), chosen);
      const layer = $('celLayer').selectedIndex;
      const keys = shot.cels[layer]?.keys ?? [];
      const cursor = AnimeCels.indexAt(keys, frame);
      const active = keys[cursor];
      const files = [...state.assets.images.keys()].sort(fileOrder.compare);
      const assets = [...new Set([...files, ...keys.map(key => key.asset).filter(Boolean)])];
      select('celAsset', assets.map(name => [name, name]));
      view = {state, shot, index, layer, frame, total, keys, files};
      $('celInfo').textContent = (frame + 1) + ' / ' + total + ' кадров · ' + (active?.asset ?? 'пусто');
      const minute = Math.floor(state.project.duration / 60);
      $('episodeInfo').textContent = state.project.shots.length + ' пл. · ' + minute + ':' +
        (state.project.duration % 60).toFixed(1).padStart(4, '0');
      $('putCel').disabled = state.locked || layer < 0 || !assets.length;
      $('blankCel').disabled = state.locked || layer < 0;
      $('removeCel').disabled = state.locked || active?.frame !== frame;
      $('arrangeCels').disabled = state.locked || layer < 0 || !files.length;
      $('addCelLayer').disabled = state.locked || shot.cels.length >= 24;
      $('previousCel').disabled = state.locked || !keys.some(key => key.frame < frame);
      $('nextCel').disabled = state.locked || !keys.some(key => key.frame > frame);
      $('addShot').disabled = state.locked || state.project.shots.length >= 1000 || state.project.duration >= 1500;
      $('copyShot').disabled = state.locked || state.project.shots.length >= 1000 || state.project.duration + shot.length > 1500 + 1e-8;
      $('exportFrames').disabled = state.locked;
      $('undoCel').disabled = state.locked || !history.length;
      overlay.hidden = layer < 0 || !state.guides || $('onionToggle').getAttribute('aria-pressed') !== 'true';
      if (!overlay.hidden) AnimeEngine.renderOnion(ctx, state.project, state.time, layer, state.assets);
    }
    function change(edit, success, end = view.state.time) {
      if (read().locked) return;
      try {
        const before = read().scene;
        const copy = structuredClone(before);
        edit(copy, copy.shots[view.index]);
        commit(copy, end);
        history.push(before);
        if (history.length > 20) history.shift();
        update();
        status(success);
      } catch (error) { status(error.message, true); }
    }
    function place(drawings, hold) {
      const {frame, total, layer, keys} = view;
      const end = Math.min(total, frame + drawings.length * hold);
      const changes = drawings.map((asset, i) => ({frame: frame + i * hold, asset})).filter(key => key.frame < end);
      const after = keys[AnimeCels.indexAt(keys, end)];
      if (end < total && after?.frame !== end) changes.push({frame: end, asset: after?.asset ?? null});
      change((_, shot) => {
        shot.cels[layer].frames = [...keys.filter(key => key.frame < frame || key.frame >= end), ...changes].sort((a, b) => a.frame - b.frame);
      }, 'Рисунков на дорожке в этом интервале: ' + Math.min(drawings.length, Math.ceil((end - frame) / hold)) + '.');
    }
    $('celLayer').onchange = panel.ontoggle = update;
    $('celAsset').onchange = update;
    $('onionToggle').onclick = () => {
      $('onionToggle').setAttribute('aria-pressed', String($('onionToggle').getAttribute('aria-pressed') !== 'true'));
      update();
    };
    $('addCelLayer').onclick = () => {
      const index = view.shot.cels.length;
      change((_, shot) => {
        shot.cels ??= [];
        shot.cels.push({name: 'Рисунки ' + (index + 1), frames: []});
      }, 'Слой добавлен. Рисунок можно загрузить в ресурсы проекта.');
      if ($('celLayer').options[index]) $('celLayer').selectedIndex = index;
      update();
    };
    $('putCel').onclick = () => place([$('celAsset').value], +$('celHold').value);
    $('blankCel').onclick = () => place([null], +$('celHold').value);
    $('arrangeCels').onclick = () => place(view.files, +$('celHold').value);
    $('removeCel').onclick = () => change((_, shot) => {
      shot.cels[view.layer].frames = view.keys.filter(key => key.frame !== view.frame);
    }, 'Ключ рисунка удалён.');
    $('previousCel').onclick = () => seek(view.shot.start + view.keys.findLast(key => key.frame < view.frame).frame / view.state.project.fps);
    $('nextCel').onclick = () => seek(view.shot.start + view.keys.find(key => key.frame > view.frame).frame / view.state.project.fps);
    $('addShot').onclick = () => {
      const duration = $('newShotLength').valueAsNumber;
      if (!$('newShotLength').validity.valid || !Number.isFinite(duration)) return status('Укажите длительность от 0,1 до 120 секунд.', true);
      change(source => source.shots.push({name: 'План ' + (source.shots.length + 1), duration, background: 'solid',
        cels: [{name: 'Рисунки', frames: []}]}), 'План добавлен.', view.state.project.duration);
    };
    $('copyShot').onclick = () => change((source, shot) => {
      const copy = structuredClone(shot);
      copy.name = (view.shot.name.slice(0, 107) + ' · копия');
      source.shots.splice(view.index + 1, 0, copy);
    }, 'План дублирован.', view.shot.start + view.shot.length);
    $('undoCel').onclick = () => {
      if (read().locked || !history.length) return;
      try {
        commit(history.at(-1), view.state.time);
        history.pop();
        update();
        status('Правка рисунков или планов отменена.');
      } catch (error) { status(error.message, true); }
    };
    return {update, reset() { history.length = 0; previousShot = -1; status(''); }};
  }
  return {attach};
})();
