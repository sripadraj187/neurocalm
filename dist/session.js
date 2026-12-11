const questions = [
  'Could you tell us a little about yourself?',
  'What interested you in this role?',
  'Tell us about a time you worked through a difficult problem.',
  'How do you respond when you receive critical feedback?',
  'What would you like to ask the panel?',
];

const byId = id => document.getElementById(id);
const viewport = byId('viewport');
const canvas = byId('room');
const status = byId('session-status');
const question = byId('question-text');
const cardboard = byId('cardboard-toggle');
const voices = byId('voices');
const ambience = byId('room-tone');
const clock = byId('clock');
const volume = byId('volume');
const controls = Object.fromEntries(['start', 'next', 'pause', 'replay'].map(id => [id, byId(id)]));
const portrait = matchMedia('(orientation: portrait)');
const voiceBuffers = new Map();
let room;
let state = 'idle';
let active = 0;
let started = 0;
let savedTime = 0;
let lastTick = 0;
let tickTimer;
let audio;
let master;
let roomGain;
let currentVoice;
let voiceRevision = 0;
let stereo = false;
let trackMotion = false;
let gaze = null;
let gazeStart = 0;
let gazeLocked = false;
let pendingTracking;
let lookYaw = 0;

function report(message = '') {
  status.hidden = !message;
  status.textContent = message;
}

function setVRHint(message) {
  byId('vr-hint').textContent = message;
}

function refreshVRHint() {
  if (!stereo) return;
  if (portrait.matches) setVRHint('Rotate your phone to landscape.');
  else if (!trackMotion) setVRHint('Split-screen preview. Drag to look around.');
  else if (state === 'idle' || state === 'done') setVRHint('Look down and hold to begin.');
  else if (state === 'paused') setVRHint('Look up and hold to resume.');
  else setVRHint('Look down for next · look up to pause');
}

function elapsed() {
  return savedTime + (state === 'running' ? performance.now() - started : 0);
}

function showTime() {
  const ms = elapsed();
  const seconds = Math.floor(ms / 1000);
  byId('elapsed').value = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  room?.setTime(ms);
  if (state === 'running' && clock.checked && seconds > lastTick) tick();
  lastTick = seconds;
}

function display() {
  const running = state === 'running';
  const paused = state === 'paused';
  const sessionOpen = running || paused;
  controls.start.hidden = sessionOpen;
  controls.start.textContent = state === 'done' ? 'Practice again' : 'Begin practice';
  controls.next.hidden = !sessionOpen;
  controls.next.disabled = paused;
  controls.next.textContent = active === questions.length - 1 ? 'Finish session' : 'Next question';
  controls.pause.hidden = !sessionOpen;
  controls.pause.textContent = paused ? 'Resume' : 'Pause';
  controls.replay.hidden = !sessionOpen;
  controls.replay.disabled = paused || !voices.checked;
  byId('question-step').textContent = sessionOpen ? 'Panelist ' + (active + 1) + ' of ' + questions.length : state === 'done' ? 'Practice complete' : 'Ready when you are';
  question.textContent = sessionOpen ? questions[active] : state === 'done' ? 'You made it through the panel.' : 'Take a moment to look around.';
  for (const [index, line] of Array.from(document.querySelectorAll('.progress i')).entries()) {
    line.classList.toggle('filled', state === 'done' || sessionOpen && index <= active);
  }
  for (const caption of byId('vr-captions').children) {
    caption.textContent = paused ? 'Session paused' : question.textContent;
  }
  room?.setActive(sessionOpen ? active : -1, !!currentVoice && running);
  refreshVRHint();
  showTime();
}

function makeNoiseBuffer(seconds) {
  const frames = Math.ceil(audio.sampleRate * seconds);
  const sample = audio.createBuffer(1, frames, audio.sampleRate);
  const data = sample.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  return sample;
}

