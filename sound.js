import { one } from './motion.js';

export function createSound() {
  const music = one('#piano');
  const effects = {fold:one('#fold'),ink:one('#fx-ink'),foil:one('#fx-foil'),wings:one('#fx-wings'),impact:one('#fx-impact'),crack:one('#fx-crack')};
  const sound = one('.sound');
  const status = one('#audio-status');
  const preference = 'list:sound-muted';
  let active = true;
  let attempt = 0;
  let waiting = null;

  function set(enabled) {
    active = enabled;
    sound.setAttribute('aria-pressed',String(enabled));
    sound.title = enabled ? 'Выключить звук' : 'Включить звук';
    sound.setAttribute('aria-label',sound.title);
  }
  if (music.canPlayType('audio/mpeg') === '') {
    set(false);
    sound.disabled = true;
    return () => {};
  }

  function stopWaiting() {
    waiting?.abort();
    waiting = null;
  }
  function silence() {
    attempt++;
    stopWaiting();
    music.pause();
    for (const cue of Object.values(effects)) cue.pause();
  }
  function resume(event) {
    if (!event.isTrusted || sound.contains(event.target)) return;
    if (event.type === 'pointerdown' && event.pointerType !== 'mouse') return;
    if (event.button > 0 || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    play();
  }
  async function play() {
    if (!active || document.hidden) return;
    stopWaiting();
    const id = ++attempt;
    try {
      music.volume = .57;
      await music.play();
    } catch (error) {
      // A late rejection from before a mute or a tab change must not re-arm playback.
      if (id !== attempt || !active || document.hidden) return;
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
        waiting = new window.AbortController();
        for (const type of ['pointerdown','pointerup','touchend','keydown','click']) {
          document.addEventListener(type,resume,{capture:true,passive:true,signal:waiting.signal});
        }
        return;
      }
      set(false);
      silence();
      status.textContent = 'Не удалось воспроизвести звук. Попробуйте ещё раз.';
      status.classList.add('alert-visible');
      setTimeout(() => status.classList.remove('alert-visible'), 4200);
    }
  }

  try { active = window.localStorage.getItem(preference) !== '1' } catch {}
  set(active);
  sound.addEventListener('click',() => {
    set(!active);
    status.classList.remove('alert-visible');
    try {
      if (active) window.localStorage.removeItem(preference);
      else window.localStorage.setItem(preference,'1');
    } catch {}
    if (active) play();
    else silence();
  });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) silence();
    else play();
  });
  play();

  // Leave each short effect at preload="none" until the interaction that uses it.
  return async (key='fold') => {
    if (!active || waiting || document.hidden) return;
    const cue = effects[key];
    if (!cue) return;
    try {
      cue.currentTime = 0;
      cue.volume = ({fold:.31,ink:.25,foil:.24,wings:.43,impact:.52,crack:.38})[key];
      await cue.play();
    } catch {}
  };
}
