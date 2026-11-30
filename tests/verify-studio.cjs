const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'animescript-test-'));
const downloads = path.join(directory, 'downloads');
fs.mkdirSync(downloads);
const chrome = process.env.ANIMESCRIPT_TEST_BROWSER || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find(candidate => fs.existsSync(candidate));
if (!chrome) throw new Error('Set ANIMESCRIPT_TEST_BROWSER to the Chrome or Edge executable');
const browser = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--autoplay-policy=no-user-gesture-required',
  '--disable-background-networking', '--remote-debugging-pipe', '--user-data-dir=' + path.join(directory, 'profile'),
  '--window-size=1440,1050', 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true});
browser.stderr.on('data', bytes => process.stderr.write(bytes));
let seq = 0;
let buffer = Buffer.alloc(0);
const pending = new Map();
const errors = [];
browser.on('exit', code => {
  for (const {reject} of pending.values()) reject(Error('Chrome exit ' + code));
  pending.clear();
});
browser.stdio[4].on('data', bytes => {
  buffer = Buffer.concat([buffer, bytes]);
  let end;
  while ((end = buffer.indexOf(0)) >= 0) {
    const item = JSON.parse(buffer.subarray(0, end).toString());
    buffer = buffer.subarray(end + 1);
    if (item.method === 'Runtime.exceptionThrown') errors.push(item.params.exceptionDetails.exception?.description);
    if (!item.id) continue;
    const {resolve, reject} = pending.get(item.id);
    pending.delete(item.id);
    if (item.error) reject(Error(JSON.stringify(item.error)));
    else resolve(item.result);
  }
});
function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, {resolve, reject});
    browser.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0');
  });
}
async function waitFor(fn, description, timeout = 7000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await fn()) return;
    await new Promise(resolve => setTimeout(resolve, 75));
  }
  assert.fail('Timed out: ' + description);
}
const watchdog = setTimeout(() => { browser.kill(); process.exit(1); }, 65000);
(async () => {
  try {
    const {targetId} = await send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
    const call = (method, params) => send(method, params, sessionId);
    const evaluate = async expression => {
      const r = await call('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true, userGesture: true});
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const screenshot = async name => {
      const result = await call('Page.captureScreenshot', {format: 'png'});
      fs.writeFileSync(path.join(directory, name), Buffer.from(result.data, 'base64'));
    };
    const upload = async (id, file) => {
      const {root} = await call('DOM.getDocument');
      const {nodeId} = await call('DOM.querySelector', {nodeId: root.nodeId, selector: '#' + id});
      await call('DOM.setFileInputFiles', {nodeId, files: [file]});
    };
    await send('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: downloads});
    await call('Runtime.enable');
    await call('Page.enable');
    await call('Page.navigate', {url: pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href});
    await waitFor(() => evaluate('document.querySelector("#version")?.textContent === "V2"'), 'studio startup');
    assert.equal(await evaluate('document.querySelector("#tracks").childElementCount'), 3);
    assert.equal(await evaluate('document.querySelector("#stage").width'), 1280);
    await screenshot('studio.png');
    await call('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: true});
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
    await call('Emulation.clearDeviceMetricsOverride');
    await evaluate('document.querySelector("#tracks").children[1].click()');
    assert.equal(await evaluate('document.querySelector("#shotName").textContent'), 'Ответ Рэна');
    const firstFrame = await evaluate('document.querySelector("canvas").toDataURL()');
    await evaluate('document.querySelector("#play").click()');
    await waitFor(async () => (await evaluate('Number(document.querySelector("#seek").value)')) > 4.5, 'playback');
    await evaluate('document.querySelector("#play").click()');
    assert.notEqual(await evaluate('document.querySelector("canvas").toDataURL()'), firstFrame);
    await screenshot('closeup.png');
    await evaluate('document.querySelector("#frame").click()');
    await waitFor(() => fs.existsSync(path.join(downloads, 'anime-frame.png')), 'PNG download');
    await evaluate('document.querySelector("#saveProject").click()');
    const projectFile = path.join(downloads, 'anime-project.json');
    await waitFor(() => fs.existsSync(projectFile), 'project download');
    assert.equal(JSON.parse(fs.readFileSync(projectFile, 'utf8')).scene.version, 2);
    await evaluate('document.querySelector("#editor").value="{broken"; document.querySelector("#apply").click()');
    assert.equal(await evaluate('document.querySelector("#validation").classList.contains("error")'), true);
    assert.equal(await evaluate('document.querySelector("#tracks").childElementCount'), 3);
    await upload('projectFile', projectFile);
    await waitFor(() => evaluate('document.querySelector("#status").textContent === "Проект открыт"'), 'project reload');
    const gesture = await evaluate(`(() => {
      const source = AnimeDemo.gesture();
      const actor = AnimeEngine.compile(source).shots[0].actors[0];
      const end = time => AnimeEngine.actorPose(actor, time).get('handR');
      const initial = end(0);
      const original = AnimeEngine.pose(actor.rig.order, actor.bones, 0).get('handR');
      const reached = end(1.4);
      const moving = end(2);
      const far = structuredClone(source);
      const farTarget = far.shots[0].actors[0].ik[0];
      Object.assign(farTarget, {target: {x: 1000, y: -310}, keys: [], weight: 1, bend: -1});
      const stretched = AnimeEngine.actorPose(AnimeEngine.compile(far).shots[0].actors[0], 0);
      const shoulder = stretched.get('armR'), elbow = stretched.get('elbowR'), wrist = stretched.get('handR');
      const invalid = structuredClone(source);
      invalid.shots[0].actors[0].ik[0].chain = ['body', 'elbowR', 'handR'];
      let error = '';
      try { AnimeEngine.compile(invalid); } catch (problem) { error = problem.message; }
      document.querySelector('#preset').value = 'gesture';
      document.querySelector('#loadPreset').click();
      const seek = document.querySelector('#seek');
      seek.value = 1.4;
      seek.dispatchEvent(new Event('input'));
      const art = document.querySelector('#stage');
      const before = art.toDataURL();
      const overlay = document.querySelector('#skeleton');
      document.querySelector('#rigPreview').click();
      const pixels = overlay.getContext('2d').getImageData(0,0,overlay.width,overlay.height).data;
      return {
        originalPose: JSON.stringify(initial) === JSON.stringify(original),
        errors: [Math.hypot(reached.x - 121, reached.y + 354), Math.hypot(moving.x - 142, moving.y + 336)],
        lengths: [Math.hypot(shoulder.x - elbow.x, shoulder.y - elbow.y),
          Math.hypot(elbow.x - wrist.x, elbow.y - wrist.y),
          Math.hypot(shoulder.x - wrist.x, shoulder.y - wrist.y)],
        invalidChain: error,
        overlay: !overlay.hidden && pixels.some((value, index) => index % 4 === 3 && value !== 0),
        sameArt: before === art.toDataURL(),
        samePosition: ['x','y','width','height'].every(k => art.getBoundingClientRect()[k] === overlay.getBoundingClientRect()[k])
      };
    })()`);
    assert.ok(gesture.originalPose);
    assert.ok(gesture.errors.every(error => error < 1e-6));
    assert.ok(gesture.lengths.every((length, index) => Math.abs(length - [62, 47, 109][index]) < 1e-6));
    assert.match(gesture.invalidChain, /ik\[0\]\.chain/);
    assert.ok(gesture.overlay && gesture.sameArt && gesture.samePosition);
    await screenshot('gesture.png');
    await evaluate('document.querySelector("#rigPreview").click()');
    const visual = await evaluate(`(() => {
      const el = id => document.getElementById(id);
      const source = () => JSON.parse(el('editor').value);
      el('toolsToggle').click();
      el('editMode').value = 'camera';
      el('editMode').dispatchEvent(new Event('change'));
      el('pose-zoom').value = 1.9;
      el('editKey').click();
      const atTime = () => source().shots[0].cameraKeys.find(key => Math.abs(key.time - 1.4) < 1e-6);
      const created = atTime()?.zoom;
      el('editUndo').click();
      const undone = !atTime();
      el('editRedo').click();
      const redone = atTime()?.zoom;
      el('nextKey').click();
      const forwarded = +el('seek').value;
      el('previousKey').click();
      const rewound = +el('seek').value;
      el('editDelete').click();
      const deleted = !atTime();
      el('motionPreset').value = 'blink';
      el('motionLength').value = .2;
      el('addMotion').click();
      const generated = source().shots[0].actors[0].face.some(key => key.blink === 1 && Math.abs(key.time - 1.49) < 1e-6);
      const applied = el('editor').value;
      el('editor').value += ' ';
      el('editor').dispatchEvent(new Event('input'));
      const protectedDraft = el('editKey').disabled && el('addMotion').disabled;
      el('editor').value = applied;
      el('editor').dispatchEvent(new Event('input'));
      el('createTarget').click();
      const actor = source().shots[0].actors[0];
      return {created, undone, redone, forwarded, rewound, deleted, generated, protectedDraft,
        chains: actor.ik.length, mode: el('editMode').value, selected: el('editPart').value,
        selectedTip: el('editPart').selectedOptions[0].text, newTip: actor.ik[1]?.chain[2],
        target: actor.ik[1]?.target};
    })()`);
    assert.equal(visual.created, 1.9);
    assert.ok(visual.undone && visual.deleted && visual.generated && visual.protectedDraft);
    assert.equal(visual.redone, 1.9);
    assert.equal(visual.forwarded, 5);
    assert.equal(visual.rewound, 1.4);
    assert.equal(visual.chains, 2);
    assert.equal(visual.mode, 'ik');
    assert.equal(visual.selected, '1');
    assert.equal(visual.selectedTip, visual.newTip);
    await evaluate('document.querySelector("#stage").scrollIntoView({block: "start"})');
    const handle = await evaluate(`(() => {
      const button = document.querySelector('#positionHandle');
      const rect = button.getBoundingClientRect();
      return {x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, hidden: button.hidden};
    })()`);
    assert.ok(!handle.hidden);
    await call('Input.dispatchMouseEvent', {type: 'mousePressed', x: handle.x, y: handle.y, button: 'left', clickCount: 1});
    await call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: handle.x + 30, y: handle.y - 20, button: 'left', buttons: 1});
    await call('Input.dispatchMouseEvent', {type: 'mouseReleased', x: handle.x + 30, y: handle.y - 20, button: 'left', clickCount: 1});
    const dragged = await evaluate(`JSON.parse(document.querySelector('#editor').value).shots[0].actors[0].ik[1].keys[0]`);
    assert.ok(dragged.x > visual.target.x + 5 && dragged.x < visual.target.x + 35);
    assert.ok(dragged.y < visual.target.y - 5 && dragged.y > visual.target.y - 30);
    await evaluate('document.querySelector("#visualEditor").scrollIntoView({block: "center"})');
    await screenshot('visual-tools.png');
    await evaluate('document.querySelector("#visualEditor").open = false');
    const texture = path.join(directory, 'texture.png');
    const textureURL = await evaluate(`(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 16;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ff007f';
      ctx.fillRect(0, 0, 16, 16);
      return c.toDataURL();
    })()`);
    fs.writeFileSync(texture, Buffer.from(textureURL.split(',')[1], 'base64'));
    await upload('assetFiles', texture);
    await waitFor(() => evaluate('document.querySelector("#assetsList").textContent.includes("texture.png")'), 'texture load');
    const testedMesh = await evaluate(`(() => {
      const mesh = {asset: 'texture.png', vertices: [
        [-100,-200,0,0,{root:1}], [-100,0,0,1,{root:1}],
        [100,-200,1,0,{tip:1}], [100,0,1,1,{tip:1}]
      ], triangles: [[0, 1, 2], [2, 1, 3]]};
      const s = {version: 2, fps: 24, resolution: [400,400], rigs: {
        sample: {height: 400, bones: [{id:'tip',parent:'root',x:100},{id:'root'}], parts: [{mesh}]}
      }, shots: [{duration:2, background:'solid', effects:{vignette:0},
        actors:[{rig:'sample',base:{x:.5,y:.72},bones:{tip:[{time:1,y:-80}]}}]}]};
      const data = AnimeEngine.compile(s);
      const actor = data.shots[0].actors[0];
      const points = AnimeEngine.skin(actor.rig.parts[0].mesh, AnimeEngine.pose(actor.rig.order, actor.bones, 1));
      document.querySelector('#editor').value = JSON.stringify(s);
      document.querySelector('#apply').click();
      const c = document.querySelector('canvas');
      const pixel = [...c.getContext('2d').getImageData(250, 141, 1, 1).data];
      const seek = document.querySelector('#seek');
      seek.value = 1;
      seek.dispatchEvent(new Event('input'));
      const movedPixel = [...c.getContext('2d').getImageData(250, 50, 1, 1).data];
      return {points, pixel, movedPixel};
    })()`);
    assert.equal(testedMesh.points[0].y, -200);
    assert.equal(testedMesh.points[2].y, -280);
    assert.deepEqual(testedMesh.pixel, [255, 0, 127, 255]);
    assert.deepEqual(testedMesh.movedPixel, [255, 0, 127, 255]);
    await evaluate('document.querySelector("#preset").value="legacy"; document.querySelector("#loadPreset").click()');
    assert.equal(await evaluate('document.querySelector("#version").textContent'), 'V1');
    const soundFile = path.join(directory, 'tone.wav');
    const audio = Buffer.alloc(44 + 16000);
    audio.write('RIFF', 0); audio.writeUInt32LE(audio.length - 8, 4); audio.write('WAVEfmt ', 8);
    audio.writeUInt32LE(16, 16); audio.writeUInt16LE(1, 20); audio.writeUInt16LE(1, 22);
    audio.writeUInt32LE(8000, 24); audio.writeUInt32LE(16000, 28); audio.writeUInt16LE(2, 32); audio.writeUInt16LE(16, 34);
    audio.write('data', 36); audio.writeUInt32LE(16000, 40);
    for (let i = 0; i < 8000; i++) audio.writeInt16LE(Math.round(3000 * Math.sin(i * 2 * Math.PI * 330 / 8000)), 44 + 2 * i);
    fs.writeFileSync(soundFile, audio);
    await upload('assetFiles', soundFile);
    await waitFor(() => evaluate('document.querySelector("#assetsList").textContent.includes("tone.wav")'), 'audio decode');
    await evaluate(`(() => {
      const s = AnimeDemo.episode();
      s.shots = [{duration: 1, background: 'station', audio: [{asset: 'tone.wav', start: .05, end: .8}]}];
      s.resolution = [640, 360];
      document.querySelector('#editor').value = JSON.stringify(s);
      document.querySelector('#apply').click();
      document.querySelector('#exportVideo').click();
    })()`);
    const webmFile = path.join(downloads, 'anime-scene.webm');
    try {
      await waitFor(() => fs.existsSync(webmFile), 'WebM download', 12000);
    } catch (error) {
      console.error(await evaluate(`({
        status: document.querySelector('#status').textContent,
        export: document.querySelector('#exportVideo').textContent,
        time: document.querySelector('#clock').textContent
      })`));
      throw error;
    }
    const webm = fs.readFileSync(webmFile);
    assert.equal(webm.subarray(0, 4).toString('hex'), '1a45dfa3');
    assert.ok(webm.includes('A_OPUS'));
    assert.ok(webm.length > 3000);
    await evaluate(`(() => {
      const $ = id => document.getElementById(id);
      window.testWrites = {bytes:0, aborted:false, closed:false};
      window.showSaveFilePicker = async () => ({createWritable: async () => ({
        write: async chunk => {testWrites.bytes += chunk.size;},
        abort: async () => {testWrites.aborted=true;},
        close: async () => {testWrites.closed=true;}
      })});
      $('editor').value = JSON.stringify({version:2, fps:24, resolution:[320,180],
        shots:Array.from({length:4},()=>({duration:60, background:'station'}))});
      $('apply').click();
      $('exportVideo').click();
    })()`);
    await waitFor(() => evaluate('testWrites.bytes > 0'), 'streamed WebM chunks');
    await evaluate('document.querySelector("#cancelVideo").click()');
    await waitFor(() => evaluate('testWrites.aborted && !testWrites.closed'), 'cancelled streamed export');
    await waitFor(() => evaluate('document.querySelector("#status").textContent === "Запись отменена."'), 'cancel completion');
    if (process.argv.includes('--demo')) {
      const demoDownloads = path.join(directory, 'demo');
      fs.mkdirSync(demoDownloads);
      await send('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: demoDownloads});
      await evaluate(`document.querySelector('#preset').value = 'episode';
        document.querySelector('#loadPreset').click();
        document.querySelector('#exportVideo').click();`);
      const demoFile = path.join(demoDownloads, 'anime-scene.webm');
      await waitFor(() => fs.existsSync(demoFile), 'complete demo WebM', 22000);
      const video = fs.readFileSync(demoFile);
      assert.ok(video.length > 100000);
      const usable = await evaluate(`new Promise((resolve, reject) => {
        const video = document.createElement('video');
        video.onloadeddata = () => resolve([video.videoWidth, video.videoHeight]);
        video.onerror = () => reject(Error('Exported video failed to decode'));
        video.src = ${JSON.stringify(pathToFileURL(demoFile).href)};
      })`);
      assert.deepEqual(usable, [1280, 720]);
      fs.copyFileSync(demoFile, path.resolve('last-train.webm'));
    }
    assert.deepEqual(errors, []);
    console.log('Passed: offline playback, visual keyframes, motion presets, rigging, PNG, V1, project round trip and WebM audio.');
    console.log('Screenshots and downloads: ' + directory);
  } catch (error) {
    console.error(error);
    console.error(errors);
    console.error('Test files: ' + directory);
    process.exitCode = 1;
  } finally {
    clearTimeout(watchdog);
    browser.kill();
  }
})();