function unlockAudio() {
  if (!audio) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio = new Audio();
    master = audio.createGain();
    master.gain.value = Number(volume.value) / 100;
    master.connect(audio.destination);
    roomGain = audio.createGain();
    roomGain.gain.value = 0;
    roomGain.connect(master);
    const noise = audio.createBufferSource();
    noise.buffer = makeNoiseBuffer(4);
    noise.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 105;
    noise.connect(filter);
    filter.connect(roomGain);
    noise.start();
  }
  if (audio.state === 'suspended') {
    audio.resume().catch(() => report('Audio is unavailable. You can still read and answer each question.'));
  }
}

function syncAudio() {
  if (!audio) return;
  master.gain.setTargetAtTime(Number(volume.value) / 100, audio.currentTime, .025);
  roomGain.gain.setTargetAtTime(state === 'running' && ambience.checked ? .085 : 0, audio.currentTime, .035);
}

function tick() {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(1370, now);
  oscillator.frequency.exponentialRampToValueAtTime(780, now + .034);
  const tap = audio.createGain();
  tap.gain.setValueAtTime(.06, now);
  tap.gain.exponentialRampToValueAtTime(.0001, now + .04);
  const pan = audio.createStereoPanner();
  pan.pan.value = Math.max(-.95, Math.min(.95, Math.sin(lookYaw) * .72));
  oscillator.connect(tap);
  tap.connect(pan);
  pan.connect(master);
  oscillator.start(now);
  oscillator.stop(now + .045);
}

function stopVoice() {
  voiceRevision++;
  currentVoice?.stop();
  currentVoice = undefined;
  room?.setActive(state === 'running' ? active : -1, false);
}

async function sayQuestion() {
  stopVoice();
  if (state !== 'running' || !voices.checked || !audio) return;
  const revision = voiceRevision;
  const seat = active;
  if (!voiceBuffers.has(seat)) {
    const response = fetch('./assets/panel-' + (seat + 1) + '.mp3').then(result => {
      if (!result.ok) throw new Error('Audio not available');
      return result.arrayBuffer();
    }).then(bytes => audio.decodeAudioData(bytes)).catch(error => {
      voiceBuffers.delete(seat);
      throw error;
    });
    voiceBuffers.set(seat, response);
  }

  try {
    const sound = await voiceBuffers.get(seat);
    if (revision !== voiceRevision || state !== 'running') return;
    const source = audio.createBufferSource();
    source.buffer = sound;
    const pan = audio.createStereoPanner();
    pan.pan.value = Math.max(-.85, Math.min(.85, (seat - 2) * .23 + Math.sin(lookYaw) * .65));
    source.connect(pan);
    pan.connect(master);
    currentVoice = source;
    room?.setActive(seat, true);
    source.onended = () => {
      if (currentVoice !== source) return;
      currentVoice = undefined;
      room?.setActive(seat, false);
    };
    source.start();
  } catch {
    if (revision === voiceRevision) report('The recording could not play. The question is shown above.');
  }
}

function begin() {
  unlockAudio();
  report();
  active = 0;
  savedTime = 0;
  lastTick = 0;
  started = performance.now();
  state = 'running';
  clearInterval(tickTimer);
  tickTimer = setInterval(showTime, 120);
  display();
  syncAudio();
  sayQuestion();
}

function pause() {
  if (state !== 'running') return;
  savedTime = elapsed();
  state = 'paused';
  clearInterval(tickTimer);
  stopVoice();
  syncAudio();
  display();
}

function resume() {
  if (state !== 'paused') return;
  unlockAudio();
  started = performance.now();
  state = 'running';
  tickTimer = setInterval(showTime, 120);
  display();
  syncAudio();
}

function advance() {
  if (state !== 'running') return;
  if (active < questions.length - 1) {
    active++;
    display();
    sayQuestion();
    return;
  }
  savedTime = elapsed();
  state = 'done';
  clearInterval(tickTimer);
  stopVoice();
  syncAudio();
  display();
}

controls.start.addEventListener('click', begin);
controls.next.addEventListener('click', advance);
controls.pause.addEventListener('click', () => { if (state === 'paused') resume(); else pause(); });
controls.replay.addEventListener('click', () => { unlockAudio(); sayQuestion(); });
voices.addEventListener('change', () => {
  if (!voices.checked) stopVoice();
  display();
});
ambience.addEventListener('change', syncAudio);
volume.addEventListener('input', syncAudio);

