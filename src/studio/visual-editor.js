/* Direct manipulation and motion presets for AnimeJSON V2. */
window.AnimeVisualEditor = (() => {
  'use strict';
  const labels = {
    actor: {x: 'Позиция X', y: 'Позиция Y', scale: 'Масштаб', rotation: 'Поворот, °', opacity: 'Прозрачность', flip: 'Отражение (0/1)'},
    bone: {x: 'Смещение X', y: 'Смещение Y', rotation: 'Поворот, °'},
    face: {blink: 'Моргание', mouth: 'Рот', gaze: 'Взгляд', smile: 'Улыбка'},
    ik: {x: 'Цель X', y: 'Цель Y', weight: 'Влияние'},
    camera: {x: 'Сдвиг X', y: 'Сдвиг Y', zoom: 'Приближение'},
    effects: {vignette: 'Виньетка', petals: 'Лепестки', warmth: 'Тёплый свет'}
  };
  const easings = ['linear', 'smooth', 'easeIn', 'easeOut', 'step'];
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  const round = value => Math.round(value * 1e6) / 1e6;
  const sameTime = (a, b) => Math.abs(a - b) < .00051;
  const actorMode = mode => mode !== 'camera' && mode !== 'effects';
  const arm = (value, angle) => ({
    x: value.x * Math.cos(angle) - value.y * Math.sin(angle),
    y: value.x * Math.sin(angle) + value.y * Math.cos(angle)
  });

  function framesFor(shot, view, create = false) {
    const holder = actorMode(view.mode) ? shot.actors[view.actorIndex] : shot;
    const key = {actor: 'keys', face: 'face', camera: 'cameraKeys', effects: 'effectKeys'}[view.mode];
    if (key) return create ? holder[key] ??= [] : holder[key] ?? [];
    if (view.mode === 'ik') {
      const chain = holder.ik[view.part];
      return create ? chain.keys ??= [] : chain.keys ?? [];
    }
    if (create) {
      holder.bones ??= {};
      if (!Object.hasOwn(holder.bones, view.part)) {
        holder.bones = {...holder.bones, [view.part]: []};
      }
      return holder.bones[view.part];
    }
    return Object.hasOwn(holder.bones ?? {}, view.part) ? holder.bones[view.part] : [];
  }

  function sample(view, time) {
    const {shot, actor, mode, part} = view;
    const sampler = mode === 'actor' ? actor.motion : mode === 'bone' ? actor.bones.get(part)
      : mode === 'face' ? actor.face : mode === 'ik' ? actor.ik[part].sample
      : mode === 'camera' ? shot.camera : shot.effects;
    return sampler?.(time) ?? Object.fromEntries(Object.entries(AnimeEngine.editFields[mode])
      .map(([key, [initial]]) => [key, initial]));
  }
  function availableChains(actor) {
    if (!actor?.rig || actor.ik.length >= 16) return [];
    const bones = new Map(actor.rig.order.map(bone => [bone.id, bone]));
    const used = new Set(actor.ik.flatMap(chain => [chain.upper, chain.lower]));
    return actor.rig.order.flatMap(tip => {
      const lower = bones.get(tip.parent);
      const upper = bones.get(lower?.parent);
      if (!upper || used.has(upper.id) || used.has(lower.id) ||
          Math.hypot(lower.x, lower.y) < 1e-6 || Math.hypot(tip.x, tip.y) < 1e-6) return [];
      return [[upper.id, lower.id, tip.id]];
    }).sort((a, b) => Number(/hand|foot/i.test(b[2])) - Number(/hand|foot/i.test(a[2])));
  }

  function writeKey(frames, key) {
    const matching = frames.filter(frame => frame.time === key.time);
    const saved = Object.assign({}, ...matching, key);
    frames.splice(0, frames.length, ...frames.filter(frame => frame.time !== key.time), saved);
    frames.sort((first, second) => first.time - second.time);
  }

  const motions = {
    entrance: {mode: 'actor', keys: ['x', 'opacity'], phases: [[0, {x: -.17, opacity: 'zero'}], [1, {x: 0, opacity: 0}]]},
    breath: {mode: 'actor', keys: ['scale', 'y'], phases: [[0, {scale: 0, y: 0}], [.5, {scale: .018, y: -.004}], [1, {scale: 0, y: 0}]]},
    sway: {mode: 'actor', keys: ['rotation'], phases: [[0, {rotation: 0}], [.27, {rotation: 5}], [.72, {rotation: -5}], [1, {rotation: 0}]]},
    blink: {mode: 'face', keys: ['blink'], phases: [[0, {blink: 0}], [.45, {blink: 'max'}], [1, {blink: 0}]]},
    push: {mode: 'camera', keys: ['zoom'], phases: [[0, {zoom: 0}], [1, {zoom: .32}]]}
  };

  function attach({read, commit, seek}) {
    const $ = id => document.getElementById(id);
    const panel = $('visualEditor');
    const canvas = $('stage');
    const handle = $('positionHandle');
    handle.tabIndex = -1;
    const fields = new Map();
    const undo = [], redo = [];
    let fieldMode, lastScene, lastView, lastTime, view, drag;

    function options(select, items) {
      if (select.options.length === items.length && items.every(([value, label], i) =>
        select.options[i].value === String(value) && select.options[i].text === label)) return;
      const old = select.value;
      select.replaceChildren(...items.map(([value, label]) => new Option(label, value)));
      if (items.some(([value]) => String(value) === old)) select.value = old;
    }
    function message(text, error = false) {
      $('toolStatus').textContent = text;
      $('toolStatus').classList.toggle('error', error);
    }
    function update(force = false) {
      const state = read();
      panel.hidden = state.scene?.version !== 2;
      $('toolsToggle').hidden = panel.hidden;
      $('toolsToggle').setAttribute('aria-expanded', String(!panel.hidden && panel.open));
      if (panel.hidden || !panel.open) {
        handle.hidden = true;
        view = null;
        return;
      }
      const {shot, time} = AnimeEngine.shotAt(state.project, state.time);
      const index = state.project.shots.indexOf(shot);
      const raw = state.scene.shots[index];
      options($('editActor'), shot.actors.map((_, i) => [i, (i + 1) + ' · ' + raw.actors[i].rig]));
      const actorIndex = $('editActor').selectedIndex;
      const actor = shot.actors[actorIndex];
      const hasFace = actor?.rig?.parts.some(part => part.art === 'head');
      for (const option of $('editMode').options) {
        option.disabled = {actor: !actor, bone: !actor?.rig, face: !hasFace, ik: !actor?.ik.length}[option.value] ?? false;
      }
      if ($('editMode').selectedOptions[0].disabled) $('editMode').value = 'camera';
      const mode = $('editMode').value;
      $('editActorLabel').hidden = !actor;
      $('editPartLabel').hidden = mode !== 'bone' && mode !== 'ik';
      $('editPartTitle').textContent = mode === 'ik' ? 'Конечность' : 'Кость';
      if (mode === 'bone') options($('editPart'), actor.rig.order.map(item => [item.id, item.id]));
      if (mode === 'ik') options($('editPart'), actor.ik.map((chain, i) => [i, chain.tip]));
      const part = mode === 'bone' || mode === 'ik' ? $('editPart').value : '';
      view = {mode, part, actorIndex, actor, index, shot, time};
      const frames = framesFor(raw, view);
      const times = [...new Set(frames.map(item => item.time))].sort((a, b) => a - b);
      const active = [...frames].reverse().find(item => sameTime(item.time, time));
      const before = times.findLast(t => t < time && !sameTime(t, time));
      const after = times.find(t => t > time && !sameTime(t, time));
      Object.assign(view, {active, before, after});
      const signature = [index, actorIndex, mode, part].join('/');
      if (mode !== fieldMode) {
        fieldMode = mode;
        fields.clear();
        $('editFields').replaceChildren(...Object.entries(labels[mode]).map(([key, title]) => {
          const label = document.createElement('label');
          const input = document.createElement('input');
          const [, min, max] = AnimeEngine.editFields[mode][key];
          input.type = 'number';
          input.step = key === 'flip' ? '1' : 'any';
          input.min = min;
          input.max = max;
          input.id = 'pose-' + key;
          fields.set(key, input);
          label.append(title, input);
          return label;
        }));
      }
      if (!drag && (force || state.scene !== lastScene || signature !== lastView || time !== lastTime)) {
        const values = sample(view, time);
        fields.forEach((input, key) => { input.value = round(values[key]); });
        $('editEasing').value = active?.easing ?? 'smooth';
        lastScene = state.scene;
        lastView = signature;
        lastTime = time;
      }
      const locked = state.locked || !!drag;
      const chains = availableChains(actor);
      $('newTarget').hidden = !chains.length;
      options($('targetChain'), chains.map((chain, i) => [i, chain.join(' · ')]));
      $('targetChain').disabled = $('createTarget').disabled = locked;
      fields.forEach(input => { input.disabled = locked; });
      for (const id of ['editActor', 'editMode', 'editPart', 'editEasing', 'editKey', 'motionPreset', 'motionLength']) {
        $(id).disabled = locked;
      }
      $('editDelete').disabled = locked || !active;
      $('previousKey').disabled = locked || before === undefined;
      $('nextKey').disabled = locked || after === undefined;
      $('editUndo').disabled = locked || !undo.length;
      $('editRedo').disabled = locked || !redo.length;
      $('editKeyInfo').textContent = time.toFixed(2) + ' с · ' + (active ? 'ключ' : times.length + ' кл.');
      for (const option of $('motionPreset').options) {
        option.disabled = option.value === 'blink' ? !hasFace : option.value !== 'push' && !actor;
      }
      if ($('motionPreset').selectedOptions[0].disabled) $('motionPreset').value = 'push';
      $('addMotion').disabled = locked || shot.length - time < .01;
      placeHandle(state);
    }

    function change(mutation, status) {
      const state = read();
      if (!view || state.locked) return;
      try {
        const next = structuredClone(state.scene);
        mutation(next.shots[view.index]);
        commit(next);
        undo.push(state.scene);
        if (undo.length > 30) undo.shift();
        redo.length = 0;
        message(status);
        update(true);
      } catch (error) { message(error.message, true); }
    }
    function write() {
      const values = Object.fromEntries([...fields].map(([name, input]) => [name, input.valueAsNumber]));
      if (![...fields.values()].every(input => Number.isFinite(input.valueAsNumber) && input.validity.valid)) {
        message('Проверьте числа и допустимые диапазоны полей.', true);
        return;
      }
      const time = view.active?.time ?? clamp(round(view.time), 0, view.shot.length);
      const easing = $('editEasing').value;
      if (!easings.includes(easing)) return;
      change(shot => writeKey(framesFor(shot, view, true), {time, ...values, easing}), 'Ключ записан.');
    }
    function addMotion() {
      const motion = motions[$('motionPreset').value];
      const start = view.time;
      const duration = $('motionLength').valueAsNumber;
      if (!Number.isFinite(duration) || duration < .01 || duration > 120) {
        message('Введите длительность от 0,01 до 120 секунд.', true);
        return;
      }
      const end = Math.min(view.shot.length, start + duration);
      const target = {...view, mode: motion.mode};
      change(shot => {
        const frames = framesFor(shot, target, true);
        for (const item of frames) {
          if (item.time < start || item.time > end) continue;
          motion.keys.forEach(key => { delete item[key]; });
        }
        const remaining = frames.filter(item => Object.keys(item).some(key => key !== 'time' && key !== 'easing'));
        frames.splice(0, frames.length, ...remaining);
        for (const [phase, values] of motion.phases) {
          const time = phase === 1 ? end : start + (end - start) * phase;
          const base = sample(target, time);
          const changes = Object.fromEntries(Object.entries(values).map(([key, delta]) => {
            const [, lo, hi] = AnimeEngine.editFields[target.mode][key];
            const value = delta === 'zero' ? 0 : delta === 'max' ? hi : base[key] + delta;
            return [key, clamp(round(value), lo, hi)];
          }));
          const existing = frames.findLast(key => key.time === time);
          const easing = existing ? existing.easing ?? 'linear' : 'smooth';
          writeKey(frames, {time, ...changes, easing});
        }
      }, end - start < duration - .00001 ? 'Движение добавлено до конца плана.' : 'Движение добавлено.');
    }

    function restore(from, to) {
      if (!from.length || read().locked) return;
      const next = from.at(-1);
      const previous = read().scene;
      commit(next);
      from.pop();
      to.push(previous);
      message(from === undo ? 'Правка отменена.' : 'Правка восстановлена.');
      update(true);
    }

    function coordinateSpace() {
      const rect = canvas.getBoundingClientRect();
      const cam = view.shot.camera(view.time);
      const actor = view.actor.motion(view.time);
      const dimensions = {x: canvas.width, y: canvas.height};
      const scale = canvas.height * actor.scale / (view.actor.rig?.height ?? canvas.height);
      const turn = actor.rotation * Math.PI / 180;
      const flip = actor.flip >= .5 ? -1 : 1;
      function axis(value, key, inverse) {
        const size = dimensions[key], length = key === 'x' ? rect.width : rect.height;
        const origin = size * (.5 + cam[key]);
        return inverse ? (value / length * size - origin) / cam.zoom + size / 2
          : ((value - size / 2) * cam.zoom + origin) * length / size;
      }
      return {
        rect,
        toPixels(point) {
          const offset = view.mode === 'ik' ? arm({x: point.x * scale * flip, y: point.y * scale}, turn) : null;
          return offset ? {x: axis(actor.x * dimensions.x + offset.x, 'x'), y: axis(actor.y * dimensions.y + offset.y, 'y')}
            : {x: axis(point.x * dimensions.x, 'x'), y: axis(point.y * dimensions.y, 'y')};
        },
        toValues(x, y) {
          const world = {x: axis(x, 'x', true), y: axis(y, 'y', true)};
          if (view.mode === 'actor') return {x: world.x / dimensions.x, y: world.y / dimensions.y};
          const local = arm({x: world.x - actor.x * dimensions.x, y: world.y - actor.y * dimensions.y}, -turn);
          return {x: local.x / scale * flip, y: local.y / scale};
        }
      };
    }
    function placeHandle(state) {
      if (!view || state.locked || !['actor', 'ik'].includes(view.mode)) {
        handle.hidden = true;
        return;
      }
      const space = coordinateSpace();
      const point = space.toPixels({x: fields.get('x').valueAsNumber, y: fields.get('y').valueAsNumber});
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y) ||
          (!drag && (point.x < 0 || point.y < 0 || point.x > space.rect.width || point.y > space.rect.height))) {
        handle.hidden = true;
        return;
      }
      const screen = canvas.parentElement;
      const origin = screen.getBoundingClientRect();
      handle.style.left = space.rect.left - origin.left - screen.clientLeft + clamp(point.x, 0, space.rect.width) + 'px';
      handle.style.top = space.rect.top - origin.top - screen.clientTop + clamp(point.y, 0, space.rect.height) + 'px';
      handle.hidden = false;
    }
    handle.onpointerdown = event => {
      if (event.button !== 0 || read().locked || drag) return;
      const box = handle.getBoundingClientRect();
      drag = {id: event.pointerId, x: event.clientX - box.left - box.width / 2,
        y: event.clientY - box.top - box.height / 2};
      handle.setPointerCapture(event.pointerId);
      event.preventDefault();
    };
    handle.onpointermove = event => {
      if (event.pointerId !== drag?.id || !view) return;
      const space = coordinateSpace();
      const values = space.toValues(event.clientX - space.rect.left - drag.x, event.clientY - space.rect.top - drag.y);
      for (const key of ['x', 'y']) {
        const [, min, max] = AnimeEngine.editFields[view.mode][key];
        fields.get(key).value = clamp(round(values[key]), min, max);
      }
      if (view.mode === 'ik' && !fields.get('weight').valueAsNumber) fields.get('weight').value = 1;
      drag.moved = true;
      placeHandle(read());
    };
    handle.onpointerup = event => {
      if (event.pointerId !== drag?.id) return;
      const {moved} = drag;
      drag = null;
      if (moved) write();
    };
    function cancelDrag() {
      if (drag) { drag = null; update(true); }
    }
    handle.onpointercancel = handle.onlostpointercapture = cancelDrag;
    new ResizeObserver(() => placeHandle(read())).observe(canvas);
    panel.ontoggle = () => update(true);
    $('toolsToggle').onclick = () => {
      panel.open = !panel.open;
      update(true);
      if (panel.open) panel.scrollIntoView({block: 'nearest'});
    };
    for (const id of ['editActor', 'editMode', 'editPart']) $(id).onchange = () => update(true);
    $('editFields').oninput = () => placeHandle(read());
    $('editKey').onclick = write;
    $('editDelete').onclick = () => change(shot => {
      const frames = framesFor(shot, view);
      const rest = frames.filter(key => key.time !== view.active.time);
      frames.splice(0, frames.length, ...rest);
    }, 'Ключ удалён.');
    $('previousKey').onclick = () => seek(view.shot.start + view.before);
    $('nextKey').onclick = () => seek(view.shot.start + view.after);
    $('addMotion').onclick = addMotion;
    $('createTarget').onclick = () => {
      const chain = availableChains(view.actor)[$('targetChain').selectedIndex];
      if (!chain) return;
      const pose = AnimeEngine.actorPose(view.actor, view.time);
      const [upper, elbow, tip] = chain.map(name => pose.get(name));
      const bend = (tip.x - upper.x) * (elbow.y - upper.y) - (tip.y - upper.y) * (elbow.x - upper.x);
      const index = view.actor.ik.length;
      change(shot => {
        const actor = shot.actors[view.actorIndex];
        actor.ik ??= [];
        actor.ik.push({chain, target: {x: clamp(round(tip.x), -8000, 8000), y: clamp(round(tip.y), -8000, 8000)},
          bend: bend < 0 ? -1 : 1, weight: 0, keys: [{time: view.time, weight: 1, easing: 'step'}]});
      }, 'Цель создана. Перетащите её на сцене.');
      if (view.actor.ik.length > index) {
        $('editMode').value = 'ik';
        update(true);
        $('editPart').value = String(index);
        update(true);
      }
    };
    $('editUndo').onclick = () => restore(undo, redo);
    $('editRedo').onclick = () => restore(redo, undo);
    return {
      update,
      reset() {
        undo.length = redo.length = 0;
        lastScene = null;
        drag = null;
        message('');
      }
    };
  }
  return {attach};
})();
