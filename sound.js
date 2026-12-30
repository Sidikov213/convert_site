import { one } from './motion.js';

export function createSound() {
  const music = one('#piano');
  const effects = {fold:one('#fold'),ink:one('#fx-ink'),foil:one('#fx-foil'),wings:one('#fx-wings'),impact:one('#fx-impact'),crack:one('#fx-crack')};
  function silence(){
    music.pause();
    for(const cue of Object.values(effects))cue.pause();
  }
  const sound = one('.sound');
  const status = one('#audio-status');
  let active = false;
  function set(enabled) {
    active = enabled;
    sound.setAttribute('aria-pressed',String(enabled));
    sound.title = enabled ? 'Выключить звук' : 'Включить звук';
    sound.setAttribute('aria-label',sound.title);
  }
  async function play() {
    try {
      music.volume = .57;
      await music.play();
    } catch (error) {
      if (error.name === 'AbortError') return;
      set(false);
      status.textContent = 'Не удалось воспроизвести звук. Попробуйте ещё раз.';
      status.classList.add('alert-visible');
      setTimeout(() => status.classList.remove('alert-visible'), 4200);
    }
  }
  sound.addEventListener('click',() => {
    set(!active);
    if (active) {
      play();
      for(const cue of Object.values(effects)){
        cue.preload='auto';
        cue.load();
      }
    } else {
      silence();
    }
  });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) {
      silence();
    } else if (active) play();
  });
  return (key='fold') => {
    if(!active || document.hidden)return;
    const cue=effects[key];
    if(!cue)return;
    cue.currentTime=0;
    cue.volume=({fold:.31,ink:.25,foil:.24,wings:.43,impact:.52,crack:.38})[key];
    cue.play().catch(()=>{});
  };
}
