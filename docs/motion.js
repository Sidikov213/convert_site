export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const phoneMotion = matchMedia('(max-width:760px), (pointer:coarse) and (max-width:950px) and (max-height:520px)');
export const ease = 'cubic-bezier(.22,1,.36,1)';
export const glide = 'cubic-bezier(.65,0,.19,1)';
export const one = (selector, root = document) => root.querySelector(selector);
export const all = (selector, root = document) => [...root.querySelectorAll(selector)];
export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
export const canMove = () => !reduced.matches && 'animate' in Element.prototype;

// The single-file edition registers the same assets as CSS variables.
export function pictureUrl(name) {
  const local = getComputedStyle(document.documentElement).getPropertyValue('--local-' + name).trim();
  return local.startsWith('url(') ? local.replace(/^url\(["']?|["']?\)$/g,'') : 'assets/' + name + '.webp';
}

export function animate(element, frames, options) {
  if (!canMove()) return;
  return element.animate(frames, { duration: 550, easing: ease, ...options });
}

// Keep native dialog focus and Escape handling until the paper fades away.
export function dismiss(dialog) {
  if (!dialog.open || dialog.classList.contains('leaving')) return;
  if (!canMove() || dialog.classList.contains('intro-note')) {
    dialog.close();
    return;
  }
  dialog.classList.add('leaving');
  const panel = one('.build-layout,.reading,nav,.post-panel:not([hidden])',dialog) || dialog;
  const timing = {duration:216,easing:'cubic-bezier(.49,0,.79,.51)',fill:'forwards'};
  const slide = animate(panel,[{translate:'0 0',scale:'1'},{translate:'0 16px',scale:'.975'}],timing);
  const fade = animate(dialog,[{opacity:1},{opacity:0}],timing);
  function close() {
    if (dialog.open) dialog.close();
    dialog.classList.remove('leaving');
    slide.cancel();
    fade.cancel();
  }
  fade.finished.then(close,close);
}

// Let the new paper spread out from the seal. A second tap can interrupt the
// reveal without accumulating hidden layers or leaving a clipped envelope.
const transitions = new WeakMap();
function changeStock(model, previous) {
  const stock = one('.envelope > .paper:not(.old-stock)',model);
  if (!stock) return;
  const old = stock.cloneNode(false);
  old.classList.add('old-stock');
  old.style.filter = previous === 'garnet' ? 'none' : 'url(#' + previous + ')';
  stock.before(old);
  // Fading the filtered paper on phones avoids rasterizing a moving mask.
  const wipe = animate(stock,phoneMotion.matches ? [{opacity:0},{opacity:1}] : [
    {clipPath:'circle(0% at 50% 66.5%)'},
    {clipPath:'circle(86% at 50% 66.5%)'}
  ],{duration:680,easing:'cubic-bezier(.36,.06,.12,1)'});
  function cleanup() {
    old.remove();
    if (transitions.get(model) === cancel) transitions.delete(model);
  }
  function cancel() { wipe.cancel(); cleanup() }
  transitions.set(model,cancel);
  wipe.finished.then(cleanup,cleanup);
}

export function paintModel(model, { paper, wax, flower, cord }, lively = true) {
  const previous = model.dataset.paper;
  const paperChanged = previous !== paper;
  if (paperChanged || !lively) transitions.get(model)?.();
  const sealChanged = model.dataset.wax !== wax;
  const newFlower = flower && !model.classList.contains('has-flower');
  const newCord = cord && !model.classList.contains('has-cord');
  model.dataset.paper = paper;
  model.dataset.wax = wax;
  model.classList.toggle('has-cord', Boolean(cord));
  model.classList.toggle('has-flower', Boolean(flower));
  if (!canMove() || !lively) return;
  if (paperChanged) {
    if (previous) changeStock(model,previous);
    animate(one('.envelope', model), [
      { transform: 'translateY(0) rotate(0)' },
      { transform: 'translateY(-2.2%) rotate(2deg)', offset: .36 },
      { transform: 'translateY(0) rotate(0)' }
    ], { duration: 750 });
  }
  if (sealChanged || paperChanged) {
    animate(one('.seal img',model), [
      { transform: 'scale(1.38) rotate(-13deg)', opacity: 0 },
      { transform: 'scale(.96) rotate(1deg)', opacity: 1, offset: .63 },
      { transform: 'scale(1) rotate(0deg)', opacity: 1 }
    ], { duration: 420, easing: glide });
  }
  if (newFlower) animate(one('.stem img', model), [{ transform: 'translateY(-17%)', opacity: 0 }, { transform:'translateY(0)', opacity:1 }]);
  if (newCord) animate(one('.cords',model), [{ clipPath:'inset(0 50%)' },{ clipPath:'inset(0)' }]);
}

let skipIntro;
export function finishIntro() { skipIntro?.() }

export async function entrance(replay = false) {
  const html = document.documentElement;
  const show = html.classList.contains('arriving') || replay;
  if (!show || !canMove() || (!replay && (window.scrollY > 4 || location.hash))) {
    html.classList.remove('arriving');
    return;
  }
  finishIntro();
  if (replay) window.scrollTo({ top: 0, behavior: 'instant' });
  html.classList.add('arriving');
  html.classList.toggle('cinematic', replay);
  const hero = one('.hero');
  const flight = one('.flight');
  const letter = one('.hero-envelope');
  const seal = one('.seal',letter);
  const clip = new AbortController();
  const running = [];
  let ended = false;
  function end() {
    if (ended) return;
    ended = true;
    clip.abort();
    html.classList.remove('arriving','cinematic');
    running.forEach(a => a?.cancel());
    flight.style.removeProperty('transform');
    skipIntro = null;
  }
  skipIntro = end;
  const guard = { signal: clip.signal, passive: true };
  for (const event of ['keydown', 'pointerdown', 'wheel', 'touchmove', 'resize']) {
    window.addEventListener(event, end, guard);
  }

  const { width: w, height: h } = hero.getBoundingClientRect();
  const rect = one('.still-life').getBoundingClientRect();
  const dx = w / 2 - (rect.left + rect.width / 2);
  const dy = h / 2 - (rect.top + rect.height / 2);
  const scale = Math.max(w / flight.offsetWidth, h / flight.offsetHeight) * 1.19;
  const angle = getComputedStyle(hero).getPropertyValue('--angle').trim();
  const start = 'translate3d(' + dx + 'px,' + (dy - h*.05) + 'px,0) rotateZ(0deg) scale(' + scale + ')';
  const rest = 'translate3d(0,0,0) rotateZ(' + angle + ') scale(1)';
  if (replay) flight.style.transform = start;

  const ready = ['envelope','wax','view-garnet'].map(name => {
    const img = new Image();
    img.src = pictureUrl(name);
    return img.decode?.().catch(() => {});
  });
  await Promise.race([Promise.all(ready), wait(680)]);
  if (ended) return;
  function play(selector, frames, duration, delay = 0, easing = ease) {
    const target = typeof selector === 'string' ? one(selector) : selector;
    const animation = animate(target, frames, { duration, delay, easing, fill: 'both' });
    running.push(animation);
    return animation;
  }
  const fade = [{opacity:0},{opacity:1}];
  const rise = [{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'translateY(0)'}];
  if (!replay) {
    // The complete title is visible even in a paused frame or a slow first paint.
    play(flight, [
      {transform:'translate3d(-9%,25%,0) rotateZ(9deg) rotateY(-27deg) rotateX(21deg) scale(1.34)'},
      {transform:'translate3d(1%,-4%,0) rotateZ(-10deg) rotateY(5deg) rotateX(3deg) scale(.976)',offset:.58},
      {transform:rest}
    ], 1520, 0, 'cubic-bezier(.15,.55,.25,1)');
    play(seal, [
      {transform:'translate(-50%,-90%) scale(2.42) rotate(-36deg)',opacity:.5},
      {transform:'translate(-50%,-49%) scale(.95) rotate(3deg)',opacity:1,offset:.46},
      {transform:'translate(-50%,-50%) scale(1.044) rotate(-2deg)',offset:.74},
      {transform:'translate(-50%,-50%) scale(1) rotate(0deg)'}
    ], 920, 30, 'cubic-bezier(.33,.22,.33,1)');
    play('.hero-envelope .shine', [{backgroundPosition:'110% 0'}, {backgroundPosition:'-12% 0'}], 780, 472, 'ease-in-out');
    play('.table',[{scale:'1.22'},{scale:'1'}],1950);
    play('.hero-copy h1', [{transform:'translateY(17px) scale(.915)'},{transform:'none'}], 1300);
    play('.hero-copy .hand', [{color:'#eeba79',translate:'-.08em .04em'},{color:'#fff5da',translate:'0 0',offset:.65},{color:'#ffe2ae',translate:'0 0'}],1080);
    play('.invitation',[{opacity:.68,translate:'12px 0'},{opacity:1,translate:'0 0'}],830);
    play('.invitation path',[{strokeDasharray:'245',strokeDashoffset:245},{strokeDasharray:'245',strokeDashoffset:0}],720,65);
    play('.write-letter', [{transform:'translateY(11px) scale(.94)'},{transform:'none'}],1040);
    all('.petal').forEach((el,index) => {
      const t = el.style.transform || 'none';
      play(el,[{transform:'translateY(-21vh) rotate(' + (index%2 ? 85 : -150) + 'deg) scale(1.62)'},{transform:t}],1610,index*86);
    });
    await Promise.all(running.map(a => a?.finished.catch(() => {})));
    end();
    return;
  }
  play(flight, [
    {transform: start},
    {transform: rest}
  ], 1410, 340, 'cubic-bezier(.74,0,.12,1)');
  play(seal, [
    {transform:'translate(-50%,-50%) scale(1.36) rotate(-18deg)',opacity:0},
    {transform:'translate(-50%,-50%) scale(.96) rotate(1deg)',opacity:1,offset:.7},
    {transform:'translate(-50%,-50%) scale(1) rotate(0deg)',opacity:1}
  ], 530, 0, 'cubic-bezier(.35,.03,.35,1)');
  play('.hero-envelope .shine', [{backgroundPosition:'110% 0'}, {backgroundPosition:'-12% 0'}], 740, 330, 'ease-in-out');
  play('.table', fade, 530, 470);
  play('.sunlight', fade, 570, 490);
  play('.masthead', [{opacity:0,transform:'translateY(-16px)'},{opacity:1,transform:'translateY(0)'}], 740, 980);
  play('.petals', fade, 320, 740);
  all('.petal').forEach((el, index) => {
    play(el, [{transform:'translateY(-20vh) rotate(' + (index%2 ? 80 : -65) + 'deg) scale(1.45)'},{transform:'none'}], 1280, 760 + index*38);
  });
  play('.hero-copy', fade, 100, 860);
  play('.hero-copy .eyebrow',rise,650,950);
  play('.headline', [{opacity:0,transform:'translateY(.46em)',clipPath:'inset(-50% -10% 66%)'},{opacity:1,transform:'none',clipPath:'inset(-50% -10% -40%)'}], 780, 970);
  play('.hero-copy .hand', [{clipPath:'inset(-95% 100% -90% -15%)'},{clipPath:'inset(-95% -20% -90% -15%)'}], 900, 1080, 'cubic-bezier(.32,.08,.23,1)');
  play('.write-letter',rise,730,1150);

  play('.hero-meta',fade,640,1330);
  play('.palette',fade,640,1290);
  all('.turn-paper',hero).forEach(button=>play(button,fade,575,1280));
  play('.invitation',fade,560,1530);
  play('.invitation path',[{strokeDasharray:'245',strokeDashoffset:245},{strokeDasharray:'245',strokeDashoffset:0}],610,1560);
  play('.skip-intro',[{opacity:1},{opacity:0}],180,730);
  await Promise.all(running.map(a => a?.finished.catch(() => {})));
  end();
}


export function motion() {
  if (typeof IntersectionObserver !== 'function') return;
  const hero = one('.hero');
  const letter = one('.hero-envelope');
  const petals = all('.petal');
  const table = one('.table');
  const light = one('.sunlight');
  const copy = one('.hero-copy');
  const dust = one('.air',hero);
  let height, heroActive = true, mx = 0, my = 0, tx = 0, ty = 0, raf = 0;
  let previousY = -1;
  const drifting = [1.35, .57, 1.14, 1.65, 1.03];

  function frame() {
    raf = 0;
    if (reduced.matches || !heroActive || document.hidden) return;
    const y = Math.max(0, Math.min(height,window.scrollY));
    const s = y / height;
    mx += (tx - mx) * .075;
    my += (ty - my) * .075;
    copy.style.translate='0 '+ (y*.26)+'px';
    copy.style.opacity=String(Math.max(0,1-s*2.7));
    if (phoneMotion.matches) {
      // Move the existing layers. Updating inherited lighting variables here
      // invalidates all four floral backgrounds on every scroll frame.
      letter.style.transform='translate3d(0,'+y*.16+'px,0) rotateZ('+s*9+'deg)';
      dust.style.transform='translate3d(0,'+y*.16+'px,0)';
      return;
    }
    const tilt = 'rotateX(' + (-my*7.4) + 'deg) rotateY(' + mx*10.4 + 'deg)';
    letter.style.setProperty('--light-x', (47 + 65*mx) + '%');
    letter.style.setProperty('--light-y', (18 + 57*my) + '%');
    letter.style.transform = 'translate3d(' + (mx*8) + 'px,' + (my*8 + y*.16) + 'px,0) rotateZ(' + s*9 + 'deg) ' + tilt;
    table.style.setProperty('--table-x', -6*mx + 'px');
    table.style.scale = String(1 + .21*s);
    table.style.setProperty('--table-y', (-4*my - 6*s) + 'px');
    light.style.transform = 'translate3d(' + (mx*1.6) + '%,' + my + '%,0)';
    petals.forEach((p,i) => {
      const rate = drifting[i];
      p.style.transform = 'translate3d(' + (-18*rate*mx) + 'px,' + (-17*rate*my - y*(rate - .9)*.39) + 'px,0) rotate(' + (s*42*rate) + 'deg)';
    });
    if (previousY !== y || Math.abs(tx-mx) + Math.abs(ty-my) > .003) schedule();
    previousY = y;
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(frame) }
  function measure() { height = hero.offsetHeight; schedule() }
  function resetLayers() {
    mx = my = tx = ty = 0;
    [letter,light,dust,...petals].forEach(el => el.style.removeProperty('transform'));
    letter.style.removeProperty('--light-x');
    letter.style.removeProperty('--light-y');
    table.style.removeProperty('--table-x');
    table.style.removeProperty('--table-y');
    table.style.removeProperty('scale');
    copy.style.removeProperty('translate');
    copy.style.removeProperty('opacity');
  }
  phoneMotion.addEventListener('change',()=>{resetLayers();measure()});
  measure();
  hero.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || phoneMotion.matches || reduced.matches || !heroActive) return;
    tx = (e.clientX / innerWidth - .5) * 2;
    ty = (e.clientY / innerHeight - .5) * 2;
    schedule();
  });
  hero.addEventListener('pointerleave', () => { tx = ty = 0; schedule() });
  const visibility = new IntersectionObserver(([entry]) => {
    heroActive = entry.isIntersecting && entry.intersectionRatio >= .001;
    hero.classList.toggle('asleep', !heroActive);
    if (heroActive) schedule();
  },{threshold:.001});
  visibility.observe(hero);
  window.addEventListener('scroll', () => { if (heroActive) schedule() }, {passive:true});
  window.addEventListener('resize',measure);
  document.addEventListener('visibilitychange',schedule);
  const shown = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.remove('waiting');
      shown.unobserve(entry.target);
    }
  },{rootMargin:'0px 0px -5%'});
  if (!reduced.matches) {
    for (const item of all('[data-reveal]')) {
      if (item.getBoundingClientRect().top > innerHeight) {
        item.classList.add('waiting');
        shown.observe(item);
      }
    }
  }
  reduced.addEventListener('change', () => {
    finishIntro();
    if (reduced.matches) {
      all('[data-reveal]').forEach(item => item.classList.remove('waiting'));
      resetLayers();
    } else measure();
  });
}