function look({ pitch, yaw, tracking, now }) {
  lookYaw = yaw;
  if (!stereo || !trackMotion || !tracking || portrait.matches) return;
  if (pendingTracking) {
    clearTimeout(pendingTracking);
    pendingTracking = undefined;
    refreshVRHint();
  }
  const action = pitch < -.34 && state !== 'paused' ? 'next' : pitch > .34 && (state === 'running' || state === 'paused') ? 'pause' : null;
  if (!action) {
    if (Math.abs(pitch) < .19) gazeLocked = false;
    if (gaze) refreshVRHint();
    gaze = null;
    return;
  }
  if (gazeLocked) return;
  if (gaze !== action) {
    gaze = action;
    gazeStart = now;
    setVRHint(action === 'pause' ? 'Hold to pause or resume…' : 'Hold to advance…');
  } else if (now - gazeStart > 1350) {
    gazeLocked = true;
    if (action === 'pause') {
      if (state === 'paused') resume(); else pause();
    } else if (state === 'idle' || state === 'done') begin();
    else advance();
  }
}

async function enterCardboard() {
  if (!room || stereo) return;
  unlockAudio();
  report();
  const Orientation = window.DeviceOrientationEvent;
  trackMotion = false;
  if (isSecureContext && Orientation && navigator.maxTouchPoints > 0) {
    try {
      trackMotion = typeof Orientation.requestPermission === 'function'
        ? await Orientation.requestPermission() === 'granted'
        : matchMedia('(pointer: coarse)').matches;
    } catch {
      trackMotion = false;
    }
  }
  stereo = true;
  viewport.classList.add('stereo');
  document.body.classList.add('stereo-active');
  byId('scene-mode').textContent = 'Cardboard mode';
  for (const id of ['exit-vr', 'center-vr', 'vr-hint', 'vr-captions']) byId(id).hidden = false;
  room.setStereo(true, trackMotion);
  if (trackMotion) {
    pendingTracking = setTimeout(() => {
      setVRHint('Waiting for motion data. Exit and allow access if your browser asks.');
    }, 2100);
  }
  refreshVRHint();
  byId('exit-vr').focus({ preventScroll: true });
}

function leaveCardboard() {
  if (!stereo) return;
  clearTimeout(pendingTracking);
  pendingTracking = undefined;
  stereo = false;
  gazeLocked = false;
  gaze = null;
  pause();
  viewport.classList.remove('stereo');
  document.body.classList.remove('stereo-active');
  byId('scene-mode').textContent = 'Screen mode';
  for (const id of ['exit-vr', 'center-vr', 'vr-hint', 'vr-captions']) byId(id).hidden = true;
  room?.setStereo(false);
  cardboard.focus({ preventScroll: true });
}

cardboard.addEventListener('click', enterCardboard);
byId('exit-vr').addEventListener('click', leaveCardboard);
byId('center-vr').addEventListener('click', () => { gazeLocked = true; room?.recenter(); });
byId('recenter').addEventListener('click', () => room?.recenter());
portrait.addEventListener('change', () => {
  if (stereo) room?.setStereo(true, trackMotion);
  refreshVRHint();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && stereo) leaveCardboard();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', pause);

async function loadRoom() {
  try {
    const { mountRoom } = await import('./room.js');
    canvas.hidden = false;
    room = mountRoom(canvas, look);
    byId('room-poster').hidden = true;
    cardboard.disabled = false;
    canvas.addEventListener('webglcontextlost', () => {
      leaveCardboard();
      canvas.hidden = true;
      byId('room-poster').hidden = false;
      cardboard.disabled = true;
      byId('look-hint').textContent = '3D stopped. Refresh the page to restore it.';
    });
    display();
  } catch {
    canvas.hidden = true;
    byId('look-hint').textContent = '3D is unavailable in this browser. You can still rehearse with the questions and audio.';
    byId('recenter').hidden = true;
  }
}

cardboard.disabled = true;
display();
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    loadRoom();
  }, { rootMargin: '260px' });
  observer.observe(viewport);
} else {
  loadRoom();
}
