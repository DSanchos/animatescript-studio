/* Built-in AnimeJSON example. The editor receives the same JSON as an imported project. */
window.AnimeDemo = (() => {
  'use strict';
  const bone = (id, parent, x, y, rotation = 0) => ({id, parent, x, y, ...(rotation && {rotation})});
  const part = (bone, art) => ({bone, art});
  function scarfMesh() {
    const vertices = [];
    const triangles = [];
    for (let i = 0; i < 13; i++) {
      const u = i / 12;
      const x = -27 - 123 * u;
      const y = -310 + 42 * u;
      const section = Math.min(2, Math.floor(u * 3));
      const mix = u * 3 - section;
      const names = ['scarf', 'cloth1', 'cloth2', 'cloth3'];
      const weights = {[names[section]]: 1 - mix, [names[section + 1]]: mix};
      vertices.push([x, y - 13, u, 0, weights], [x, y + 13, u, 1, weights]);
      const j = i * 2;
      if (i > 0) triangles.push([j - 2, j - 1, j], [j, j - 1, j + 1]);
    }
    return {mesh: {asset: '@scarf', vertices, triangles}};
  }
  function rig(colors, shortHair = false) {
    return {height: 480, colors, bones: [
      bone('feet', null, 0, 0),
      bone('body', 'feet', 0, -314),
      bone('head', 'body', 0, -83),
      bone('lock', 'head', -46, -14),
      ...(shortHair ? [] : [bone('pin', 'head', 40, -25)]),
      bone('scarf', 'body', -27, 4),
      bone('cloth1', 'scarf', -41, 14),
      bone('cloth2', 'cloth1', -41, 14),
      bone('cloth3', 'cloth2', -41, 14),
      ...[-1, 1].flatMap((side, i) => {
        const s = i ? 'R' : 'L';
        return [bone('thigh' + s, 'body', side * 26, 143, side * -4),
          bone('shin' + s, 'thigh' + s, 0, 77, side * 4),
          bone('arm' + s, 'body', side * 46, 4, side * -12),
          bone('elbow' + s, 'arm' + s, 0, 62, side * 7),
          bone('hand' + s, 'elbow' + s, 0, 47)];
      })
    ], parts: [
      part('feet', 'shadow'), part('thighL', 'thigh'), part('shinL', 'boot'),
      part('thighR', 'thigh'), part('shinR', 'boot'),
      scarfMesh(), part('head', shortHair ? 'shortBack' : 'backHair'),
      part('armL', 'sleeve'), part('elbowL', 'cuff'), part('handL', 'hand'), part('body', 'coat'),
      part('head', 'neck'), part('head', 'head'), part('head', shortHair ? 'shortCrown' : 'crown'),
      ...(shortHair ? [] : [part('pin', 'clip')]),
      part('lock', 'lock'), part('body', 'knot'),
      part('armR', 'sleeve'), part('elbowR', 'cuff'), part('handR', 'hand')
    ]};
  }
  const rotation = (time, rotation) => ({time, rotation, easing: 'smooth'});
  const posture = (time, y, rotation = 0) => ({time, y, rotation, easing: 'smooth'});
  function blink(time) {
    return [{time, blink: 0}, {time: time + .09, blink: 1}, {time: time + .21, blink: 0}];
  }
  function speech(start, end) {
    const keys = [{time: start, mouth: 0}];
    const pattern = [.72, .17, .9, .35, .06, .64, .26, .83];
    for (let i = 0; start + (i + 1) * .12 < end; i++) {
      keys.push({time: +(start + (i + 1) * .12).toFixed(3), mouth: pattern[i % pattern.length]});
    }
    return [...keys, {time: end, mouth: 0}];
  }
  function wind(duration, phase = 0) {
    const settings = [['scarf', 6], ['cloth1', 14], ['cloth2', 26], ['cloth3', 35], ['lock', 11]];
    return Object.fromEntries(settings.map(([name, amplitude], index) => {
      const points = [];
      for (let i = 0; i <= Math.ceil(duration / .4); i++) {
        const time = Math.min(i * .4, duration);
        points.push(rotation(+time.toFixed(3), +(Math.sin(time * 3.4 - index * .75 + phase) * amplitude).toFixed(1)));
      }
      return [name, points];
    }));
  }
  function actor(name, base, duration, bones = {}, face = [], keys = []) {
    return {rig: name, base, keys, bones: {
      ...wind(duration, name === 'mei' ? 0 : 2),
      body: [posture(0, 0), posture(duration / 3, -3, 1.1), posture(duration * .7, 0), posture(duration, -2, -.5)],
      ...bones
    }, face};
  }
  function episode() {
    return {
      version: 2, fps: 24, resolution: [1280, 720],
      rigs: {
        mei: rig({coat: '#447e82', shade: '#294d60', trim: '#9dcabc', hair: '#332a46',
          shine: '#705373', scarf: '#c85b70', eye: '#62b399', skin: '#f8c4ae'}),
        ren: rig({coat: '#675980', shade: '#453e60', trim: '#bd9fae', hair: '#573849',
          shine: '#935770', scarf: '#e4946a', eye: '#b07b67', skin: '#ecc1a6'}, true)
      },
      shots: [
        {name: 'Перрон', duration: 3.8, background: 'station',
          camera: {zoom: 1.02, x: -.015}, cameraKeys: [{time: 3.8, zoom: 1.13, x: .014, easing: 'smooth'}],
          effects: {petals: .78, warmth: .55, vignette: .34},
          actors: [
            actor('ren', {x: .71, y: .95, scale: .76, flip: 1}, 3.8,
              {head: [rotation(0, -4), rotation(1.4, 4), rotation(3.8, 6)]},
              [{time: 0, gaze: .54}, ...blink(1.4)]),
            actor('mei', {x: .35, y: .98, scale: .83}, 3.8,
              {body: [posture(0, -3, 5), posture(.4, 2, 3), posture(.8, -6, 2),
                posture(1.2, 1, 3), posture(1.6, -4, 1), posture(2.2, 0), posture(3.8, -2)],
              head: [rotation(0, -6), rotation(2.2, 4), rotation(3.8, 1)],
              thighL: [rotation(0, -19), rotation(.4, 13), rotation(.8, 21), rotation(1.2, -17), rotation(1.65, -13), rotation(2.1, 0)],
              thighR: [rotation(0, 18), rotation(.4, -11), rotation(.8, -18), rotation(1.2, 15), rotation(1.65, 12), rotation(2.1, 0)],
              shinL: [rotation(0, 14), rotation(.4, 24), rotation(.8, 0), rotation(1.2, 13), rotation(1.65, 5), rotation(2.1, 0)],
              shinR: [rotation(0, 1), rotation(.4, 12), rotation(.8, 22), rotation(1.2, 0), rotation(1.65, 8), rotation(2.1, 0)],
              armL: [rotation(0, 17), rotation(.7, -15), rotation(1.4, 12), rotation(2.2, 0)],
              armR: [rotation(0, -13), rotation(.7, 16), rotation(1.4, -11), rotation(2.2, 0)]},
              [{time: 0, gaze: .5}, ...blink(2.35), ...speech(2.68, 3.6)],
              [{time: 2.05, x: .49, easing: 'easeOut'}])
          ],
          subtitles: [{start: 2.68, end: 3.78, text: 'Мэй: Мы успели?'}]},
        {name: 'Ответ Рэна', duration: 3.5, background: 'station',
          camera: {zoom: 1.86, x: -.28, y: .22},
          cameraKeys: [{time: 3.5, zoom: 2.05, x: -.31, y: .26, easing: 'smooth'}],
          effects: {petals: .52, warmth: .59, vignette: .35},
          actors: [
            actor('ren', {x: .69, y: 1.03, scale: .84, flip: 1}, 3.5,
              {head: [rotation(0, 5), rotation(.64, -7), rotation(1.34, 4), rotation(3.5, 1)],
                armR: [rotation(0, 3), rotation(.86, -39), rotation(2.6, -39), rotation(3.5, 0)],
                elbowR: [rotation(0, 0), rotation(.85, -56), rotation(2.5, -50), rotation(3.5, 0)],
                handR: [rotation(.85, -28), rotation(1.52, -9), rotation(2.3, -25), rotation(3.5, 0)]},
              [{time: 0, gaze: .57}, {time: .58, smile: .65}, ...blink(.21), ...speech(.63, 2.91), ...blink(2.42)])
          ],
          subtitles: [{start: .63, end: 3.16, text: 'Рэн: Последний поезд ещё не пришёл.'}]},
        {name: 'Огни вдали', duration: 4.2, fadeOut: .65, background: 'station',
          camera: {zoom: 1.54, x: -.005, y: .16},
          cameraKeys: [{time: 4.2, zoom: 1.28, x: .012, y: .03, easing: 'smooth'}],
          effects: {petals: .83, warmth: .6, vignette: .37},
          effectKeys: [{time: 4.2, warmth: .85, easing: 'smooth'}],
          actors: [
            actor('ren', {x: .635, y: 1.04, scale: .86, flip: 1}, 4.2,
              {head: [rotation(0, 3), rotation(2.1, -3), rotation(4.2, -6)]},
              [{time: 0, gaze: .4}, {time: 3.1, gaze: -.85}, ...blink(1.56)]),
            actor('mei', {x: .405, y: 1.04, scale: .89}, 4.2,
              {head: [rotation(0, -4), rotation(1, 3), rotation(2.25, -3), rotation(4.2, -8)],
                armR: [rotation(.25, 0), rotation(1.05, -31), rotation(2.32, -30), rotation(3.6, 0)],
                elbowR: [rotation(.25, 0), rotation(1.05, -72), rotation(2.32, -66), rotation(3.6, 0)]},
              [{time: 0, gaze: .62}, ...blink(.27), {time: .7, smile: .8},
                ...speech(.84, 2.62), ...blink(2.81), {time: 3.15, gaze: .94}])
          ],
          subtitles: [{start: .84, end: 3.46, text: 'Мэй: Тогда ещё есть время посмотреть на закат.'}]}
      ]
    };
  }
  function sprite() {
    return {version: 2, fps: 24, resolution: [1280, 720], shots: [
      {name: 'Вход в кадр', duration: 5, background: 'uploaded', camera: {zoom: 1.04},
        cameraKeys: [{time: 5, zoom: 1.2, easing: 'smooth'}],
        actors: [{rig: '@sprite', base: {x: .28, y: .96, scale: .8, opacity: 0},
          keys: [{time: .45, opacity: 1}, {time: 2.4, x: .53, easing: 'smooth'}]}],
        subtitles: [{start: 2.6, end: 4.8, text: 'Наконец-то я пришёл.'}]}
    ]};
  }
  function gesture() {
    const source = episode();
    delete source.rigs.ren;
    const duration = 5;
    const mei = actor('mei', {x: .5, y: 1.015, scale: .85}, duration, {
      head: [rotation(0, -4), rotation(1.4, 5), rotation(3.6, 1), rotation(duration, -1)],
      handR: [rotation(0, 0), rotation(1.4, -38), rotation(2, -8), rotation(2.65, -38),
        rotation(3.3, -8), rotation(duration, 0)]
    }, [{time: 0, gaze: .25}, ...blink(.75), {time: 1.35, smile: .8},
      ...speech(1.8, 2.55), ...blink(3.55)]);
    mei.ik = [{
      chain: ['armR', 'elbowR', 'handR'],
      target: {x: 75, y: -207}, weight: 0, bend: 1,
      keys: [
        {time: .4, weight: 0},
        {time: 1.4, x: 121, y: -354, weight: 1, easing: 'smooth'},
        {time: 2, x: 142, y: -336, easing: 'smooth'},
        {time: 2.65, x: 120, y: -355, easing: 'smooth'},
        {time: 3.3, x: 142, y: -336, weight: 1, easing: 'smooth'},
        {time: 4.7, x: 75, y: -207, weight: 0, easing: 'smooth'}
      ]
    }];
    source.shots = [{
      name: 'Приветствие', duration, background: 'station',
      camera: {zoom: 1.55, y: .19},
      cameraKeys: [{time: duration, zoom: 1.65, y: .21, easing: 'smooth'}],
      effects: {petals: .56, warmth: .6, vignette: .31},
      actors: [mei], subtitles: [{start: 1.8, end: 2.85, text: 'Мэй: Эй, я здесь!'}]
    }];
    return source;
  }
  return {episode, sprite, gesture};
})();
