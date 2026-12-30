import { one, pictureUrl } from './motion.js';
import { papers, handle, waxNames } from './letters.js';

// Match the sRGB matrix and optional transfer tables used by the live SVG filters.
// CanvasRenderingContext2D.filter is not available on all mobile browsers.
export function tint(source, name, surface) {
  const filter = document.getElementById(name);
  if (!filter) return source;
  const matrix = filter.querySelector('feColorMatrix').getAttribute('values').split(/\s+/).map(Number);
  const tables = ['R','G','B'].map(channel => {
    const values = filter.querySelector('feFunc' + channel)?.getAttribute('tableValues');
    if (!values) return null;
    const steps = values.trim().split(/\s+/).map(Number);
    const lookup = new Uint8ClampedArray(256);
    for (let i=0; i<256; i++) {
      const t = (steps.length - 1) * i/255;
      const j = Math.min(steps.length - 2,Math.floor(t));
      lookup[i] = 255 * (steps[j] + (steps[j+1] - steps[j]) * (t-j));
    }
    return lookup;
  });
  const canvas = surface(source.naturalWidth || source.width, source.naturalHeight || source.height);
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,0,0);
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
  const {data} = pixels;
  for (let i=0; i<data.length; i+=4) {
    if (!data[i+3]) continue;
    const r = data[i], g = data[i+1], b = data[i+2];
    for (let k=0; k<3; k++) {
      const row = k*5;
      data[i+k] = r*matrix[row] + g*matrix[row+1] + b*matrix[row+2] + 255*matrix[row+4];
      if (tables[k]) data[i+k] = tables[k][data[i+k]];
    }
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}

export function makeSurface(width,height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Keep this renderer independent of the order form. A saved design never
// includes a name, occasion, quantity, message or other personal information.
export function drawSketch({paper, wax, cord, flower}, art, surface = makeSurface) {
  const canvas = surface(1200,1500);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const ink = {garnet:'#761729',pearl:'#83511e',midnight:'#1c2a43',sage:'#354328'}[paper];
  const type = '#412922';
  const adornments = [waxNames[wax],cord && 'Золотая нить',flower && 'Сухоцвет'].filter(Boolean);
  function label(text,x,y,font,colour,align='center',space=0) {
    ctx.save();
    ctx.fillStyle = colour;
    ctx.font = font;
    ctx.textAlign = align;
    if ('letterSpacing' in ctx) ctx.letterSpacing = space + 'px';
    ctx.fillText(text,x,y,1010);
    ctx.restore();
  }
  function line(y,x1,x2) {
    ctx.save();
    ctx.strokeStyle = ink;
    ctx.globalAlpha = .52;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1,y);
    ctx.lineTo(x2,y);
    ctx.stroke();
    ctx.restore();
  }
  function diamond(x,y) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.PI/4);
    ctx.fillStyle = ink;
    ctx.fillRect(-5,-5,10,10);
    ctx.restore();
  }

  ctx.fillStyle = '#fcf2e4';
  ctx.fillRect(0,0,1200,1500);
  const bg = art.table;
  const crop = (bg.naturalHeight || bg.height) * .77;
  ctx.drawImage(bg,0,0,crop,crop/.8,0,0,1200,1500);
  const sun = ctx.createLinearGradient(0,0,1150,1440);
  sun.addColorStop(0,'rgba(255,249,234,.22)');
  sun.addColorStop(.52,'rgba(255,248,232,.16)');
  sun.addColorStop(1,'rgba(227,195,160,.12)');
  ctx.fillStyle = sun;
  ctx.fillRect(0,0,1200,1500);
  label('Лист',84,114,'600 78px Cormorant, serif',ink,'left',-3.5);
  label('ЭСКИЗ КОНВЕРТА',1115,101,'650 22px Manrope, sans-serif',type,'right',4.4);
  line(159,88,1112);
  diamond(600,159);
  label(papers[paper].name,600,363,'400 153px Vibes, cursive',ink);

  const w = 945, h = w/1.705;
  const stock = tint(art.envelope,paper,surface);
  ctx.save();
  ctx.translate(600,775);
  ctx.rotate(-10.5 * Math.PI/180);
  ctx.translate(-w/2,-h/2);
  ctx.save();
  ctx.shadowOffsetX = 25;
  ctx.shadowOffsetY = 62;
  ctx.shadowBlur = 70;
  ctx.shadowColor = '#491b1362';
  ctx.fillStyle = '#6e442a';
  ctx.fillRect(12,18,w-24,h-28);
  ctx.restore();
  ctx.save();
  ctx.shadowOffsetX = 8;
  ctx.shadowOffsetY = 14;
  ctx.shadowBlur = 16;
  ctx.shadowColor = '#46140752';
  ctx.drawImage(stock,-.00625*w,-.07595*h,1.0125*w,1.1519*h);
  ctx.restore();
  if (cord) {
    for (const [pos,slant] of [[.64,-.01745],[.6725,.01047]]) {
      ctx.save();
      ctx.translate(2,pos*h-w*slant/2);
      ctx.transform(1,slant,0,1,0,0);
      ctx.shadowOffsetY = 3;
      ctx.shadowBlur = 2;
      ctx.shadowColor = '#37130188';
      const gold = ctx.createLinearGradient(0,0,0,4);
      gold.addColorStop(0,'#ac793d');
      gold.addColorStop(.38,'#ffeea5');
      gold.addColorStop(.72,'#c68c42');
      gold.addColorStop(1,'#815023');
      ctx.fillStyle = gold;
      ctx.fillRect(0,0,w-4,4);
      ctx.restore();
    }
  }
  if (flower) {
    ctx.save();
    const sw = w*.28, sh = sw*676/450;
    ctx.translate(.49*w + sw*.04,.77*h - sh*.1);
    ctx.rotate(28*Math.PI/180);
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 11;
    ctx.shadowBlur = 6;
    ctx.shadowColor = '#33131060';
    ctx.drawImage(art.sprig,-.4*sw,-.9*sh,sw,sh);
    ctx.restore();
  }
  if (wax !== 'none') {
    ctx.save();
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 13;
    ctx.shadowBlur = 11;
    ctx.shadowColor = '#27060493';
    const seal = tint(art.wax,'wax-'+wax,surface);
    const size = w*.193;
    ctx.drawImage(seal,.5*w-size/2,.665*h-size/2,size,size);
    ctx.restore();
  }
  ctx.restore();

  label(adornments.join('   ·   '),600,1250,'550 35px Manrope, sans-serif',type);
  line(1340,88,1112);
  diamond(600,1340);
  label('Конверты ручной работы',85,1420,'500 44px Cormorant, serif',ink,'left',-.8);
  label(handle,1115,1413,'600 26px Manrope, sans-serif',ink,'right',1.8);
  return canvas;
}

