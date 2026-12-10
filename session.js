const duration = 60;
const interval = 4;
const orb = document.querySelector('.orb');
const prompt = document.querySelector('#prompt');
const remaining = document.querySelector('#remaining');
const session = document.querySelector('#session');
let timer;
let startedAt;

function showTime(seconds) {
  remaining.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  remaining.dateTime = 'PT' + seconds + 'S';
}

function stop(message, seconds) {
  clearInterval(timer);
  timer = undefined;
  delete orb.dataset.phase;
  prompt.textContent = message;
  session.textContent = 'Start session';
  showTime(seconds);
}

function update() {
  const elapsed = Math.floor((performance.now() - startedAt) / 1000);
  if (elapsed >= duration) {
    stop('Session complete.', 0);
    return;
  }
  const phase = Math.floor(elapsed / interval) % 2 === 0 ? 'in' : 'out';
  if (orb.dataset.phase !== phase) {
    orb.dataset.phase = phase;
    prompt.textContent = phase === 'in' ? 'Breathe in gently.' : 'Breathe out gently.';
  }
  showTime(duration - elapsed);
}

session.addEventListener('click', () => {
  if (timer !== undefined) {
    stop('Start when you’re ready.', duration);
    return;
  }
  startedAt = performance.now();
  session.textContent = 'Stop session';
  timer = setInterval(update, 100);
  update();
});
