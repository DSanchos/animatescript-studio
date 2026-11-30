/* Original drawings for «Ветер на крыше». Each registered cel is rasterized once. */
window.AnimeCelArt = (() => {
  'use strict';
  const ink = '#2b3044';
  const cache = new Map();
  const poses = [
    [0, 0, 0, 0], [-1, 0, 2, 1], [-3, -1, 7, 2], [-7, -3, 16, 1],
    [-10, -6, 27, 0], [-12, -8, 38, 0], [-10, -7, 46, 0], [-6, -4, 36, 0],
    [-2, -2, 23, 1], [1, 0, 12, 2], [1, 1, 4, 1], [0, 0, -3, 0]
  ];
  const names = ['@roof/background', ...poses.map((_, i) => '@roof/pose-' + i)];

  function shape(ctx, d, color, stroke = ink, width = 2.2) {
    const path = new Path2D(d);
    if (color) { ctx.fillStyle = color; ctx.fill(path); }
    if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(path); }
  }
  function gradient(ctx, y, end, colors) {
    const paint = ctx.createLinearGradient(0, y, 0, end);
    colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
    return paint;
  }
  function oval(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function background(ctx) {
    ctx.fillStyle = gradient(ctx, 0, 510, ['#8ea5bc', '#b1bacb', '#dfbdba', '#f2b59f']);
    ctx.fillRect(0, 0, 960, 540);
    const sun = ctx.createRadialGradient(735, 239, 21, 735, 239, 144);
    sun.addColorStop(0, '#ffe0c0');
    sun.addColorStop(1, '#ffe0c000');
    ctx.fillStyle = sun;
    ctx.fillRect(585, 90, 300, 290);
    oval(ctx, 735, 239, 27, 27, '#ffe5cc');
    shape(ctx, 'M0 115 Q158 130 314 114 Q502 100 650 128 L565 131 Q340 119 168 137 L0 134Z', '#f9dfd738', null);
    shape(ctx, 'M431 174 Q697 148 960 164 L960 182 Q722 158 557 181Z M0 228 Q159 192 350 200 Q168 215 0 239Z', '#fff4dc40', null);
    shape(ctx, 'M0 336 L56 313 L113 324 L173 301 L268 330 L338 309 L426 348 L516 328 L625 357 L718 324 L799 342 L892 311 L960 328 V540 H0Z', '#9292ac', null);
    shape(ctx, 'M0 345 L88 332 L171 353 L235 334 L321 357 L402 346 L519 382 L628 362 L734 369 L860 343 L960 357 V540 H0Z', '#797f9d', null);
    let random = 2985;
    const rand = () => ((random = (Math.imul(random, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let x = 0; x < 960;) {
      const w = 8 + rand() * 34, y = 415 - rand() * 46;
      ctx.fillStyle = rand() < .4 ? '#737994' : '#666e8a';
      ctx.fillRect(x, y, w, 461 - y);
      for (let i = x + 3; i < x + w - 2; i += 5) for (let row = y + 6; row < 455; row += 7) {
        if (rand() < .27) { ctx.fillStyle = '#f3bb9b9c'; ctx.fillRect(i, row, 2, 2); }
      }
      x += w + 2;
    }
    shape(ctx, 'M0 431 L960 389 V407 L0 455Z', '#b5a5b5', '#686981');
    shape(ctx, 'M0 453 L960 405 V540 H0Z', '#6a7089', null);
    shape(ctx, 'M0 480 L960 419 M0 504 L960 432 M45 540 L876 451 M373 540 L951 459', null, '#8991a4', 1.4);
    for (let i = 0; i < 1400; i++) {
      const alpha = rand() * .11;
      ctx.fillStyle = rand() > .5 ? 'rgba(255,244,238,' + alpha + ')' : 'rgba(37,44,61,' + alpha + ')';
      ctx.fillRect(rand() * 960, rand() * 540, 1.4, 1);
    }
  }
  function subject(ctx, [nod, rise, wind, blink]) {
    const skin = '#f7c7ba', lit = '#ffded0', blush = '#dc9fa0';
    const hair = '#e8acaf', shadow = '#ac889e', highlight = '#ffd1c3';
    const coat = '#354052', shade = '#272d41', trim = '#606b84';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    shape(ctx, 'M491 278 C508 259 559 261 592 286 Q634 323 635 373 L699 540 H304 L345 444 Q378 367 447 336Z', coat);
    shape(ctx, 'M581 303 Q637 310 662 396 L699 540 H570 Q605 459 560 386 L480 365Z', shade, null);
    shape(ctx, 'M342 506 Q369 426 405 395 Q441 367 479 380 M373 539 Q382 494 419 461 M638 424 L664 531', null, trim);
    shape(ctx, 'M434 394 Q445 368 471 327 Q551 301 562 325 Q553 360 524 386 Q487 397 462 424Z', shade, null);
    ctx.save();
    ctx.translate(nod, rise);
    shape(ctx, `M498 125 C562 94 613 134 605 201 C611 244 ${594 + wind} 296 ${649 + wind} 326 Q${621 + wind} 346 ${583 + wind} 317 Q609 364 566 391 Q566 337 522 326 Q474 297 496 246Z`, shadow);
    shape(ctx, `M534 161 C597 161 582 229 ${597 + wind} 267 Q${609 + wind} 301 ${649 + wind} 326 Q${621 + wind} 326 578 294 Q560 256 558 211Z`, hair, null);
    shape(ctx, 'M473 247 L472 318 Q488 337 525 320 L522 257Z', skin);
    shape(ctx, 'M474 258 Q498 281 520 267 L522 304 Q503 306 477 291Z', blush, null);
    shape(ctx, 'M499 127 C544 118 570 164 565 202 Q566 223 545 232 Q535 261 504 276 Q469 293 441 276 Q422 264 419 245 Q417 238 403 235 Q398 230 408 220 L424 205 Q421 160 447 140 Q474 127 499 127Z', skin);
    shape(ctx, 'M439 169 Q422 188 431 211 L410 232 Q421 236 427 245 Q436 263 453 267 Q468 276 500 270 Q467 285 445 271 Q426 260 423 245 Q417 235 406 232 L421 212 L426 188Z', lit, null);
    shape(ctx, 'M437 197 Q452 192 468 203', null, '#906d80', 2);
    if (blink === 2) {
      shape(ctx, 'M430 210 Q448 219 464 209 M435 212 L430 215 M443 215 L439 219', null, ink, 2.5);
    } else {
      const depth = blink ? 4 : 12;
      shape(ctx, `M430 207 Q448 200 465 209 Q452 ${213 + depth} 437 213Z`, '#fff2e9', ink, 1.5);
      oval(ctx, 442, 211 + depth * .23, 4.5, Math.max(2, depth * .55), '#a27083');
      oval(ctx, 441, 209 + depth * .22, 2, Math.max(1, depth * .4), ink);
      oval(ctx, 442, 208, 1.3, 1.3, '#fff5eb');
      shape(ctx, 'M429 207 Q448 199 465 209 M431 206 L427 203', null, ink, 2.4);
    }
    shape(ctx, 'M425 249 Q435 252 441 247', null, '#a96c7b', 1.8);
    if (wind > 25) shape(ctx, 'M425 249 Q435 249 440 246 Q439 255 430 254Z', '#aa6f80', '#a96c7b', 1);
    shape(ctx, 'M444 229 L450 232 M450 227 L456 230 M457 226 L461 228', null, '#d88e99', 1);
    shape(ctx, 'M522 211 Q544 202 548 219 Q551 236 529 242Z', skin);
    shape(ctx, 'M529 220 Q541 214 543 221 Q541 230 532 231', null, '#ac7586', 1.5);
    oval(ctx, 536, 238, 3.5, 3.5, '#ffe6a2');
    shape(ctx, `M425 201 C415 170 423 147 449 129 Q466 99 516 103 C559 101 591 130 599 177 Q604 208 581 235 L${601 + wind} ${269 - wind * .26} Q${567 + wind} 259 553 222 Q549 206 528 215 Q530 244 ${506 + wind} 282 Q${487 + wind} 310 ${470 + wind} 310 Q${493 + wind * .6} 285 489 253 Q483 207 495 172 Q479 193 466 198 L470 174 Q453 198 425 201Z`, hair);
    shape(ctx, `M427 181 Q437 143 472 126 Q511 112 553 124 Q527 114 509 137 Q492 145 479 173 Q483 148 460 161 Q444 179 427 181Z M508 155 Q501 198 508 232 Q${513 + wind} 275 ${485 + wind} 297 Q${507 + wind} 270 500 241 Q491 190 508 155Z`, highlight, null);
    shape(ctx, 'M448 137 Q472 107 508 107 M518 108 Q564 108 585 144 M433 181 Q445 156 458 151', null, '#ffe1d0', 2);
    shape(ctx, 'M493 149 Q482 174 473 185 M552 150 Q572 173 577 192 M520 180 Q515 202 516 216', null, '#a77992', 1.45);
    shape(ctx, 'M522 146 L538 140 L542 144 L526 151Z M526 154 L541 148 L544 152 L530 158Z', '#38475e', null);
    ctx.restore();
    shape(ctx, 'M440 333 Q455 305 489 310 Q504 316 540 305 Q561 299 573 321 Q581 346 542 365 Q487 378 440 354Z', shade);
    shape(ctx, 'M448 333 Q493 343 555 318 M461 350 Q499 362 540 343', null, '#6d788e', 2);
    shape(ctx, `M481 355 Q420 351 ${388 - wind * .9} ${375 - wind} Q${333 - wind} ${402 - wind} ${270 - wind} ${374 - wind * 1.45} Q${315 - wind} ${425 - wind} ${376 - wind * .9} ${400 - wind} Q425 377 481 368Z`, '#4e5972');
    shape(ctx, 'M484 362 L464 539 M491 360 L509 538', null, '#9aa1af', 1.4);
    if (wind > 0) for (let i = 0; i < 5; i++) {
      const x = 700 - wind * (1.8 + i * .37) + i * 27;
      const y = 154 + i * 25 + Math.sin(wind * .13 + i) * 13;
      shape(ctx, `M${x} ${y} q-7 -6 -13 1 q8 6 13 -1Z`, i % 2 ? '#f9d0bdcc' : '#f6aeb5bb', null);
    }
  }
  function image(name) {
    if (!names.includes(name)) return null;
    if (!cache.has(name)) {
      const canvas = document.createElement('canvas');
      canvas.width = 960; canvas.height = 540;
      const ctx = canvas.getContext('2d');
      if (name === names[0]) background(ctx);
      else subject(ctx, poses[names.indexOf(name) - 1]);
      cache.set(name, canvas);
    }
    return cache.get(name);
  }
  return {image, has: name => names.includes(name), names};
})();