async function prepareSketch(style, model) {
  async function load(name) {
    const img = new Image();
    img.src = pictureUrl(name);
    await img.decode();
    return img;
  }
  const sprig = one('.stem img',model);
  const wax = one('.seal img',model);
  const [table,envelope] = await Promise.all([
    load('table'),load('envelope'),style.flower && sprig.decode(),style.wax !== 'none' && wax.decode(),
    document.fonts?.load('400 153px Vibes','Гранат'),
    document.fonts?.load('600 78px Cormorant','Лист'),
    document.fonts?.load('550 35px Manrope','Сургуч · ' + handle)
  ]);
  const canvas = drawSketch(style,{table,envelope,sprig,wax});
  const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.94));
  canvas.width = canvas.height = 1;
  if (!blob) throw new Error('Empty image');
  return blob;
}

export function enableSketch(dialog,model) {
  const button = one('.save-sketch',dialog);
  const status = one('.sketch-status',dialog);
  const preview = one('.preview-actions',dialog);
  const actions = one('.summary-actions',dialog);
  let timer, turn = 0;
  function reset() {
    clearTimeout(timer);
    turn++;
    button.disabled = false;
    button.removeAttribute('aria-busy');
    status.textContent = '';
  }
  dialog.addEventListener('close',reset);
  button.addEventListener('click',async () => {
    reset();
    const request = turn;
    const style = {
      paper:model.dataset.paper, wax:model.dataset.wax,
      flower:model.classList.contains('has-flower'),cord:model.classList.contains('has-cord')
    };
    button.disabled = true;
    button.setAttribute('aria-busy','true');
    status.textContent = 'Готовим эскиз…';
    try {
      const blob = await prepareSketch(style,model);
      if (turn !== request || !dialog.open) return;
      const link = document.createElement('a');
      link.download = 'Лист — ' + papers[style.paper].name + '.jpg';
      link.href = URL.createObjectURL(blob);
      link.hidden = true;
      dialog.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href),30000);
      status.textContent = 'Эскиз «' + papers[style.paper].name + '» готов';
    } catch {
      if (turn !== request) return;
      status.textContent = 'Не удалось сохранить эскиз. Попробуйте ещё раз.';
    } finally {
      if (turn === request) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        timer = setTimeout(reset,3600);
      }
    }
  });
  return step => (step === 2 ? actions : preview).append(button);
}
