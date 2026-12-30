import { one, all, animate, canMove, glide } from './motion.js';
import { papers } from './letters.js';

export function collection(onSelect) {
  const section = one('#collection');
  const deck = one('.deck', section);
  const pictures = all('figure',deck);
  const options = all('.themes button', section);
  const caption = one('.theme-caption',section);
  let current = 0;
  let dragging = null;
  let motion = [];
  const top = () => pictures[current];
  const rotation = level => 'rotate(' + (-5 + level*5.2) + 'deg)';

  function stopMotion() {
    motion.forEach(a => a.cancel());
    motion = [];
  }
  function change(index, direction = 1, start = null, notify = true) {
    if (index === current) return;
    stopMotion();
    const previous = current;
    current = (index + pictures.length) % pictures.length;
    const key = top().dataset.scene;
    if (notify) onSelect(key);
    caption.textContent = papers[key].caption;
    section.dataset.current = key;
    options.forEach((button,j) => button.setAttribute('aria-pressed',String(j === current)));
    pictures.forEach((card,j) => {
      const was = (j - previous + pictures.length) % pictures.length;
      const level = (j - current + pictures.length) % pictures.length;
      card.style.setProperty('--level',String(level));
      card.setAttribute('aria-hidden',String(level !== 0));
      card.style.removeProperty('transform');
      if (!canMove()) return;
      if (j === previous) {
        motion.push(animate(card,[
          {transform:start || rotation(0),zIndex:6,offset:0},
          {transform:'translate(' + (-50*direction) + '%,-6%) rotate(' + (-22*direction) + 'deg)',zIndex:6,offset:.42,opacity:.88},
          {transform:'translate(' + (-48*direction) + '%,-5%) rotate(' + (-22*direction) + 'deg)',zIndex:0,offset:.46,opacity:0},
          {transform:rotation(level),zIndex:4-level,opacity:1,offset:1}
        ],{duration:790,easing:glide}));
      } else {
        motion.push(animate(card,[
          {transform:rotation(was)},
          {transform:'translateY(-3%) rotate(' + (-7 + level * 5.2) + 'deg)',offset:.52},
          {transform:rotation(level)}
        ],{duration:850,easing:glide}));
      }
    });
    animate(caption,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0px)'}]);
  }
  options.forEach((button,j) => button.addEventListener('click',() => change(j,j < current ? -1 : 1)));
  deck.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || dragging) return;
    stopMotion();
    dragging = {x:e.clientX,y:e.clientY,id:e.pointerId};
    deck.setPointerCapture(e.pointerId);
  });
  deck.addEventListener('pointermove', e => {
    if (dragging?.id !== e.pointerId || !canMove()) return;
    const dx = (e.clientX - dragging.x) / deck.clientWidth;
    const angle = -5 + Math.min(.5,Math.max(-.5,dx)) * 27;
    top().style.transform = 'translateX(' + dx*65 + '%) rotate(' + angle + 'deg)';
  });
  function drop(e) {
    if (dragging?.id !== e.pointerId) return;
    const x = e.clientX - dragging.x, y = e.clientY - dragging.y;
    dragging = null;
    const start = top().style.transform || rotation(0);
    top().style.removeProperty('transform');
    if (e.type === 'pointerup') {
      if (Math.abs(x) > 30 && Math.abs(x) > .67 * Math.abs(y)) {
        const direction = x < 0 ? 1 : -1;
        change(current + direction,direction,start);
        return;
      }
      if (Math.hypot(x,y) < 8) { change(current+1); return; }
    }
    animate(top(),[{transform:start},{transform:rotation(0)}],{duration:360});
  }
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev => deck.addEventListener(ev,drop));
  return {
    current: () => top().dataset.scene,
    select(key) {
      const index = pictures.findIndex(card => card.dataset.scene === key);
      if (index >= 0) change(index, index < current ? -1 : 1, null, false);
    }
  };
}

export function workshop() {
  const frame = one('.craft-window');
  const photo = one('.craft-photo',frame);
  const lens = one('.lens',frame);
  const zoom = one('.magnify',frame);
  let pinned = false;
  let last = [.53,.6];
  function inspect(x,y) {
    if (!pinned) return;
    const box = frame.getBoundingClientRect();
    const scale = 2.35;
    const fit = Math.max(box.width/photo.naturalWidth,box.height/photo.naturalHeight);
    const width = photo.naturalWidth*fit || box.width;
    const height = photo.naturalHeight*fit || box.height;
    const [u,v] = x === undefined ? last : [(x-box.left)/box.width,(y-box.top)/box.height];
    last = [Math.min(.97,Math.max(.03,u)),Math.min(.97,Math.max(.03,v))];
    const px = last[0]*box.width, py = last[1]*box.height;
    const half = lens.offsetWidth/2;
    const dx = ((width - box.width)/2 + px)*scale;
    const dy = ((height - box.height)/2 + py)*scale;
    lens.style.left = Math.max(half,Math.min(box.width-half,px)) + 'px';
    lens.style.top = Math.max(half,Math.min(box.height-half,py)) + 'px';
    lens.style.backgroundSize = width*scale + 'px ' + height*scale + 'px';
    lens.style.backgroundPosition = (half-dx) + 'px ' + (half-dy) + 'px';
  }
  function toggle(enabled) {
    pinned = enabled;
    frame.classList.toggle('zoom',pinned);
    zoom.setAttribute('aria-pressed', String(pinned));
    zoom.setAttribute('aria-label',pinned ? 'Закрыть лупу' : 'Рассмотреть бумагу ближе');
    inspect();
  }
  let point;
  frame.addEventListener('pointerdown',e => { point = [e.clientX,e.clientY] });
  frame.addEventListener('pointermove',e => { if (!zoom.contains(e.target)) inspect(e.clientX,e.clientY) });
  frame.addEventListener('click',e => {
    if (zoom.contains(e.target)) { toggle(!pinned); return; }
    if (point && Math.hypot(e.clientX-point[0], e.clientY-point[1]) > 8) return;
    toggle(!pinned);
    inspect(e.clientX,e.clientY);
  });
  zoom.addEventListener('keydown',e => {
    if (!pinned) return;
    if (e.key === 'Escape') toggle(false);
    const direction = {ArrowUp:[0,-.08],ArrowDown:[0,.08],ArrowLeft:[-.08,0],ArrowRight:[.08,0]}[e.key];
    if (!direction) return;
    e.preventDefault();
    const rect = frame.getBoundingClientRect();
    inspect(rect.left + rect.width * (last[0]+direction[0]), rect.top + rect.height * (last[1]+direction[1]));
  });
  photo.addEventListener('load', () => inspect());
  window.addEventListener('resize', () => inspect());
  const details = all('.folds details');
  details.forEach((detail,j) => {
    detail.addEventListener('toggle', () => {
      if (!detail.open) return;
      details.forEach(other => { if (other !== detail) other.open = false });
      const p = one('p',detail);
      animate(p,[{opacity:0,height:'0px'},{opacity:1,height:p.offsetHeight + 'px'}],{duration:450});
      last = [[.53,.61],[.35,.61],[.56,.84]][j];
      inspect();
    });
  });
}
