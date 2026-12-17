const stories = [
  { title: 'Johnny Builds to Mars', subtitle: 'A rocketship story', type: 'rocket', pages: 7 },
  { title: 'The Forest That Hummed', subtitle: 'A woodland story', type: 'forest', pages: 2 },
  { title: 'Milo & the Moon', subtitle: 'A night-time story', type: 'moon', pages: 2 },
  { title: 'The Ocean in a Teacup', subtitle: 'A tiny tidepool story', type: 'ocean', pages: 2 },
  { title: 'Cloud Soup', subtitle: 'A sky-high story', type: 'cloud', pages: 2 },
  { title: 'A new world is coming soon.', subtitle: 'This story is coming next.', type: 'coming', pages: 0 }
];

const shelf = document.querySelector('#book-shelf');
const reader = document.querySelector('#reader');
const stage = document.querySelector('#reader-stage');
const trash = document.querySelector('#trash-bin');
const counter = document.querySelector('#page-counter');
const hint = document.querySelector('#reader-hint');
const toast = document.querySelector('#toast');
const soundToggle = document.querySelector('#sound-toggle');
let currentStory = stories[0], pageIndex = 0, dragging = false, startX = 0, soundOn = true, audioContext, ambientGain, ambientOsc;
const rocketParts = { nose: false, window: false, fin: false, flame: false };

