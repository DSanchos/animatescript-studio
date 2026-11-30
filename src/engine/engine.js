/* AnimeJSON V2 — compiler, pose sampler and Canvas 2D renderer. */
window.AnimeEngine = (() => {
  'use strict';
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const rad = n => n * Math.PI / 180;
  const curves = {
    linear: t => t, smooth: t => t * t * (3 - 2 * t),
    easeIn: t => t * t, easeOut: t => 1 - (1 - t) ** 2, step: () => 0
  };
  const cameraFields = {x: [0, -2, 2], y: [0, -2, 2], zoom: [1, .1, 8]};
  const actorFields = {
    x: [.5, -3, 3], y: [1, -3, 3], scale: [1, .01, 8],
    rotation: [0, -3600, 3600], opacity: [1, 0, 1], flip: [0, 0, 1]
  };
  const boneFields = {x: [0, -4000, 4000], y: [0, -4000, 4000], rotation: [0, -3600, 3600]};
  const targetFields = {x: [0, -8000, 8000], y: [0, -8000, 8000], weight: [1, 0, 1]};
  const faceFields = {blink: [0, 0, 1], mouth: [0, 0, 1], gaze: [0, -1, 1], smile: [0, -1, 1]};
  const fxFields = {vignette: [.22, 0, 1], petals: [0, 0, 1], warmth: [0, 0, 1]};
  const assetId = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,79}$/;
  const palette = /^#[0-9a-f]{6}$/i;
  const fail = (path, message) => { throw new Error(path + ' — ' + message); };
  function object(value, path) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'ожидается объект');
    return value;
  }
  function list(value, path, max, min = 0) {
    if (!Array.isArray(value) || value.length < min || value.length > max) {
      fail(path, 'ожидается массив из ' + min + '–' + max + ' элементов');
    }
    return value;
  }
  function number(value, lo, hi, path) {
    if (!Number.isFinite(value) || value < lo || value > hi) fail(path, 'число от ' + lo + ' до ' + hi);
    return value;
  }
  function id(value, path) {
    if (typeof value !== 'string' || !assetId.test(value)) fail(path, 'нужен идентификатор из латиницы, цифр, точки, дефиса или подчёркивания');
    return value;
  }
  function define(values, fields, path, base) {
    object(values, path);
    const result = {...base};
    for (const [key, value] of Object.entries(values)) {
      if (!Object.hasOwn(fields, key)) fail(path + '.' + key, 'неизвестное свойство');
      const [, lo, hi] = fields[key];
      result[key] = number(value, lo, hi, path + '.' + key);
    }
    return result;
  }
  function track(base, frames, fields, duration, path) {
    const initial = define(base, fields, path, Object.fromEntries(
      Object.entries(fields).map(([key, [value]]) => [key, value])
    ));
    const channels = Object.entries(initial).map(([key, value]) => [key, new Map([[0, {time: 0, value}]])]);
    const byKey = new Map(channels);
    list(frames, path + '.keys', 800).forEach((frame, index) => {
      const where = path + '.keys[' + index + ']';
      const {time, easing = 'linear', ...values} = object(frame, where);
      number(time, 0, duration, where + '.time');
      if (!Object.hasOwn(curves, easing)) fail(where + '.easing', 'linear, smooth, easeIn, easeOut или step');
      for (const [key, value] of Object.entries(define(values, fields, where))) {
        byKey.get(key).set(time, {time, value, easing: key === 'flip' ? 'step' : easing});
      }
    });
    const sorted = channels.map(([key, map]) => [key, [...map.values()].sort((a, b) => a.time - b.time)]);
    return time => {
      const result = {};
      for (const [key, keys] of sorted) {
        let left = 0;
        let right = keys.length;
        while (right - left > 1) {
          const middle = (right + left) >> 1;
          if (time < keys[middle].time) right = middle;
          else left = middle;
        }
        const previous = keys[left];
        const next = keys[right];
        result[key] = next ? previous.value + (next.value - previous.value) *
          curves[next.easing]((time - previous.time) / (next.time - previous.time)) : previous.value;
      }
      return result;
    };
  }
  function transform(parent, x, y, angle) {
    return {
      x: parent.x + x * parent.c - y * parent.s,
      y: parent.y + x * parent.s + y * parent.c,
      c: Math.cos(parent.angle + angle), s: Math.sin(parent.angle + angle),
      angle: parent.angle + angle
    };
  }
  const identity = {x: 0, y: 0, c: 1, s: 0, angle: 0};
  function pose(bones, sample, time) {
    const world = new Map();
    for (const bone of bones) {
      const offset = sample.get(bone.id)?.(time) ?? {x: 0, y: 0, rotation: 0};
      world.set(bone.id, transform(world.get(bone.parent) ?? identity,
        bone.x + offset.x, bone.y + offset.y, rad(bone.rotation + offset.rotation)));
    }
    return world;
  }
  function compileIK(input, rig, duration, path) {
    const used = new Set();
    const order = new Map(rig?.order.map((bone, i) => [bone.id, i]));
    return list(input, path, 16).map((raw, index) => {
      const where = path + '[' + index + ']';
      const {chain, target, keys = [], weight = 1, bend = 1} = object(raw, where);
      const [upper, lower, tip] = list(chain, where + '.chain', 3, 3).map(name => rig?.order[order.get(name)]);
      if (!upper || !lower || !tip || lower.parent !== upper.id || tip.parent !== lower.id) {
        fail(where + '.chain', 'нужны три последовательные кости рига');
      }
      if (Math.hypot(lower.x, lower.y) < 1e-6 || Math.hypot(tip.x, tip.y) < 1e-6) {
        fail(where + '.chain', 'оба звена цепи должны иметь длину');
      }
      if (used.has(upper.id) || used.has(lower.id)) fail(where + '.chain', 'две цепи управляют одним суставом');
      used.add(upper.id);
      used.add(lower.id);
      if (bend !== 1 && bend !== -1) fail(where + '.bend', 'значение 1 или -1');
      const {x, y} = object(target, where + '.target');
      number(x, -8000, 8000, where + '.target.x');
      number(y, -8000, 8000, where + '.target.y');
      return {
        upper: upper.id, lower: lower.id, tip: tip.id, bend,
        sample: track({x, y, weight}, keys, targetFields, duration, where)
      };
    });
  }
  function angleDifference(to, from) {
    const difference = to - from;
    return Math.atan2(Math.sin(difference), Math.cos(difference));
  }
  function actorPose(actor, time) {
    const {rig, bones, ik} = actor;
    if (!ik.length) return pose(rig.order, bones, time);

    const targets = new Map(ik.map(chain => [chain.upper, chain]));
    const locals = new Map(rig.order.map(bone => {
      const key = bones.get(bone.id)?.(time);
      return [bone.id, {x: bone.x + (key?.x ?? 0), y: bone.y + (key?.y ?? 0),
        angle: rad(bone.rotation + (key?.rotation ?? 0))}];
    }));
    const world = new Map();
    for (const bone of rig.order) {
      const parent = world.get(bone.parent) ?? identity;
      const local = locals.get(bone.id);
      const chain = targets.get(bone.id);
      if (chain) {
        const lower = locals.get(chain.lower);
        const tip = locals.get(chain.tip);
        const {x, y, weight} = chain.sample(time);
        const a = Math.hypot(lower.x, lower.y);
        const b = Math.hypot(tip.x, tip.y);
        if (weight && a > 1e-6 && b > 1e-6) {
          const joint = transform(parent, local.x, local.y, local.angle);
          const dx = x - joint.x, dy = y - joint.y;
          const distance = Math.hypot(dx, dy);
          const d = clamp(distance, Math.max(Math.abs(a - b), 1e-6), a + b);
          const upperAxis = Math.atan2(lower.y, lower.x);
          const lowerAxis = Math.atan2(tip.y, tip.x);
          const direction = distance > 1e-6 ? Math.atan2(dy, dx) : joint.angle + upperAxis;
          const shoulder = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
          const elbow = Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1));
          local.angle += weight * angleDifference(direction + chain.bend * shoulder - upperAxis, joint.angle);
          lower.angle += weight * angleDifference(upperAxis - chain.bend * elbow - lowerAxis, lower.angle);
        }
      }
      world.set(bone.id, transform(parent, local.x, local.y, local.angle));
    }
    return world;
  }
  function compileRig(input, path, images) {
    const {height = 480, bones, parts, colors = {}} = object(input, path);
    number(height, 1, 4000, path + '.height');
    object(colors, path + '.colors');
    for (const [key, color] of Object.entries(colors)) {
      if (typeof color !== 'string' || !palette.test(color)) fail(path + '.colors.' + key, 'цвет #RRGGBB');
    }
    const pending = new Map();
    for (const raw of list(bones, path + '.bones', 64, 1)) {
      const bone = object(raw, path + '.bones');
      const name = id(bone.id, path + '.bones.id');
      if (pending.has(name)) fail(path + '.bones', 'повтор кости ' + name);
      const where = path + '.bones.' + name;
      const {parent = null, x = 0, y = 0, rotation = 0} = bone;
      if (parent !== null) id(parent, where + '.parent');
      number(x, -4000, 4000, where + '.x');
      number(y, -4000, 4000, where + '.y');
      number(rotation, -3600, 3600, where + '.rotation');
      pending.set(name, {id: name, parent, x, y, rotation});
    }
    const order = [];
    const visiting = new Set();
    const done = new Set();
    function visit(name) {
      if (done.has(name)) return;
      const bone = pending.get(name);
      if (!bone || visiting.has(name)) fail(path + '.bones.' + name, 'неизвестная родительская кость или цикл');
      visiting.add(name);
      if (bone.parent !== null) visit(bone.parent);
      visiting.delete(name);
      done.add(name);
      order.push(bone);
    }
    pending.forEach((_, name) => visit(name));
    const bind = pose(order, new Map(), 0);
    const compiledParts = list(parts, path + '.parts', 100, 1).map((raw, index) => {
      const where = path + '.parts[' + index + ']';
      const part = object(raw, where);
      const modes = ['mesh', 'art', 'asset', 'frames'].filter(mode => Object.hasOwn(part, mode));
      if (modes.length !== 1) fail(where, 'укажите один источник — mesh, art, asset или frames');
      if (Object.hasOwn(part, 'mesh')) return {mesh: compileMesh(part.mesh, bind, where + '.mesh', images)};
      if (!bind.has(part.bone)) fail(where + '.bone', 'неизвестная кость');
      if (Object.hasOwn(part, 'art')) {
        if (!AnimeArt.has(part.art)) fail(where + '.art', 'неизвестный встроенный рисунок');
        return {bone: part.bone, art: part.art};
      }
      const sprites = Object.hasOwn(part, 'frames')
        ? list(part.frames, where + '.frames', 240, 1).map(name => id(name, where + '.frames'))
        : [id(part.asset, where + '.asset')];
      sprites.forEach(name => images.add(name));
      return {
        bone: part.bone, sprites, fps: number(part.fps ?? 12, 1, 60, where + '.fps'),
        x: number(part.x ?? 0, -4000, 4000, where + '.x'),
        y: number(part.y ?? 0, -4000, 4000, where + '.y'),
        width: number(part.width, .1, 4000, where + '.width'),
        height: number(part.height, .1, 4000, where + '.height')
      };
    });
    return {height, order, bind, parts: compiledParts, colors};
  }
  function compileMesh(input, bind, path, images) {
    const {asset, vertices, triangles} = object(input, path);
    const name = asset === '@scarf' ? asset : id(asset, path + '.asset');
    if (name !== '@scarf') images.add(name);
    const points = list(vertices, path + '.vertices', 360, 3).map((raw, index) => {
      const where = path + '.vertices[' + index + ']';
      const [x, y, u, v, weights] = list(raw, where, 5, 5);
      number(x, -4000, 4000, where + '.x');
      number(y, -4000, 4000, where + '.y');
      number(u, 0, 1, where + '.u');
      number(v, 0, 1, where + '.v');
      let sum = 0;
      const influences = Object.entries(object(weights, where + '.weights')).map(([bone, value]) => {
        if (!bind.has(bone)) fail(where + '.weights', 'неизвестная кость ' + bone);
        sum += number(value, 0, 1, where + '.weights.' + bone);
        const matrix = bind.get(bone);
        const dx = x - matrix.x, dy = y - matrix.y;
        return {bone, weight: value, x: dx * matrix.c + dy * matrix.s, y: -dx * matrix.s + dy * matrix.c};
      });
      if (sum <= 0) fail(where + '.weights', 'сумма весов должна быть больше нуля');
      influences.forEach(item => { item.weight /= sum; });
      return {u, v, influences};
    });
    const faces = list(triangles, path + '.triangles', 700, 1).map((raw, index) => {
      const where = path + '.triangles[' + index + ']';
      const face = list(raw, where, 3, 3);
      if (face.some(i => !Number.isInteger(i) || !points[i])) fail(where, 'неверный индекс вершины');
      const [a, b, c] = face.map(i => points[i]);
      if (Math.abs((b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v)) < 1e-8) {
        fail(where, 'вырожденный треугольник текстуры');
      }
      return face.slice();
    });
    return {name, points, faces};
  }
  function compile(source) {
    object(source, 'Сценарий');
    if (source.version !== 2) fail('version', 'для этого компилятора нужна версия 2');
    const resolution = list(source.resolution, 'resolution', 2, 2).map(value => {
      if (!Number.isInteger(value)) fail('resolution', 'ширина и высота должны быть целыми числами');
      return number(value, 64, 1920, 'resolution');
    });
    const fps = source.fps;
    if (![12, 15, 24, 25, 30, 60].includes(fps)) fail('fps', '12, 15, 24, 25, 30 или 60');
    const images = new Set();
    const audio = new Set();
    const rigs = new Map(Object.entries(object(source.rigs ?? {}, 'rigs')).map(([name, rig]) =>
      [id(name, 'rigs'), compileRig(rig, 'rigs.' + name, images)]));
    let duration = 0;
    const shots = list(source.shots, 'shots', 100, 1).map((value, index) => {
      const path = 'shots[' + index + ']';
      const shot = object(value, path);
      const length = number(shot.duration, .1, 120, path + '.duration');
      const start = duration;
      duration += length;
      const background = shot.background ?? 'station';
      if (!['station', 'uploaded', 'solid'].includes(background)) fail(path + '.background', 'station, uploaded или solid');
      const name = shot.name ?? 'План ' + (index + 1);
      if (typeof name !== 'string' || name.length > 120) fail(path + '.name', 'нужен текст до 120 символов');
      const fadeIn = number(shot.fadeIn ?? 0, 0, length, path + '.fadeIn');
      const fadeOut = number(shot.fadeOut ?? 0, 0, length, path + '.fadeOut');
      const layers = list(shot.layers ?? [], path + '.layers', 16).map((raw, i) => {
        const where = path + '.layers[' + i + ']';
        const layer = object(raw, where);
        const asset = id(layer.asset, where + '.asset');
        images.add(asset);
        return {asset, front: layer.front === true, parallax: number(layer.parallax ?? 1, 0, 2, where + '.parallax'),
          opacity: number(layer.opacity ?? 1, 0, 1, where + '.opacity')};
      });
      const actors = list(shot.actors ?? [], path + '.actors', 16).map((value, i) => {
        const where = path + '.actors[' + i + ']';
        const actor = object(value, where);
        const rig = rigs.get(actor.rig);
        if (!rig && actor.rig !== '@sprite') fail(where + '.rig', 'неизвестный риг');
        const bones = new Map(Object.entries(object(actor.bones ?? {}, where + '.bones')).map(([bone, frames]) => {
          if (!rig?.bind.has(bone)) fail(where + '.bones.' + bone, 'неизвестная кость');
          return [bone, track({}, frames, boneFields, length, where + '.bones.' + bone)];
        }));
        const ik = compileIK(actor.ik ?? [], rig, length, where + '.ik');
        return {rig, bones, ik, motion: track(actor.base ?? {}, actor.keys ?? [], actorFields, length, where),
          face: track({}, actor.face ?? [], faceFields, length, where + '.face')};
      });
      const subtitles = list(shot.subtitles ?? [], path + '.subtitles', 200).map((raw, i) => {
        const where = path + '.subtitles[' + i + ']';
        const {start, end, text} = object(raw, where);
        number(start, 0, length, where + '.start');
        number(end, start, length, where + '.end');
        if (typeof text !== 'string' || !text.trim() || text.length > 500) fail(where + '.text', 'нужен текст до 500 символов');
        return {start, end, text};
      });
      const cues = list(shot.audio ?? [], path + '.audio', 32).map((raw, i) => {
        const where = path + '.audio[' + i + ']';
        const cue = object(raw, where);
        const asset = id(cue.asset, where + '.asset');
        audio.add(asset);
        const from = number(cue.start ?? 0, 0, length, where + '.start');
        const until = number(cue.end ?? length, from, length, where + '.end');
        return {asset, start: start + from, end: start + until,
          offset: number(cue.offset ?? 0, 0, 3600, where + '.offset'),
          gain: number(cue.volume ?? 1, 0, 2, where + '.volume')};
      });
      return {name, background, start, length, fadeIn, fadeOut, layers, actors, subtitles, cues,
        camera: track(shot.camera ?? {}, shot.cameraKeys ?? [], cameraFields, length, path + '.camera'),
        effects: track(shot.effects ?? {}, shot.effectKeys ?? [], fxFields, length, path + '.effects')};
    });
    if (duration > 600) fail('shots', 'общая длительность до 600 секунд');
    return {resolution, fps, duration, images, audio, shots};
  }
  function skin(mesh, world) {
    return mesh.points.map(point => {
      let x = 0, y = 0;
      for (const influence of point.influences) {
        const m = world.get(influence.bone);
        x += (m.x + m.c * influence.x - m.s * influence.y) * influence.weight;
        y += (m.y + m.s * influence.x + m.c * influence.y) * influence.weight;
      }
      return {x, y, u: point.u, v: point.v};
    });
  }
  function textureTriangle(ctx, image, [a, b, c]) {
    const u0 = a.u * image.width, v0 = a.v * image.height;
    const u1 = b.u * image.width - u0, v1 = b.v * image.height - v0;
    const u2 = c.u * image.width - u0, v2 = c.v * image.height - v0;
    const det = u1 * v2 - u2 * v1;
    const xx = ((b.x - a.x) * v2 - (c.x - a.x) * v1) / det;
    const xy = ((b.y - a.y) * v2 - (c.y - a.y) * v1) / det;
    const yx = ((c.x - a.x) * u1 - (b.x - a.x) * u2) / det;
    const yy = ((c.y - a.y) * u1 - (b.y - a.y) * u2) / det;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.closePath();
    ctx.clip();
    ctx.transform(xx, xy, yx, yy, a.x - xx * u0 - yx * v0, a.y - xy * u0 - yy * v0);
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  }
  function cover(ctx, image, w, h, zoom = 1, x = 0, y = 0) {
    const scale = zoom * Math.max(w / image.width, h / image.height);
    ctx.drawImage(image, (w - image.width * scale) / 2 + x, (h - image.height * scale) / 2 + y,
      image.width * scale, image.height * scale);
  }
  function placeActor(ctx, state, width, height) {
    ctx.translate(state.x * width, state.y * height);
    ctx.rotate(rad(state.rotation));
    ctx.scale(state.flip >= .5 ? -1 : 1, 1);
  }
  function drawActor(ctx, actor, time, width, height, assets) {
    const state = actor.motion(time);
    if (!state.opacity) return;
    ctx.save();
    placeActor(ctx, state, width, height);
    ctx.globalAlpha *= state.opacity;
    const rig = actor.rig;
    const size = height * state.scale;
    if (!rig) {
      const image = assets.character;
      if (image) {
        const w = image.width / image.height * size;
        ctx.drawImage(image, -w / 2, -size, w, size);
      }
      ctx.restore();
      return;
    }
    ctx.scale(size / rig.height, size / rig.height);
    const world = actorPose(actor, time);
    const face = actor.face(time);
    for (const part of rig.parts) {
      if (part.mesh) {
        const mesh = part.mesh;
        const image = mesh.name === '@scarf' ? AnimeArt.scarf(rig.colors) : assets.images.get(mesh.name);
        if (image) {
          const points = skin(mesh, world);
          mesh.faces.forEach(triangle => textureTriangle(ctx, image, triangle.map(i => points[i])));
        }
        continue;
      }
      const bone = world.get(part.bone);
      ctx.save();
      ctx.translate(bone.x, bone.y);
      ctx.rotate(bone.angle);
      if (part.art) AnimeArt.draw(ctx, part.art, rig.colors, face);
      else {
        const index = Math.floor((time + 1e-8) * part.fps) % part.sprites.length;
        const image = assets.images.get(part.sprites[index]);
        if (image) ctx.drawImage(image, part.x, part.y, part.width, part.height);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function shotAt(project, elapsed) {
    const time = clamp(elapsed, 0, project.duration);
    let left = 0, right = project.shots.length;
    while (right - left > 1) {
      const mid = (left + right) >> 1;
      if (project.shots[mid].start <= time) left = mid;
      else right = mid;
    }
    const shot = project.shots[left];
    return {shot, time: clamp(time - shot.start, 0, shot.length)};
  }
  function placeCamera(ctx, cam, w, h) {
    ctx.translate(w * (.5 + cam.x), h * (.5 + cam.y));
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-w / 2, -h / 2);
  }
  function renderSkeleton(ctx, project, elapsed) {
    const [w, h] = project.resolution;
    const {shot, time} = shotAt(project, elapsed);
    const cam = shot.camera(time);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    placeCamera(ctx, cam, w, h);
    for (const actor of shot.actors) {
      const {rig} = actor;
      const state = actor.motion(time);
      if (!rig || !state.opacity) continue;
      const scale = h * state.scale / rig.height;
      const unit = Math.max(1, h / 360) / (scale * cam.zoom);
      const world = actorPose(actor, time);
      ctx.save();
      placeActor(ctx, state, w, h);
      ctx.scale(scale, scale);
      ctx.lineWidth = unit;
      ctx.strokeStyle = '#9ff9e4';
      ctx.fillStyle = '#d5fff5';
      for (const bone of rig.order) {
        const point = world.get(bone.id);
        const parent = world.get(bone.parent);
        ctx.beginPath();
        if (parent) {
          ctx.moveTo(parent.x, parent.y);
          ctx.lineTo(point.x, point.y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(point.x, point.y, 1.55 * unit, 0, 2 * Math.PI);
        ctx.fill();
      }
      for (const chain of actor.ik) {
        const {x, y, weight} = chain.sample(time);
        if (!weight) continue;
        const tip = world.get(chain.tip);
        ctx.strokeStyle = '#ffc56e';
        ctx.setLineDash([3 * unit, 2 * unit]);
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeRect(x - 3.5 * unit, y - 3.5 * unit, 7 * unit, 7 * unit);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function render(ctx, project, elapsed, assets) {
    const [w, h] = project.resolution;
    const {shot, time} = shotAt(project, elapsed);
    const cam = shot.camera(time);
    const fx = shot.effects(time);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#171b30';
    ctx.fillRect(0, 0, w, h);
    if (shot.background === 'station') AnimeArt.station(ctx, w, h, cam);
    if (shot.background === 'uploaded' && assets.background) {
      cover(ctx, assets.background, w, h, Math.max(1, cam.zoom), cam.x * w * .7, cam.y * h * .7);
    }
    function layers(front) {
      for (const layer of shot.layers) {
        const image = assets.images.get(layer.asset);
        if (layer.front !== front || !image) continue;
        ctx.globalAlpha = layer.opacity;
        cover(ctx, image, w, h, Math.max(.1, 1 + (cam.zoom - 1) * layer.parallax),
          cam.x * w * layer.parallax, cam.y * h * layer.parallax);
      }
      ctx.globalAlpha = 1;
    }
    layers(false);
    ctx.save();
    placeCamera(ctx, cam, w, h);
    shot.actors.forEach(actor => drawActor(ctx, actor, time, w, h, assets));
    ctx.restore();
    layers(true);
    AnimeArt.atmosphere(ctx, w, h, elapsed, fx);
    const subtitle = shot.subtitles.find(item => time >= item.start && time < item.end);
    if (subtitle) drawSubtitle(ctx, subtitle.text, w, h);
    const dark = Math.max(shot.fadeIn ? 1 - time / shot.fadeIn : 0,
      shot.fadeOut ? 1 - (shot.length - time) / shot.fadeOut : 0);
    if (dark > 0) {
      ctx.fillStyle = 'rgba(10, 12, 24, ' + dark + ')';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }
  function drawSubtitle(ctx, text, w, h) {
    ctx.font = '600 ' + Math.round(h * .039) + 'px system-ui';
    ctx.textAlign = 'center';
    const lines = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of paragraph.trim().split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > w * .81) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    const visible = lines.slice(0, 4);
    ctx.lineJoin = 'round';
    ctx.lineWidth = h * .008;
    ctx.strokeStyle = '#161322';
    ctx.fillStyle = '#fff8ed';
    visible.forEach((line, i) => {
      const y = h * (.925 - (visible.length - 1 - i) * .047);
      ctx.strokeText(line, w / 2, y, w * .86);
      ctx.fillText(line, w / 2, y, w * .86);
    });
  }
  const editFields = {actor: actorFields, bone: boneFields, face: faceFields,
    camera: cameraFields, effects: fxFields, ik: targetFields};
  return {compile, render, renderSkeleton, shotAt, pose, actorPose, skin, editFields};
})();
