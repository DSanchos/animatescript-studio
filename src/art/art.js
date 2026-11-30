/* Original Canvas artwork for the built-in episode and procedural characters. */
window.AnimeArt = (() => {
  'use strict';
  const ink = '#262338';
  const defaults = {coat: '#3d7580', shade: '#244758', trim: '#8bb7af', hair: '#302c48',
    shine: '#655477', scarf: '#d66566', eye: '#68b4ad', skin: '#f7c4a7'};
  const paths = new Map();
  function shape(ctx, d, fill, stroke = ink, width = 2) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    const path = paths.get(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(path); }
  }
  function oval(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function gradient(ctx, x, y, x2, y2, colors) {
    const result = ctx.createLinearGradient(x, y, x2, y2);
    colors.forEach((color, index) => result.addColorStop(index / (colors.length - 1), color));
    return result;
  }
  const pieces = {
    backHair(ctx, c) {
      shape(ctx, 'M-57 -14 Q-77 6 -65 44 Q-57 68 -72 75 Q-45 80 -25 62 Q1 83 30 63 Q53 70 60 61 Q48 42 65 12 Q69 -20 50 -38Z', c.hair);
      shape(ctx, 'M-59 17 Q-53 44 -57 59 M47 22 Q36 50 46 59', null, c.shine, 2);
    },
    shortBack(ctx, c) {
      shape(ctx, 'M-48 -37 Q-75 -22 -67 12 L-73 20 L-57 19 L-59 31 L-43 24 Q-8 45 37 21 L45 29 L47 17 L61 19 L55 6 Q69 -8 56 -34Z', c.hair);
      shape(ctx, 'M-60 -11 Q-59 8 -52 17 M48 -13 Q53 0 50 10', null, c.shine, 2);
    },
    thigh(ctx, c) {
      shape(ctx, 'M-24 -15 Q0 -23 22 -14 L17 75 Q6 88 -16 76Z', '#414258');
      shape(ctx, 'M-21 -10 L-12 71 L-5 75 L-4 3Z', '#565570', null);
      shape(ctx, 'M11 21 L9 62 L4 73', null, '#2c2f45');
    },
    boot(ctx, c) {
      shape(ctx, 'M-16 -13 L16 -14 L13 71 Q17 77 29 83 L30 91 Q11 98 -18 92 L-18 83 L-14 65Z', '#302c41');
      shape(ctx, 'M-14 -10 L-4 -10 L-5 68 L-12 79 L-13 55Z', '#535168', null);
      shape(ctx, 'M-13 61 L11 58 L11 66 L-14 69Z', c.shade);
      shape(ctx, 'M-13 86 Q12 89 28 86', null, '#8e7683', 2);
    },
    sleeve(ctx, c) {
      shape(ctx, 'M-23 1 Q-17 -20 0 -20 Q21 -17 23 2 L17 65 Q0 74 -19 65Z', c.coat);
      shape(ctx, 'M17 8 L17 65 L1 68 Q9 44 7 18Z', c.shade, null);
      shape(ctx, 'M-17 14 L-15 46 M-14 54 L-11 61', null, c.trim, 2);
    },
    cuff(ctx, c) {
      shape(ctx, 'M-17 -10 Q0 -18 16 -10 L15 46 Q1 52 -15 46Z', c.coat);
      shape(ctx, 'M8 -8 L15 -10 L15 46 L5 47Z', c.shade, null);
      shape(ctx, 'M-14 37 Q0 41 15 37 L15 47 Q0 53 -15 47Z', c.shade);
      shape(ctx, 'M-9 41 L-9 47 M-5 42 L-5 49', null, c.trim, 1.5);
    },
    hand(ctx, c) {
      shape(ctx, 'M-11 -4 Q2 -8 11 -3 L13 11 Q17 19 10 22 Q8 30 2 27 Q-2 30 -6 25 Q-13 27 -14 16Z', c.skin);
      shape(ctx, 'M10 4 L11 14 Q4 9 4 15 L7 22 M-5 18 L-4 24 M0 20 L1 25', null, '#ba777b', 1.3);
    },
    coat(ctx, c) {
      shape(ctx, 'M-37 -17 Q-51 -15 -64 2 L-49 43 L-55 124 Q-22 143 58 126 L48 39 L58 4 Q43 -15 31 -17Z', c.coat);
      shape(ctx, 'M32 -16 L58 4 L48 39 L58 126 Q39 132 22 132 L25 67Z M-48 81 L-51 123 L-31 130 L-29 110Z', c.shade, null);
      shape(ctx, 'M-45 12 L-38 48 L-29 70 L-35 123 M39 50 L44 103 M-23 124 Q11 129 40 123', null, c.trim, 1.7);
      shape(ctx, 'M-16 -9 L18 -8 L12 48 L-7 53Z', '#eadcc8');
      shape(ctx, 'M-20 -18 L-6 14 L-16 34 L-43 -9Z M22 -18 L6 13 L24 35 L43 -9Z', c.trim);
      shape(ctx, 'M4 37 L8 132 M-37 81 L-18 76 L-19 83 L-37 89Z M24 78 L43 81 L44 89 L24 85Z', null, ink, 1.7);
      [54, 73, 94, 114].forEach(y => oval(ctx, 14, y, 2.1, 2.1, '#f4cf9e'));
      shape(ctx, 'M-38 48 L-34 57 L-26 52 L-27 45Z', '#f1b887', '#534150', 1.3);
    },
    neck(ctx, c) {
      shape(ctx, 'M-16 39 L-17 70 Q0 83 22 65 L17 38Z', c.skin);
      shape(ctx, 'M-15 43 L17 40 L19 58 Q-1 64 -14 54Z', '#d99388', null);
    },
    knot(ctx, c) {
      shape(ctx, 'M-35 -11 Q-4 1 30 -12 Q42 -7 40 7 Q21 26 -20 17 Q-43 15 -39 4Z', c.scarf);
      shape(ctx, 'M-32 1 Q-4 10 34 -2 M-26 9 Q3 17 21 9', null, '#542e4a', 2);
      shape(ctx, 'M-38 8 Q-51 16 -43 25 Q-31 34 -20 19 Q-22 8 -38 8Z', c.scarf);
    },
    head(ctx, c, f) {
      shape(ctx, 'M-48 -28 Q-40 -60 1 -59 Q42 -62 53 -31 L51 16 Q44 37 14 53 Q2 59 -15 52 Q-45 39 -51 19Z', c.skin);
      shape(ctx, 'M-45 -12 Q-61 -20 -62 -5 Q-63 11 -48 19 L-48 8Z', c.skin);
      shape(ctx, 'M-58 -4 Q-53 -7 -49 4 M-55 7 L-50 10', null, '#ae6d72', 1.4);
      shape(ctx, 'M-46 -12 L-37 19 Q-28 43 0 54 Q-23 53 -42 35 Q-50 24 -51 10Z M11 53 Q38 36 46 21 L50 13 Q45 40 11 53Z', '#da9389', null);
      shape(ctx, 'M-43 13 L-35 16 M-40 10 L-30 14 M31 15 L38 12 M36 16 L42 13', null, '#cf787e', 1.1);
      eye(ctx, -25, -2, 14, c, f);
      eye(ctx, 27, -3, 12, c, f);
      ctx.lineCap = 'round';
      shape(ctx, 'M-41 -19 Q-28 -24 -15 -16 M17 -17 Q29 -25 40 -18', null, c.hair, 2.5);
      shape(ctx, 'M6 8 L3 17 L9 17', null, '#b57476', 1.5);
      oval(ctx, 9, 20, 4.4, 1.4, '#ffd6b7');
      mouth(ctx, f);
      oval(ctx, -55, 17, 2.7, 3.1, '#fae3aa');
      oval(ctx, -55, 17, 1.2, 1.3, '#fff5da');
    },
    crown(ctx, c) {
      shape(ctx, 'M-52 11 Q-68 -5 -63 -31 Q-72 -48 -51 -60 Q-52 -72 -37 -74 Q-11 -95 26 -74 Q55 -73 63 -53 Q78 -43 58 -12 L50 -27 L46 -14 L39 -39 Q22 -43 14 -57 Q-2 -31 -28 -29 L-21 -39 Q-39 -22 -46 -4 L-47 10Z', c.hair);
      shape(ctx, 'M-58 -34 Q-44 -72 -7 -76 Q-31 -65 -37 -49 Q-47 -46 -58 -34Z M-17 -43 Q3 -59 6 -70 Q22 -71 35 -64 Q16 -59 14 -56 Q3 -46 -17 -43Z M42 -60 Q57 -54 60 -38 Q52 -46 44 -47Z', c.shine, null);
      shape(ctx, 'M-66 -48 Q-44 -78 -13 -80 M1 -81 Q39 -84 61 -56', null, '#efadab', 1.5);
      shape(ctx, 'M-50 -25 Q-41 -42 -30 -46 M19 -65 Q25 -56 36 -53 M-28 -64 L-20 -69', null, '#a27a94', 1.5);
    },
    shortCrown(ctx, c) {
      shape(ctx, 'M-50 6 L-61 4 L-57 -12 L-67 -6 L-64 -35 L-72 -28 L-59 -50 L-70 -47 L-47 -65 L-56 -67 L-34 -70 L-40 -79 L-17 -75 L-9 -86 L2 -78 Q25 -89 51 -70 L58 -73 L57 -62 Q74 -57 72 -39 L65 -42 Q71 -29 59 -4 L54 -18 L48 0 L43 -28 L36 -18 L28 -39 L16 -32 L18 -52 Q6 -38 -13 -30 L-6 -43 Q-23 -26 -40 -17 L-40 -30 Q-53 -13 -50 6Z', c.hair);
      shape(ctx, 'M-55 -47 Q-27 -71 -10 -68 Q-23 -61 -32 -49 L-47 -35 L-44 -47Z M-9 -57 L6 -73 Q37 -77 56 -56 Q30 -63 20 -55 L26 -66 Q8 -66 -9 -57Z', c.shine, null);
      shape(ctx, 'M-47 -62 Q-21 -77 -9 -75 M13 -76 Q46 -77 62 -55 M24 -55 L37 -41 M-28 -52 L-41 -39', null, '#d98f91', 1.4);
    },
    lock(ctx, c) {
      shape(ctx, 'M-9 -6 Q7 -8 8 7 Q5 24 18 42 Q7 39 0 32 Q-10 19 -9 -6Z', c.hair);
      shape(ctx, 'M-4 -4 Q-1 22 9 32', null, c.shine, 2.1);
    },
    clip(ctx) {
      shape(ctx, 'M-5 -7 L8 -11 L10 -7 L-4 -3Z M-4 0 L9 -4 L10 0 L-3 4Z', '#f4c598', ink, 1.2);
    },
    shadow(ctx) {
      oval(ctx, 0, 1, 79, 15, 'rgba(32,24,53,.25)');
      oval(ctx, 4, 1, 56, 7, 'rgba(32,24,53,.27)');
    }
  };
  function eye(ctx, x, y, width, c, f) {
    const open = Math.max(.06, 1 - f.blink);
    ctx.save();
    ctx.translate(x, y);
    if (open < .14) {
      shape(ctx, 'M-14 1 Q-4 7 13 0 M-11 2 L-15 0', null, c.hair, 2.8);
    } else {
      ctx.scale(width / 14, open);
      shape(ctx, 'M-14 1 Q-9 -9 1 -9 Q11 -8 14 -1 Q8 8 0 7 Q-8 6 -14 1Z', '#fff5ee', '#5a3a4a', 1.5);
      const iris = f.gaze * 4;
      oval(ctx, iris, -.7, 7, 7.4, c.eye);
      oval(ctx, iris + 1, -2, 4, 5.7, '#33273d');
      oval(ctx, iris - 2, -4.4, 2.8, 2.3, '#fff8ec');
      oval(ctx, iris + 3.8, 2.8, 1.3, 1.3, '#fff8ec');
      shape(ctx, 'M-16 -2 Q-15 0 -13 0 Q-9 -10 1 -9 Q11 -8 15 -1', null, c.hair, 2.7);
    }
    ctx.restore();
  }
  function mouth(ctx, face) {
    const smile = face.smile;
    const open = face.mouth;
    ctx.save();
    ctx.translate(7, 32);
    ctx.rotate(-.09);
    const width = 8 + open * 2 + smile;
    ctx.beginPath();
    ctx.moveTo(-width, -smile * 3);
    ctx.quadraticCurveTo(0, 2 - open * 5, width, -smile * 3);
    ctx.quadraticCurveTo(1, 2 + open * 20, -width, -smile * 3);
    ctx.fillStyle = '#773e52';
    ctx.strokeStyle = '#874e59';
    ctx.lineWidth = 1.3;
    ctx.fill();
    ctx.stroke();
    if (open > .38) oval(ctx, 1, open * 6, width * .4, open * 2, '#d99094');
    ctx.restore();
  }
  const scarves = new Map();
  function scarf(colors) {
    const c = {...defaults, ...colors};
    if (!scarves.has(c.scarf)) {
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 90;
      const ctx = canvas.getContext('2d');
      const shade = gradient(ctx, 0, 0, 0, 90, ['#ffc7a3', c.scarf, '#572d53']);
      shape(ctx, 'M2 23 Q81 4 169 19 Q266 39 356 10 L335 48 L357 76 Q274 64 226 75 Q126 88 3 60Z',
        shade, ink, 3);
      shape(ctx, 'M9 25 Q96 14 168 27 Q268 44 344 20 M28 59 Q128 68 210 67 Q276 56 333 62',
        null, '#f9ba9e', 2.5);
      for (let i = 0; i < 4; i++) {
        const x = 313 + i * 7;
        ctx.fillStyle = '#ffcd9d';
        ctx.fillRect(x, 35 + i * 2, 2, 12);
      }
      scarves.set(c.scarf, canvas);
    }
    return scarves.get(c.scarf);
  }
  function random(seed) {
    let state = seed;
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }
  let environment;
  function makeLayer(draw) {
    const image = document.createElement('canvas');
    image.width = 1280;
    image.height = 720;
    draw(image.getContext('2d'));
    return image;
  }
  function scenery() {
    const sky = makeLayer(ctx => {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, 615, ['#24294d', '#70587f', '#c27f96', '#ed9f94', '#ffc08c']);
      ctx.fillRect(0, 0, 1280, 720);
      const sun = ctx.createRadialGradient(950, 315, 38, 950, 315, 248);
      sun.addColorStop(0, '#ffe4aa');
      sun.addColorStop(.26, '#ffca92');
      sun.addColorStop(1, 'rgba(255,152,112,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(640, 45, 640, 565);
      oval(ctx, 950, 315, 42, 42, '#ffe6ad');
      const rng = random(65);
      for (let i = 0; i < 40; i++) {
        const x = rng() * 1430 - 70, y = 53 + rng() * 430;
        const w = 24 + rng() * 245, h = 2 + rng() * 8;
        oval(ctx, x, y, w, h, i % 3 ? 'rgba(252,162,143,.13)' : 'rgba(64,52,101,.18)');
      }
      shape(ctx, 'M0 490 L130 425 L196 449 L284 394 L364 439 L449 405 L531 462 L645 432 L715 464 L790 411 L878 440 L1001 387 L1125 465 L1215 407 L1280 430 V720 H0Z', '#736386', null);
      shape(ctx, 'M0 512 L111 461 L199 486 L274 468 L350 497 L476 449 L584 498 L675 475 L760 502 L907 457 L1013 496 L1155 454 L1280 489 V720 H0Z', '#534e74', null);
      ctx.fillStyle = '#454563';
      for (let x = 0; x < 1280;) {
        const w = 5 + rng() * 17, h = 5 + rng() * 27;
        ctx.fillRect(x, 508 - h, w, 55 + h);
        if (rng() > .5) {
          ctx.fillStyle = '#dc9e8f';
          ctx.fillRect(x + w / 2, 507 - h, 1.5, 2);
          ctx.fillStyle = '#454563';
        }
        x += w + 1;
      }
    });
    const platform = makeLayer(ctx => {
      shape(ctx, 'M0 530 L765 462 L1280 505 V720 H0Z', '#52475f', null);
      shape(ctx, 'M0 558 L765 474 L1280 510 V525 L767 482 L0 588Z', '#d29b83', null);
      shape(ctx, 'M0 590 L768 483 L1280 527 V720 H0Z',
        gradient(ctx, 0, 478, 0, 720, ['#9f737a', '#716077', '#41394e']), null);
      shape(ctx, 'M0 607 L768 486 L1280 540 M0 625 L768 489 L1280 555 M0 695 L768 496 L1280 604 M292 720 L770 502 L1280 665 M590 720 L774 513 L1010 720',
        null, '#514455', 2);
      const rng = random(9);
      for (let i = 0; i < 170; i++) {
        const x = rng() * 1280, y = 595 + rng() * 125;
        ctx.fillStyle = rng() > .58 ? '#a37783' : '#605269';
        ctx.fillRect(x, y, rng() * 5 + 1, 1);
      }
      for (const [x, y, h] of [[199, 532, 286], [460, 508, 200], [724, 477, 144], [1035, 494, 178]]) {
        ctx.fillStyle = '#39344e';
        ctx.fillRect(x, y - h, 6, h);
        ctx.fillStyle = '#a87b84';
        ctx.fillRect(x + 6, y - h, 2, h);
        ctx.fillRect(x - 14, y - h, 31, 3);
        ctx.fillStyle = '#e4ae9a';
        ctx.fillRect(x - 10, y - h + 3, 22, 4);
      }
      shape(ctx, 'M0 293 Q330 226 724 344 Q1030 363 1280 315 M0 314 Q336 244 724 353 Q1030 374 1280 326', null, '#403951', 1.8);
      shape(ctx, 'M0 0 H709 L492 147 L0 218Z', '#27263d', null);
      shape(ctx, 'M0 26 H635 L486 152 L0 229Z', '#40334e', null);
      shape(ctx, 'M0 215 L489 141 L600 49 L502 161 L0 247Z', '#251f39', null);
      shape(ctx, 'M0 229 L493 150 L501 142 L0 223Z', '#a66d7a', null);
      shape(ctx, 'M0 138 L489 111 M0 172 L489 125 M104 28 L167 210 M278 20 L301 187 M451 22 L412 162',
        null, '#60506a', 4);
      shape(ctx, 'M63 202 L85 197 V604 L63 617Z M351 164 L365 162 V557 L351 562Z', '#27283e', null);
      shape(ctx, 'M79 204 L85 202 V602 L79 606Z M361 164 L365 163 V557 L361 559Z', '#bd8390', null);
      ctx.fillStyle = '#27263d';
      ctx.fillRect(118, 247, 137, 45);
      ctx.fillStyle = '#e8c39b';
      ctx.fillRect(123, 252, 127, 35);
      ctx.fillStyle = '#493a55';
      ctx.font = 'bold 15px system-ui';
      ctx.fillText('月見駅  /  TSUKIMI', 130, 274);
      shape(ctx, 'M98 539 L241 520 L287 542 L143 565Z M113 514 L240 499 L240 514 L113 530Z', '#592f45', '#32243d');
      shape(ctx, 'M143 565 L143 575 L287 551 L287 542Z M145 571 L145 603 L151 601 L153 569Z M273 553 L274 575 L280 574 L280 552Z',
        '#3c2b44');
      shape(ctx, 'M103 540 L242 522 L282 541 L144 561Z M115 515 L239 500 L239 506 L115 520Z', '#a06b6c', null);
    });
    return [sky, platform];
  }
  function station(ctx, w, h, camera) {
    environment ??= scenery();
    environment.forEach((layer, index) => {
      const depth = index === 0 ? .22 : .66;
      const dx = camera.x * w * depth;
      const dy = camera.y * h * depth;
      const fit = Math.max((w + 2 * Math.abs(dx)) / 1280, (h + 2 * Math.abs(dy)) / 720);
      const scale = Math.max(fit, Math.max(w / 1280, h / 720) * (1 + (camera.zoom - 1) * depth));
      ctx.drawImage(layer, (w - 1280 * scale) / 2 + dx, (h - 720 * scale) / 2 + dy, 1280 * scale, 720 * scale);
    });
  }
  function atmosphere(ctx, w, h, time, fx) {
    if (fx.warmth) {
      const light = gradient(ctx, 0, h, w, 0, ['transparent', 'rgba(255,163,114,' + fx.warmth * .25 + ')']);
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < fx.petals * 28; i++) {
      const size = h * (.002 + (i % 5) * .0011);
      const x = ((i * .131 + time * (.027 + i % 4 * .01)) % 1) * (w + 30) - 15;
      const y = ((i * .273 + time * (.056 + i % 3 * .013)) % 1) * (h + 24) - 12;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * (1 + i % 3) + i);
      oval(ctx, 0, 0, size * 2, size, i % 3 ? '#f5b2abbb' : '#ffe0aedd');
      ctx.restore();
    }
    const shadow = ctx.createRadialGradient(w * .51, h * .43, h * .18, w * .51, h * .43, Math.hypot(w, h) * .55);
    shadow.addColorStop(0, 'transparent');
    shadow.addColorStop(1, 'rgba(22,15,39,' + fx.vignette + ')');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, w, h);
  }
  return {has: name => Object.hasOwn(pieces, name),
    draw: (ctx, name, colors, face) => pieces[name](ctx, {...defaults, ...colors}, face),
    scarf, station, atmosphere};
})();