function getAudio() { if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)(); if (audioContext.state === 'suspended') audioContext.resume(); return audioContext; }
function tone(freq, duration, type = 'sine', volume = .08, delay = 0) { const ctx = getAudio(), now = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain(); osc.type = type; osc.frequency.setValueAtTime(freq, now); osc.frequency.exponentialRampToValueAtTime(Math.max(45, freq * .72), now + duration); gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(volume, now + .012); gain.gain.exponentialRampToValueAtTime(.0001, now + duration); osc.connect(gain).connect(ctx.destination); osc.start(now); osc.stop(now + duration + .03); }
function noise(duration = .18, volume = .08, delay = 0) { const ctx = getAudio(), length = Math.floor(ctx.sampleRate * duration), buffer = ctx.createBuffer(1, length, ctx.sampleRate), data = buffer.getChannelData(0); for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length); const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain(), now = ctx.currentTime + delay; source.buffer = buffer; filter.type = 'lowpass'; filter.frequency.setValueAtTime(1600, now); filter.frequency.exponentialRampToValueAtTime(260, now + duration); gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(volume, now + .01); gain.gain.exponentialRampToValueAtTime(.0001, now + duration); source.connect(filter).connect(gain).connect(ctx.destination); source.start(now); }
function startAmbient() { if (!soundOn || ambientOsc) return; const ctx = getAudio(); ambientOsc = ctx.createOscillator(); ambientGain = ctx.createGain(); const filter = ctx.createBiquadFilter(); ambientOsc.type = 'sine'; ambientOsc.frequency.value = 58; filter.type = 'lowpass'; filter.frequency.value = 180; ambientGain.gain.value = .018; ambientOsc.connect(filter).connect(ambientGain).connect(ctx.destination); ambientOsc.start(); }
function stopAmbient() { if (ambientOsc) { ambientOsc.stop(); ambientOsc.disconnect(); ambientOsc = null; ambientGain = null; } }
function playSound(kind = 'tap') {
  if (!soundOn) return;
  const sounds = {
    tap: () => { tone(620, .07, 'sine', .045); tone(920, .09, 'sine', .03, .035); },
    click: () => { tone(330, .08, 'triangle', .06); tone(180, .14, 'sine', .035, .035); },
    pump: () => { tone(110, .15, 'square', .05); tone(250, .18, 'triangle', .045, .06); },
    whoosh: () => { noise(.3, .055); tone(180, .3, 'sine', .025); },
    crumple: () => { noise(.22, .12); tone(82, .24, 'sawtooth', .05); },
    success: () => { tone(392, .18, 'sine', .05); tone(523, .22, 'sine', .05, .1); tone(784, .35, 'sine', .045, .2); },
    chime: () => { tone(660, .22, 'sine', .045); tone(880, .26, 'sine', .04, .1); tone(1320, .35, 'sine', .03, .2); }
  };
  (sounds[kind] || sounds.tap)();
}
function renderShelf() {
  shelf.innerHTML = stories.map((story, i) => `<article class="book-card" tabindex="0" data-index="${i}" aria-label="Open ${story.title}"><div class="card-art card-${story.type}"><span class="card-spark">${story.type === 'coming' ? '✦' : '✳'}</span><h3>${story.title}</h3><p>${story.subtitle}</p></div></article>`).join('');
  shelf.querySelectorAll('.book-card').forEach(card => { card.addEventListener('click', () => openStory(stories[Number(card.dataset.index)])); card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') openStory(stories[Number(card.dataset.index)]); }); });
}
function openStory(story) { if (!story.pages) { showToast('That story is still being folded.'); return; } getAudio(); startAmbient(); playSound('chime'); currentStory = story; pageIndex = 0; reader.classList.add('open'); reader.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; renderPage(); }

function renderPage() {
  const isCover = pageIndex === 0;
  counter.textContent = isCover ? 'COVER' : `${String(pageIndex).padStart(2, '0')} / ${String(currentStory.pages).padStart(2, '0')}`;
  hint.style.opacity = '1';
  let markup = '';
  if (isCover) markup = `<div class="page cover" id="active-page"><div class="cover-circle"></div><div class="cover-title"><span class="tiny">a storybox original</span><h2>Johnny<br /><em>Builds</em> to<br />Mars</h2><p>Written for curious hands</p></div><button class="cover-rocket-button" id="cover-launch" aria-label="Wake the rocket engines"><span class="cover-rocket" role="img" aria-label="Rocket illustration"></span></button><span class="cover-prompt">Tap the rocket<br />to wake it up</span></div>`;
  else if (pageIndex === 1) markup = `<div class="page inside" id="active-page"><div class="page-copy"><span class="chapter">Chapter one · The big idea</span><h2>Every big<br />journey starts<br />with a <em>small</em><br />idea.</h2><p>Johnny drew a rocket on the back of his homework. It needed a window, a snack shelf, and just enough room for one very brave explorer.</p></div><div class="page-art"><div class="small-rocket" role="img" aria-label="Rocket illustration"></div></div></div>`;
  else if (pageIndex === 2) markup = `<div class="page interactive-page workshop-page" id="active-page"><span class="chapter">Chapter two · The garage</span><h2>Johnny can build<br /><em>his own rocket.</em></h2><div class="interactive-layout"><div class="interaction-art rocket-workbench"><div class="rocket-model" id="build-rocket"><span class="rocket-nose rocket-piece-nose"></span><span class="rocket-body"></span><span class="rocket-window rocket-piece-window"></span><span class="rocket-fin rocket-fin-left rocket-piece-fin"></span><span class="rocket-fin rocket-fin-right"></span><span class="rocket-flame rocket-piece-flame"></span></div><span class="workbench-label">JOHNNY'S GARAGE</span></div><div><p class="page-copy-text">The rocket is waiting for its parts. Pick one from the workbench and snap it into place.</p><div class="build-progress"><span id="build-status">0 / 4 parts are attached.</span><span class="build-dots"><i></i><i></i><i></i><i></i></span></div><div class="interaction-controls"><button class="action-button part-button" data-action="nose"><strong>Nose cone</strong><small>Point the way</small></button><button class="action-button part-button" data-action="window"><strong>Window</strong><small>See the stars</small></button><button class="action-button part-button" data-action="fin"><strong>Gold fins</strong><small>Keep it steady</small></button><button class="action-button part-button" data-action="flame"><strong>Flame</strong><small>Give it zoom</small></button></div></div></div></div>`;
  else if (pageIndex === 3) markup = `<div class="page interactive-page fuel-page" id="active-page"><span class="chapter">Chapter three · The space stop</span><h2>Johnny stops at the station<br /><em>to refuel.</em></h2><div class="interactive-layout"><div class="interaction-art space-station-art"><div class="planet-ring"></div><div class="station-orbit">◎</div><div class="station-door"></div><div class="station-attendant" aria-label="Space station attendant"><span class="attendant-head"></span><span class="attendant-body"></span><span class="attendant-arm"></span><span class="attendant-nozzle"></span></div><div class="fuel-hose"><span class="hose-nozzle"></span><span class="hose-connector"></span></div><div class="interaction-rocket parked-rocket" id="fuel-rocket" role="img" aria-label="Rocket illustration"><span class="fuel-port"></span><span class="rocket-attachment attachment-nose" data-part="nose"></span><span class="rocket-attachment attachment-window" data-part="window"></span><span class="rocket-attachment attachment-fin-left" data-part="fin"></span><span class="rocket-attachment attachment-fin-right" data-part="fin"></span><span class="rocket-attachment attachment-flame" data-part="flame"></span></div><div class="space-pump"><span>✦</span><b>FUEL</b></div><div class="dock-line"></div></div><div><p class="page-copy-text">Johnny spotted a glowing gas station floating between the planets. First, dock the rocket. Then tap the pump to fill its tank.</p><div class="build-state" id="build-state">Your rocket has 0 parts installed.</div><button class="action-button dock-button" id="dock-rocket"><strong>Dock at station</strong><small>Park the rocket safely</small></button><div class="fuel-wrap"><div class="fuel-label"><span>Moonberry fuel</span><span id="fuel-number">0%</span></div><div class="fuel-track"><div class="fuel-fill" id="fuel-fill"></div></div></div><button class="primary-button" id="pump-fuel" disabled>Dock first <span>↗</span></button></div></div></div>`;
  else if (pageIndex === 4) markup = `<div class="page choice-page" id="active-page"><span class="chapter">Chapter four · The route</span><h2>Where should Johnny<br /><em>build first?</em></h2><p class="page-copy-text">The stars blinked. Two paths opened up in the control panel.</p><div class="choice-grid"><button class="choice" data-choice="moon"><span class="choice-icon">☾</span><b>Circle the moon</b><p>Low gravity means giant jumps and very floaty tools.</p></button><button class="choice" data-choice="mars"><span class="choice-icon">✦</span><b>Go to Mars</b><p>Red dust, big dreams, and a view of the whole universe.</p></button></div></div>`;
  else if (pageIndex === 5) markup = `<div class="page interactive-page stars-page" id="active-page"><div class="star-field"></div><div class="page-copy"><span class="chapter">Chapter five · The quiet dark</span><h2>Johnny realizes<br /><em>that he is lost.</em></h2><p>The rocket drifted past a sleepy satellite. “Hello?” whispered Johnny. A tiny light blinked back. Tap it to follow the signal home.</p></div><button class="signal-button" id="signal-button" aria-label="Follow the blinking signal">✦</button></div>`;
  else if (pageIndex === 6) markup = `<div class="page inside landing-page" id="active-page"><div class="page-copy"><span class="chapter">Chapter six · Touchdown</span><h2>Johnny sees the red dust<br /><em>and receives a big hello.</em></h2><p>Johnny landed on Mars just before breakfast. He planted a flag, waved at the Earth, and discovered that Mars has the best sunsets.</p><button class="primary-button" id="plant-flag">Plant the flag</button></div><div class="mars-art"><div class="johnny-astronaut" role="img" aria-label="Johnny astronaut illustration"></div><div class="mars-flag"></div><div class="flag-pole"></div><span class="mars-ground-mark">✦</span></div></div>`;
  else markup = `<div class="page cover" id="active-page" style="background:#718d64"><div class="cover-title"><span class="tiny">the end · for now</span><h2>Johnny is ready<br /><em>to travel to Mars and beyond.</em></h2><p>Every adventure starts with a brave little idea.</p></div><div class="cover-rocket" role="img" aria-label="Rocket illustration"></div></div>`;
  stage.innerHTML = markup;
  if (pageIndex === 3) document.querySelector('.space-station-art')?.insertAdjacentHTML('beforeend', '<svg class="fuel-connection" aria-hidden="true"><line id="fuel-line" x1="0" y1="0" x2="0" y2="0"></line><circle id="fuel-line-start" cx="0" cy="0" r="5"></circle><circle id="fuel-line-end" cx="0" cy="0" r="7"></circle><g id="fuel-chunks"></g></svg>');
  bindInteractions();
}
function buildCount() { return Object.values(rocketParts).filter(Boolean).length; }
function positionFuelLine() {
  const scene = document.querySelector('.space-station-art'), nozzle = document.querySelector('.attendant-nozzle'), port = document.querySelector('.fuel-port'), line = document.querySelector('#fuel-line');
  if (!scene || !nozzle || !port || !line) return;
  const box = scene.getBoundingClientRect(), a = nozzle.getBoundingClientRect(), b = port.getBoundingClientRect();
  const x1 = a.left + a.width / 2 - box.left, y1 = a.top + a.height / 2 - box.top, x2 = b.left + b.width / 2 - box.left, y2 = b.top + b.height / 2 - box.top;
  line.setAttribute('x1', x1); line.setAttribute('y1', y1); line.setAttribute('x2', x2); line.setAttribute('y2', y2);
  document.querySelector('#fuel-line-start')?.setAttribute('cx', x1); document.querySelector('#fuel-line-start')?.setAttribute('cy', y1); document.querySelector('#fuel-line-end')?.setAttribute('cx', x2); document.querySelector('#fuel-line-end')?.setAttribute('cy', y2);
  const chunks = document.querySelector('#fuel-chunks');
  if (chunks) { const path = `M ${x1} ${y1} L ${x2} ${y2}`; chunks.innerHTML = Array.from({ length: 5 }, (_, index) => `<circle class="fuel-chunk" r="5"><animateMotion dur=".9s" begin="${index * .18}s" repeatCount="indefinite" path="${path}"></animateMotion></circle>`).join(''); }
}
function applyBuildState(active) {
  const model = active.querySelector('#build-rocket');
  if (model) Object.keys(rocketParts).forEach(part => model.classList.toggle(`has-${part}`, rocketParts[part]));
  active.querySelectorAll('.part-button').forEach(button => button.classList.toggle('selected', rocketParts[button.dataset.action]));
  const status = active.querySelector('#build-status'); if (status) status.textContent = `Your rocket has ${buildCount()} of 4 parts attached.`;
  active.querySelectorAll('.build-dots i').forEach((dot, index) => dot.classList.toggle('filled', index < buildCount()));
  const state = active.querySelector('#build-state'); if (state) { state.textContent = `Your rocket has ${buildCount()} parts installed.`; state.classList.toggle('complete', buildCount() === 4); }
  const rocket = active.querySelector('.parked-rocket'); if (rocket) rocket.classList.toggle('built-rocket', buildCount() === 4);
  active.querySelectorAll('.rocket-attachment').forEach(part => part.classList.toggle('attached', rocketParts[part.dataset.part]));
}
function bindInteractions() {
  const active = document.querySelector('#active-page'); active.addEventListener('pointerdown', startDrag); applyBuildState(active);
  active.querySelectorAll('[data-choice]').forEach(choice => choice.addEventListener('click', e => { e.currentTarget.classList.add('selected'); playSound('success'); showToast(`${e.currentTarget.dataset.choice === 'mars' ? 'Mars' : 'The moon'} it is! Now toss this page.`); }));
  const coverLaunch = active.querySelector('#cover-launch');
  if (coverLaunch) coverLaunch.addEventListener('click', () => { coverLaunch.classList.add('launched'); playSound('whoosh'); showToast('The engines are awake, and Johnny is ready.'); });
  const parts = active.querySelectorAll('[data-action]');
  parts.forEach(button => button.addEventListener('click', e => {
    const part = e.currentTarget.dataset.action; const rocket = document.querySelector('#build-rocket');
    rocketParts[part] = true; e.currentTarget.classList.add('selected'); if (rocket) rocket.classList.add(`has-${part}`); applyBuildState(active); playSound(part === 'flame' ? 'success' : 'click');
    showToast(buildCount() === 4 ? 'The rocket is complete, and it is ready for launch.' : `The ${part} is now attached to the rocket.`);
  }));
  const pump = document.querySelector('#pump-fuel');
  const dock = document.querySelector('#dock-rocket');
  if (pump && dock) {
    let fuel = 0;
    dock.addEventListener('click', () => { dock.classList.add('selected'); dock.querySelector('strong').textContent = '✓ Rocket docked'; dock.querySelector('small').textContent = 'Welcome to Orbit Fuel'; pump.disabled = false; pump.textContent = 'Pump fuel ↗'; const rocket = document.querySelector('#fuel-rocket'); const station = document.querySelector('.space-station-art'); rocket.classList.add('touching-down'); station.classList.add('station-active'); setTimeout(() => { rocket.classList.add('docked'); station.classList.add('attendant-out'); }, 650); setTimeout(() => { station.classList.add('hose-ready'); positionFuelLine(); }, 1200); playSound('success'); showToast('Johnny has touched down, and the fuel attendant is on the way.'); });
    pump.addEventListener('click', () => { if (pump.disabled) return; fuel = Math.min(100, fuel + 20); document.querySelector('#fuel-fill').style.width = `${fuel}%`; document.querySelector('#fuel-number').textContent = `${fuel}%`; const rocket = document.querySelector('#fuel-rocket'); const station = document.querySelector('.space-station-art'); rocket.classList.remove('fueling'); void rocket.offsetWidth; rocket.classList.add('fueling'); station.classList.add('hose-ready', 'fueling-now'); positionFuelLine(); rocket.classList.toggle('boost', fuel === 100); playSound(fuel === 100 ? 'success' : 'pump'); if (fuel === 100) showToast('The tank is full, and the fuel attendant has helped Johnny get ready.'); });
  }
  const signal = document.querySelector('#signal-button'); if (signal) signal.addEventListener('click', () => { signal.classList.add('found'); playSound('chime'); showToast('A friendly star led Johnny home.'); });
  const flag = document.querySelector('#plant-flag'); if (flag) flag.addEventListener('click', () => { const mars = document.querySelector('.mars-art'); flag.textContent = 'Planting…'; flag.disabled = true; mars.classList.add('planting'); playSound('click'); setTimeout(() => { mars.classList.add('planted'); flag.textContent = 'Flag planted! ✦'; playSound('success'); showToast('Johnny planted the first flag on Mars!'); }, 900); });
}
function startDrag(e) { if (e.target.closest('button')) return; dragging = true; startX = e.clientX; const page = e.currentTarget; page.classList.add('dragging'); page.setPointerCapture(e.pointerId); page.addEventListener('pointermove', dragPage); page.addEventListener('pointerup', endDrag, { once: true }); }
function dragPage(e) { if (!dragging) return; const page = e.currentTarget, dx = e.clientX - startX; page.style.transform = `translate(${dx}px, ${Math.abs(dx) * .04}px) rotate(${dx * .04}deg)`; page.style.opacity = String(Math.max(.32, 1 - Math.abs(dx) / 650)); if (Math.abs(dx) > 230) trash.classList.add('hot'); else trash.classList.remove('hot'); }
function endDrag(e) { const page = e.currentTarget, dx = e.clientX - startX; dragging = false; page.classList.remove('dragging'); page.removeEventListener('pointermove', dragPage); trash.classList.remove('hot'); if (Math.abs(dx) > 230) { playSound('crumple'); page.style.transform = `translate(${dx > 0 ? 110 : -110}vw, 40px) rotate(${dx > 0 ? 35 : -35}deg)`; page.style.opacity = '0'; hint.style.opacity = '0'; setTimeout(() => { if (pageIndex < currentStory.pages) { pageIndex++; renderPage(); playSound('whoosh'); } else { closeReader(); showToast('You reached the end, and that was quite a ride.'); } }, 260); } else { page.style.transform = ''; page.style.opacity = ''; } }
function closeReader() { stopAmbient(); reader.classList.remove('open'); reader.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; }
function showToast(message) { toast.textContent = message; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2600); }

soundToggle.addEventListener('click', () => { soundOn = !soundOn; soundToggle.setAttribute('aria-pressed', String(soundOn)); soundToggle.setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on'); soundToggle.querySelector('span').textContent = soundOn ? 'Sound on' : 'Sound off'; if (soundOn) { startAmbient(); playSound('chime'); } else stopAmbient(); });
document.querySelector('#open-featured').addEventListener('click', () => openStory(stories[0]));
document.querySelector('#close-reader').addEventListener('click', closeReader);
document.querySelector('#prev-shelf').addEventListener('click', () => shelf.scrollBy({ left: -450, behavior: 'smooth' }));
document.querySelector('#next-shelf').addEventListener('click', () => shelf.scrollBy({ left: 450, behavior: 'smooth' }));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && reader.classList.contains('open')) closeReader(); });
renderShelf();
