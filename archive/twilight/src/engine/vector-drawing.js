/* Each exposure can carry a complete ordered drawing in its own coordinate space. */
window.AnimeVectorDrawing = (() => {
  'use strict';
  const paths = new Map();
  const hex = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;
  const pathChars = /^[MmZzLlHhVvCcSsQqTtAa0-9Ee.,+\-\s]+$/;

  function compile(drawing, where, tools) {
    const {object, number, list, fail} = tools;
    const {size, commands} = object(drawing, where);
    list(size, where + '.size', 2, 2).forEach((value, i) => number(value, 1, 16000, where + '.size[' + i + ']'));
    function checkPath(path, at) {
      if (typeof path !== 'string' || path.length > 4000000 || !pathChars.test(path) || !/^\s*[Mm]/.test(path)) {
        fail(at, 'ожидается строка с координатами контура, начинающаяся с M или m');
      }
    }
    function checkColor(color, at) {
      if (typeof color !== 'string' || !hex.test(color)) fail(at, 'ожидается HEX-цвет');
    }
    function checkPaint(paint, at) {
      if (typeof paint === 'string') return checkColor(paint, at);
      const {linear, radial, stops} = object(paint, at);
      const coordinates = linear ?? radial;
      if ((linear == null) === (radial == null)) fail(at, 'укажите один градиент: linear или radial');
      const length = linear ? 4 : 6;
      list(coordinates, at, length, length).forEach((value, i) =>
        number(value, radial && (i === 2 || i === 5) ? 0 : -64000, 64000, at + '[' + i + ']'));
      list(stops, at + '.stops', 64, 2).forEach((stop, i) => {
        const [offset, color] = list(stop, at + '.stops[' + i + ']', 2, 2);
        number(offset, 0, 1, at + '.stops[' + i + ']');
        checkColor(color, at + '.stops[' + i + ']');
      });
    }
    function validate(items, at, depth) {
      if (depth > 24) fail(at, 'вложенность групп до 24 уровней');
      list(items, at, 150000).forEach((raw, i) => {
        const location = at + '[' + i + ']';
        const part = object(raw, location);
        if (part.opacity !== undefined) number(part.opacity, 0, 1, location + '.opacity');
        if (part.transform !== undefined) {
          list(part.transform, location + '.transform', 6, 6).forEach(value => number(value, -64000, 64000, location + '.transform'));
        }
        if (part.clip !== undefined) checkPath(part.clip, location + '.clip');
        if (part.commands !== undefined) {
          if (part.path !== undefined) fail(location, 'укажите контур или группу команд');
          validate(part.commands, location + '.commands', depth + 1);
          return;
        }
        checkPath(part.path, location + '.path');
        if (part.fill === undefined && part.stroke === undefined) fail(location, 'нужна заливка fill или линия stroke');
        if (part.fill !== undefined) checkPaint(part.fill, location + '.fill');
        if (part.stroke !== undefined) checkPaint(part.stroke, location + '.stroke');
        if (part.width !== undefined) number(part.width, .01, 1024, location + '.width');
        if (part.rule !== undefined && !['nonzero', 'evenodd'].includes(part.rule)) fail(location + '.rule', 'nonzero или evenodd');
      });
    }
    validate(commands, where + '.commands', 0);
    return drawing;
  }

  function paint(ctx, spec) {
    if (typeof spec === 'string') return spec;
    const gradient = spec.linear ? ctx.createLinearGradient(...spec.linear) : ctx.createRadialGradient(...spec.radial);
    for (const [offset, color] of spec.stops) gradient.addColorStop(offset, color);
    return gradient;
  }

  function render(ctx, drawing, x, y, width, height) {
    const [w, h] = drawing.size;
    function path(text) {
      if (text.length > 2048) return new Path2D(text);
      if (!paths.has(text)) paths.set(text, new Path2D(text));
      if (paths.size > 4096) paths.delete(paths.keys().next().value);
      return paths.get(text);
    }
    function draw(commands) {
      for (const part of commands) {
        const isolate = part.opacity !== undefined || part.transform || part.clip;
        if (isolate) ctx.save();
        if (part.opacity !== undefined) ctx.globalAlpha *= part.opacity;
        if (part.transform) ctx.transform(...part.transform);
        if (part.clip) ctx.clip(path(part.clip));
        if (part.commands) draw(part.commands);
        else {
          const contour = path(part.path);
          if (part.fill !== undefined) {
            ctx.fillStyle = paint(ctx, part.fill);
            ctx.fill(contour, part.rule ?? 'nonzero');
          }
          if (part.stroke !== undefined) {
            ctx.strokeStyle = paint(ctx, part.stroke);
            ctx.lineWidth = part.width ?? 1;
            ctx.stroke(contour);
          }
        }
        if (isolate) ctx.restore();
      }
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width / w, height / h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    draw(drawing.commands);
    ctx.restore();
  }
  return {compile, render};
})();
