const byId = (id) => document.getElementById(id);
const audio = byId('audio');
const list = byId('list');
const seek = byId('seek');
const canvas = byId('wave');
const ctx = canvas.getContext('2d');
const episodes = ['El comienzo', 'La verdad oculta', 'Las 3 fases', 'El primer elemento', 'El origen de la oscuridad', 'El origen de la tormenta'];
let season = 1;
function seasonQueue() {
  return tracks.flatMap((track, index) => (track.season ?? 1) === season ? [index] : []);
}
let current = 0;
let queue = seasonQueue();
let visible = queue;
const play = byId('play');

function time(seconds) {
  const whole = Math.floor(seconds || 0);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

function normalize(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

function context(track) {
  const numbers = [...new Set(track.uses.map(([episode]) => episode))];
  const label = numbers.length ? (numbers.length === 1 ? 'Episodio ' : 'Episodios ') + numbers.join(' y ') : track.kind;
  return [track.artist, label, numbers.length && track.kind === 'Biblioteca de CapCut' ? track.kind : '', track.version].filter(Boolean).join(' · ');
}

function addOption(value, label) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  byId('episode').append(option);
}

function renderList() {
  const query = normalize(byId('search').value);
  const filter = byId('episode').value;
  visible = seasonQueue().filter((index) => {
    const track = tracks[index];
    const matches = !filter || (filter === 'extra' ? !track.uses.length : track.uses.some(([episode]) => episode === Number(filter)));
    return matches && normalize(track.title + ' ' + context(track)).includes(query);
  });
  byId('count').textContent = visible.length + (visible.length === 1 ? ' pista' : ' pistas');
  byId('empty').hidden = visible.length > 0;
  list.replaceChildren();
  for (const index of visible) {
    const track = tracks[index];
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'track';
    button.dataset.index = index;
    const number = document.createElement('span');
    number.className = 'number';
    number.setAttribute('aria-hidden', 'true');
    const details = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = track.title;
    const subtitle = document.createElement('small');
    subtitle.textContent = context(track);
    const duration = document.createElement('time');
    duration.textContent = time(track.duration);
    details.append(title, subtitle);
    button.append(number, details, duration);
    button.addEventListener('click', () => {
      queue = visible.slice();
      if (index === current) toggle();
      else load(index, true);
    });
    const download = document.createElement('a');
    download.className = 'track-download';
    download.href = track.file;
    download.download = track.title + track.file.slice(track.file.lastIndexOf('.'));
    download.textContent = '↓';
    download.title = 'Descargar ' + track.title;
    download.setAttribute('aria-label', download.title);
    li.append(button, download);
    list.append(li);
  }
  refreshControls();
}

function refreshControls() {
  const playing = !audio.paused && !audio.ended;
  const label = playing ? 'Sonando' : audio.ended ? 'Finalizada' : audio.currentTime > 0 ? 'En pausa' : current === seasonQueue()[0] ? 'Tema destacado' : 'Pista seleccionada';
  byId('featured').textContent = label + ' · ' + tracks[current].title;
  play.textContent = playing ? '❚❚' : '▶';
  play.setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
  for (const button of list.querySelectorAll('.track')) {
    const index = Number(button.dataset.index);
    if (index === current) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
    button.firstElementChild.textContent = index === current && playing ? '❚❚' : String(index + 1).padStart(2, '0');
  }
}

function updateProgress() {
  const duration = Number.isFinite(audio.duration) ? audio.duration : tracks[current].duration;
  const fraction = audio.currentTime / duration;
  seek.value = Math.round(fraction * 1000);
  seek.setAttribute('aria-valuetext', time(audio.currentTime) + ' de ' + time(duration));
  byId('elapsed').textContent = time(audio.currentTime);
  byId('total').textContent = time(duration);
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  const bars = tracks[current].wave;
  const stride = width / bars.length;
  bars.forEach((amplitude, i) => {
    const length = amplitude * (height - 2);
    ctx.fillStyle = i / bars.length < fraction ? '#62e7ec' : '#567088';
    ctx.fillRect(i * stride, (height - length) / 2, stride * .62, length);
  });
}

function reportError() {
  const error = byId('error');
  error.textContent = 'No se pudo reproducir esta pista. Seleccionala para volver a intentar.';
  error.hidden = false;
}

function startAudio() {
  byId('error').hidden = true;
  if (audio.error) audio.load();
  audio.play().catch((error) => {
    if (error.name !== 'AbortError') reportError();
  });
}

function load(index, autoPlay = false) {
  current = index;
  byId('error').hidden = true;
  audio.src = tracks[index].file;
  const cover = byId('current-art');
  cover.src = tracks[index].title === 'Pulso de Libertad' ? 'pulso-miniatura.jpg' : 'cue.jpg';
  byId('current-title').textContent = tracks[index].title;
  byId('current-context').textContent = context(tracks[index]);
  updateProgress();
  refreshControls();
  if (autoPlay) startAudio();
}

function toggle() {
  if (audio.paused) startAudio();
  else audio.pause();
}

function step(direction) {
  const position = queue.indexOf(current);
  if (position < 0 || !queue.length) return;
  load(queue[(position + direction + queue.length) % queue.length], true);
}

function showSeason(nextSeason) {
  if (season === nextSeason) return;
  audio.pause();
  season = nextSeason;
  queue = seasonQueue();
  const isFirst = season === 1;
  const hasTracks = queue.length > 0;
  byId('season-one').setAttribute('aria-pressed', String(isFirst));
  byId('season-two').setAttribute('aria-pressed', String(!isFirst));
  byId('season-subtitle').textContent = 'Soundtrack · Temporada ' + season;
  const art = byId('season-art');
  art.src = isFirst ? 'portada-temporada-1.jpg?v=2' : 'portada-temporada-2.jpg';
  art.alt = isFirst
    ? 'CUE, ECO, PADS y SCRATCH en guardia, con PLAY, Ilse y CROSS FADER al fondo.'
    : 'Tres figuras en un bosque iluminado, frente al lago y las islas flotantes de AUSTRAL.';
  byId('tracks-panel').hidden = !hasTracks;
  byId('upcoming-panel').hidden = hasTracks;
  byId('start').hidden = !hasTracks;
  byId('featured').hidden = !hasTracks;
  byId('player').hidden = !hasTracks;
  byId('episode-filter').hidden = !isFirst;
  byId('episode').value = '';
  byId('search').value = '';
  if (hasTracks) load(queue[0]);
  renderList();
}

byId('season-one').addEventListener('click', () => showSeason(1));
byId('season-two').addEventListener('click', () => showSeason(2));
addOption('', 'Todos los episodios');
episodes.forEach((title, i) => addOption(String(i + 1), (i + 1) + ' · ' + title));
addOption('extra', 'Videoclip y material adicional');
byId('episode').addEventListener('change', renderList);
byId('search').addEventListener('input', renderList);
byId('start').addEventListener('click', () => {
  queue = seasonQueue();
  if (queue.length) load(queue[0], true);
});
byId('prev').addEventListener('click', () => {
  if (audio.currentTime > 3) audio.currentTime = 0;
  else step(-1);
});
byId('next').addEventListener('click', () => step(1));
play.addEventListener('click', toggle);
audio.volume = Number(byId('volume').value);
byId('volume').addEventListener('input', (event) => { audio.volume = Number(event.target.value); });
seek.addEventListener('input', () => {
  if (Number.isFinite(audio.duration)) {
    audio.currentTime = Number(seek.value) / 1000 * audio.duration;
    updateProgress();
  }
});
for (const event of ['timeupdate', 'loadedmetadata', 'emptied']) audio.addEventListener(event, updateProgress);
for (const event of ['play', 'pause', 'ended']) audio.addEventListener(event, refreshControls);
audio.addEventListener('error', reportError);
audio.addEventListener('ended', () => {
  const next = queue[queue.indexOf(current) + 1];
  if (next !== undefined) load(next, true);
});
load(0);
renderList();
