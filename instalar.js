const install = document.getElementById('install');
const help = document.getElementById('install-help');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installPrompt;

if (location.protocol === 'https:' && ios && !standalone) install.hidden = false;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  if (!standalone) install.hidden = false;
});

install.addEventListener('click', async () => {
  if (!installPrompt) {
    help.textContent = 'En Safari, tocá Compartir → Agregar a pantalla de inicio.';
    help.hidden = !help.hidden;
    return;
  }
  const prompt = installPrompt;
  installPrompt = null;
  install.hidden = true;
  const { outcome } = await prompt.prompt();
  if (outcome === 'dismissed') {
    help.textContent = 'Podés instalar Austral desde el menú del navegador.';
    help.hidden = false;
  }
});

window.addEventListener('appinstalled', () => {
  install.hidden = true;
  help.hidden = true;
  installPrompt = null;
});
