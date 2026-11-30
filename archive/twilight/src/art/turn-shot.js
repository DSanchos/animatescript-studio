/* An acting shot authored in drawing coordinates and expanded to ordinary AnimeJSON. */
window.AnimeTurnShot = (() => {
  'use strict';
  const ink = '#192234';
  const n = value => Math.round(value * 10) / 10;
  const smooth = t => (t = Math.max(0, Math.min(1, t))) * t * (3 - 2 * t);
  const triangle = (time, center, width) => Math.max(0, 1 - Math.abs(time - center) / width);
  const gradient = (y0, y1, ...colors) => ({
    linear: [0, y0, 0, y1], stops: colors.map((color, index) => [index / (colors.length - 1), color])
  });
  const fill = (path, color) => ({path, fill: color});
  const line = (path, stroke = ink, width = 1.8) => ({path, stroke, width});
  const solid = (path, color, width = 2.5) => ({path, fill: color, stroke: ink, width});

  function eye(x, y, half, openness, gaze) {
    const left = n(x - half), right = n(x + half), top = n(y - 10 * openness);
    const bottom = n(y + 12 * openness), iris = n(x - half * .32 + gaze), i = n(8 * openness);
    if (openness < .12) return [
      line(`M${left} ${y} Q${x} ${y + 5} ${right} ${y - 2} M${left + 4} ${y + 2} l-5 -4`, '#2d2435', 2.7)
    ];
    const mask = `M${left} ${y} Q${x - 5} ${top - 4} ${right} ${y - 1} Q${x} ${bottom} ${left} ${y}Z`;
    return [
      fill(mask, '#fff0e4'),
      {clip: mask, commands: [
        fill(`M${iris - 8} ${y} a8 ${i} 0 1 0 16 0 a8 ${i} 0 1 0 -16 0Z`, gradient(y - 8, y + 8, '#32264a', '#705983', '#cb8196')),
        fill(`M${iris - 3.2} ${y - 1} a3.2 ${i * .74} 0 1 0 6.4 0 a3.2 ${i * .74} 0 1 0 -6.4 0Z`, '#271e35'),
        fill(`M${iris - 3} ${y - 5} a2.9 2.2 0 1 0 5.8 0 a2.9 2.2 0 1 0 -5.8 0Z`, '#fff8ea'),
        fill(`M${iris + 4} ${y + 3} a1.4 1.3 0 1 0 2.8 0 a1.4 1.3 0 1 0 -2.8 0Z`, '#ffe2df')
      ]},
      line(`M${left} ${y} Q${x - 5} ${top - 4} ${right} ${y - 1} M${left + 3} ${y - 1} l-4 -4`, '#2d2435', 2.9),
      line(`M${left + 5} ${y + 2} Q${x} ${bottom} ${right - 2} ${y + 1}`, '#a16b7a', 1.3)
    ];
  }

  function frame(time) {
    const turn = smooth((time - .24) / .89);
    const settles = smooth((time - 1.38) / .86);
    const drift = n(Math.sin(time * 7 - .4) * 6 + Math.sin(time * 3) * 3);
    const blink = Math.max(triangle(time, .77, .155), triangle(time, 1.89, .137));
    const open = n(1 - .94 * smooth(blink));
    const smile = smooth((time - 1.32) / .6);
    const center = n(424 + 43 * turn);
    const nose = n(390 + 60 * turn);
    const chin = n(432 + 54 * turn);
    const cheek = n(412 + 19 * turn);
    const jaw = n(515 + 8 * turn);
    const outlineNose = n(390 + 23 * turn);
    const outlineCheek = n(402 + 19 * turn);
    const outlineBrow = n(408 - 2 * turn);
    const eyeX = n(419 + 19 * turn), eyeY = n(220 + 4 * settles);
    const mouthX = n(406 + 58 * turn), mouthY = n(267 - smile * 2);
    const head = `M420 157 C432 129 489 123 526 151 Q559 172 549 216 Q545 249 ${jaw} 279 Q${chin + 21} 306 ${chin} 300 Q${outlineCheek + 11} 287 ${outlineCheek} 262 Q${outlineCheek - 3} 253 ${outlineNose + 4} 247 Q${outlineNose - 3} 244 ${outlineNose} 238 Q${outlineBrow + 3} 222 ${outlineBrow} 207 Q405 180 420 157Z`;
    const backHair = `M478 103 C558 94 600 154 580 230 C568 264 ${592 + drift} 304 ${647 + drift} 338 Q612 351 593 327 Q603 370 559 392 Q563 354 530 343 Q488 325 487 270Z`;
    const fringe = `M406 205 C395 164 414 132 453 113 Q509 85 552 123 C579 142 599 178 581 227 Q578 242 ${599 + drift} 266 Q${575 + drift} 267 552 239 Q540 216 523 218 C${510 + 9 * turn} 228 ${525 + drift + 15 * turn} 265 ${481 + drift + 20 * turn} 309 Q${466 + drift + 22 * turn} 330 ${449 + drift + 25 * turn} 332 Q${478 + drift * .7 + 23 * turn} 299 ${480 + 28 * turn} 265 Q${474 + 31 * turn} 219 ${487 + 34 * turn} 175 Q${center + 10} 202 ${center - 4} 203 L${center + 5} 184 Q419 204 406 205Z`;
    const face = [
      solid('M476 271 Q472 302 460 329 L523 356 L545 322 Q526 307 531 257Z', gradient(269,340,'#b37481','#e7afac','#f2c5b5')),
      solid(head, gradient(133,305,'#ffe0cc','#f9c7b6','#e7a7ad')),
      {clip: head, commands: [
        fill(`M390 181 Q430 164 489 152 Q478 207 525 241 Q547 254 563 233 L553 302 Q518 335 ${chin} 305 Q${cheek} 292 ${cheek - 7} 261 Q${cheek + 4} 285 ${chin + 8} 287 Q502 278 519 260 Q500 234 501 204 Q438 214 391 220Z`, '#a55e8448'),
        fill(`M${nose - 14} 253 Q${cheek + 4} 235 ${cheek + 21} 238 Q${cheek + 44} 259 ${cheek + 15} 281Z`, {
          radial: [cheek + 14,252,0,cheek + 14,252,29], stops:[[0,'#d9678a70'],[1,'#d9678a00']]
        }),
        line(`M${cheek + 9} 248 l4 3 m2 -4 l3 3 m2 -4 l3 3`, '#d88792', 1.1)
      ]},
      line(`M${eyeX - 17} ${eyeY - 16} Q${eyeX} ${eyeY - 21 - smile * 4} ${eyeX + 16} ${eyeY - 13}`, '#85596d', 1.85),
      ...eye(eyeX, eyeY, n(14 + 4 * turn), open, 2 + turn),
      ...(turn > .28 ? [{opacity: smooth((turn - .28) / .33),
        commands: eye(n(center + 21), n(eyeY - 1), n(13 * turn), open, 2.1)}] : []),
      line(`M${nose + 2} 239 q7 1 10 -4`, '#bb7c86', 1.3),
      line(`M${mouthX - 5} ${mouthY} Q${mouthX + 5} ${mouthY + 3 + smile * 2} ${mouthX + 15} ${mouthY - smile * 8}`, '#8b5067', 2),
      line(`M${mouthX + 2} ${mouthY + 8} l7 -1`, '#fff0d5', 1.5),
      solid('M528 217 Q554 203 556 225 Q557 245 532 249Z', '#ecb2a8', 1.55),
      line('M534 226 Q547 215 550 227 Q548 235 540 238', '#ac6c82', 1.7),
      solid('M541 242 Q550 242 551 249 Q550 256 544 255 Q537 253 541 242Z', '#e6bf8e', 1.15),
      line('M544 246 L546 252', '#fff7d1', 1.25)
    ];
    const hair = [
      solid(fringe, gradient(114,304,'#62516d','#413c55','#32344a')),
      {clip: fringe, commands: [
        fill('M397 157 Q439 106 501 114 Q545 118 554 144 Q520 126 486 143 Q447 160 426 181 L392 189Z', '#e9a2ab54'),
        fill(`M578 117 Q575 170 550 201 Q538 220 ${537 + drift} 274 Q522 299 ${470 + drift} 329 Q508 289 505 270 Q512 203 542 185 Q561 172 559 147Z`, '#161e3657'),
        line('M404 184 Q416 150 443 138 Q467 122 489 124 M451 137 Q470 120 490 121 M496 117 Q529 119 551 135', '#efadab', 2.2),
        line(`M448 150 Q432 165 424 187 M474 150 Q449 173 442 187 M491 166 Q468 198 455 200 M510 177 Q494 207 491 242 Q491 279 ${471 + drift} 307 M520 188 Q507 208 507 226 M550 158 Q571 171 577 207`, '#b188a2', 1.25),
        line('M535 152 L543 147 M538 157 L548 151', '#efd0a7', 2.4)
      ]}
    ];
    const coat = 'M548 322 Q627 338 663 406 L711 540 H294 L336 444 Q377 366 446 343 Q480 354 510 330Z';
    const scarfX = n(688 + 11 * drift);
    return {size:[960,540], commands:[
      solid(coat, gradient(320,533,'#475978','#27344d','#232d44')),
      {clip: coat, commands: [
        fill('M376 353 Q395 383 406 419 Q451 458 449 540 H285Z', '#4d617c'),
        fill('M548 351 Q615 381 601 434 Q591 479 638 540 H711 Q683 387 599 349Z', '#192234'),
        line('M353 485 Q378 438 419 430 M387 538 Q404 485 437 477 M563 420 Q583 462 572 518 M603 397 Q596 421 603 452', '#7088a2', 2),
        line('M406 464 L420 449 M408 468 L426 450 M589 465 L603 472 M590 471 L607 479', '#90a0ac', 1.15),
        line('M482 409 Q495 458 490 540', '#c5a794', 2),
        fill('M484 443 h9 v5 h-9Z M485 469 h9 v5 h-9Z M487 495 h9 v5 h-9Z', '#dcba86')
      ]},
      {transform:[1,0,0,1,n(-9 + 7 * turn),n(-4 * Math.sin(time * 2.4))], commands:[
        solid(backHair, gradient(120,365,'#494157','#292d44','#40394f')),
        line(`M556 142 Q591 189 568 240 Q564 281 ${591 + drift} 314 M565 256 Q570 296 ${606 + drift} 318`, '#cf929f', 1.9),
        ...face, ...hair
      ]},
      solid(`M537 326 Q599 338 ${scarfX} ${341 - drift * 2} Q738 ${330 - drift} 787 ${350 - drift * 3} Q716 ${363 - drift * 2} 692 ${374 - drift * 2} Q604 372 549 349Z`, gradient(323,375,'#bb7184','#822f5a','#4f3057')),
      line(`M567 338 Q622 354 ${scarfX} ${348 - drift * 2} Q746 ${347 - drift * 2} 777 ${350 - drift * 3}`, '#ed9b9a', 2.1),
      solid('M442 322 Q470 307 494 314 Q523 321 551 306 Q568 306 575 326 Q574 360 533 378 Q488 391 446 363 Q433 348 442 322Z', gradient(313,377,'#a05476','#712d55','#442b4b')),
      line('M446 330 Q491 346 565 320 M453 347 Q509 363 566 335 M473 363 Q511 374 544 353', '#d98b9b', 2),
      line('M454 351 l-7 -9 M459 354 l-8 -10 M469 360 l-8 -10 M553 339 l7 -8 M547 343 l7 -8', '#ce7e91', 1.05)
    ]};
  }

  function project() {
    const fps = 24, frames = 60;
    return {version: 2, fps, resolution:[1280,720], shots:[{
      name:'Сумерки · разворот', background:'solid', duration:frames / fps,
      camera:{zoom:1.03, x:-.02},
      cameraKeys:[{time:frames / fps, zoom:1.19, x:-.023, y:.03, easing:'smooth'}],
      effects:{vignette:.22, warmth:.06},
      cels:[
        {name:'Город', front:false, frames:[{frame:0, asset:'@turn/background'}]},
        {name:'Разворот и реакция', frames:Array.from({length:frames}, (_, index) => ({frame:index, drawing:frame(index / fps)}))}
      ]
    }]};
  }
  return {project};
})();
