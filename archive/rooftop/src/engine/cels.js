/* Exposure sheets use shot-local, zero-based frame numbers. */
window.AnimeCels = (() => {
  'use strict';
  const count = (duration, fps) => Math.max(1, Math.ceil(duration * fps - 1e-8));
  const frameAt = (time, duration, fps) => Math.max(0, Math.min(count(duration, fps) - 1, Math.floor(time * fps + 1e-7)));

  function compile(raw, fps, duration, path, images, {list, object, number, id, fail}) {
    const limit = count(duration, fps);
    return list(raw, path, 24).map((input, i) => {
      const where = path + '[' + i + ']';
      const {name = 'Рисунки ' + (i + 1), frames = [], x = .5, y = .5, scale = 1,
        opacity = 1, front = true, space = 'world'} = object(input, where);
      if (typeof name !== 'string' || !name.trim() || name.length > 80) fail(where + '.name', 'нужно название до 80 символов');
      if (!['world', 'screen'].includes(space)) fail(where + '.space', 'world или screen');
      if (typeof front !== 'boolean') fail(where + '.front', 'true или false');
      const used = new Set();
      const keys = list(frames, where + '.frames', limit).map((input, j) => {
        const location = where + '.frames[' + j + ']';
        const {frame, asset} = object(input, location);
        if (!Number.isInteger(frame) || frame < 0 || frame >= limit || used.has(frame)) {
          fail(location + '.frame', 'нужен уникальный целый номер от 0 до ' + (limit - 1));
        }
        used.add(frame);
        if (asset !== null && !AnimeCelArt.has(asset)) images.add(id(asset, location + '.asset'));
        return {frame, asset};
      }).sort((a, b) => a.frame - b.frame);
      return {name, keys, front, space, x: number(x, -3, 3, where + '.x'), y: number(y, -3, 3, where + '.y'),
        scale: number(scale, .01, 8, where + '.scale'), opacity: number(opacity, 0, 1, where + '.opacity')};
    });
  }

  function indexAt(keys, frame) {
    let left = 0, right = keys.length;
    while (left < right) {
      const mid = (left + right) >> 1;
      if (keys[mid].frame <= frame) left = mid + 1;
      else right = mid;
    }
    return left - 1;
  }

  function draw(ctx, layer, key, w, h, assets) {
    if (!key) return;
    const {asset} = key;
    const image = asset && (assets.images.get(asset) ?? AnimeCelArt.image(asset));
    if (!image) return;
    const height = h * layer.scale, width = height * image.width / image.height;
    ctx.globalAlpha *= layer.opacity;
    ctx.drawImage(image, layer.x * w - width / 2, layer.y * h - height / 2, width, height);
  }

  function render(ctx, shot, frame, front, w, h, assets, placeWorld) {
    for (const layer of shot.cels) {
      if (layer.front !== front) continue;
      ctx.save();
      if (layer.space === 'world') placeWorld();
      draw(ctx, layer, layer.keys[indexAt(layer.keys, frame)], w, h, assets);
      ctx.restore();
    }
  }

  function onion(ctx, shot, frame, selected, w, h, assets, placeWorld) {
    ctx.clearRect(0, 0, w, h);
    const layer = shot.cels[selected];
    if (!layer) return;
    const index = indexAt(layer.keys, frame);
    const current = layer.keys[index];
    const neighbors = [-1, 1].map(direction => {
      let cursor = index + direction;
      while (current?.asset && layer.keys[cursor]?.asset === current.asset) cursor += direction;
      return layer.keys[cursor];
    });
    const filters = ['sepia(50%) hue-rotate(300deg)', 'sepia(60%) hue-rotate(125deg)'];
    neighbors.forEach((key, i) => {
      if (!key) return;
      ctx.save();
      if (layer.space === 'world') placeWorld();
      ctx.globalAlpha = i ? .28 : .34;
      ctx.filter = filters[i];
      draw(ctx, layer, key, w, h, assets);
      ctx.restore();
    });
  }
  return {compile, count, frameAt, indexAt, render, onion};
})();
