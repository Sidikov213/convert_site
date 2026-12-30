import { one, all, paintModel, animate, dismiss } from './motion.js';
import { enableSketch } from './sketch.js';
import { waxNames, papers, makeRequest, studio, handle } from './letters.js';

export function createBuilder() {
  const builder = one('#builder');
  const model = one('.model', builder);
  const placeSketch = enableSketch(builder,model);
  const title = one('#builder-title');
  const form = one('#brief');
  const fields = form.elements;
  const preview = one('.request-text');
  const status = one('#form-status');
  const prev = one('.prev', form);
  const next = one('.next', form);
  const copy = one('#copy');
  const send = one('.send', form);
  const panels = all('.step-panel',form);
  const progress = all('.progress span',form);
  const sizes = one('.dimension',form);
  const defaultStatus = status.textContent;
  const steps = ['Ваш конверт','Детали заказа','Всё верно?'];
  let choice;
  let step = 0;
  let copyAttempt = 0;
  let customOccasion = false;

  function values() {
    return Object.fromEntries(new FormData(form));
  }
  function update(lively = true) {
    const current = values();
    paintModel(model,current,lively);
    one('.preview-caption',builder).textContent = papers[current.paper].name + ' · ' + waxNames[current.wax];
    const custom = fields.size.value === 'Свой формат';
    sizes.hidden = !custom;
    fields.dimensions.required = custom;
    fields.dimensions.disabled = !custom;
    const count = fields.quantity.valueAsNumber;
    one('[data-count="-1"]',form).disabled = count <= Number(fields.quantity.min);
    one('[data-count="1"]',form).disabled = count >= Number(fields.quantity.max);
    if (!customOccasion) fields.occasion.value = papers[current.paper].occasion;
  }

  function go(to, focus = true) {
    copyAttempt++;
    const forward = to > step;
    step = to;
    panels.forEach((panel,index) => {
      panel.hidden = index !== step;
      all('input,textarea,select',panel).forEach(input => {
        if (input.dataset.mandatory) input.required = index === step && !input.disabled;
      });
      if (step === index) progress[index].setAttribute('aria-current','step');
      else progress[index].removeAttribute('aria-current');
    });
    placeSketch(step);
    title.textContent = steps[step];
    prev.hidden = step === 0;
    next.hidden = step === 2;
    next.textContent = step === 1 ? 'Проверить заявку' : 'Продолжить';
    send.hidden = step !== 2;
    if (step === 2) {
      const message = makeRequest(values());
      preview.textContent = message;
      send.href = studio + '?text=' + encodeURIComponent(message);
      one('span', copy).textContent = 'Скопировать текст';
      status.textContent = send.href.length > 2000
        ? 'Для длинной заявки лучше скопировать текст. Если Telegram откроет пустой чат, вставьте его вручную.'
        : defaultStatus;
    } else {
      send.href = studio;
      preview.textContent = '';
    }
    if (focus) {
      title.focus({ preventScroll:true });
      animate(one('.form-content',form), [
        {opacity:.15, transform:'translateX(' + (forward ? 28 : -28) + 'px)'},
        {opacity:1,transform:'translateX(0px)'}
      ],{duration:420});
    }
    builder.scrollTop = 0;
  }

  // Custom validity and min/step constraints must never target a hidden field.
  form.noValidate = true;
  all('[required]', form).forEach(input => input.dataset.mandatory = 'true');
  fields.dimensions.dataset.mandatory = 'true';
  form.addEventListener('input', e => {
    if (e.target.name === 'occasion') customOccasion = true;
    if (e.target.setCustomValidity) e.target.setCustomValidity('');
    if (['paper','wax','cord','flower','size','quantity'].includes(e.target.name)) update();
  });
  form.addEventListener('change', e => {
    if (e.target.name === 'size') update();
  });
  all('[data-count]',form).forEach(control => {
    control.addEventListener('click', () => {
      const count = fields.quantity;
      const value = Number.isFinite(count.valueAsNumber) ? Math.round(count.valueAsNumber) : 0;
      count.value = Math.max(Number(count.min),Math.min(Number(count.max),value + Number(control.dataset.count)));
      count.dispatchEvent(new Event('input',{bubbles:true}));
    });
  });
  prev.addEventListener('click', () => go(step - 1));
  form.addEventListener('submit',e => {
    e.preventDefault();
    if (step === 2) return;
    const inputs = all('input,textarea,select', panels[step]);
    for (const field of inputs) {
      if (field.disabled) continue;
      if (field.required && !field.value.trim()) {
        field.setCustomValidity('Заполните это поле.');
      }
      if (!field.reportValidity()) return;
    }
    go(step + 1);
  });

  copy.addEventListener('click', async () => {
    const requestId = ++copyAttempt;
    try {
      await navigator.clipboard.writeText(preview.textContent);
      if (requestId !== copyAttempt) return;
      one('span',copy).textContent = 'Скопировано';
      status.textContent = 'Текст скопирован. Его можно вставить в чат с ' + handle + '.';
    } catch {
      if (requestId !== copyAttempt) return;
      const range = document.createRange();
      range.selectNodeContents(preview);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Текст выделен. Скопируйте его вручную или откройте Telegram с готовым сообщением.';
    }
  });
  send.addEventListener('click', () => {
    status.textContent = 'Если черновик не появился, скопируйте текст выше и вставьте его в чат с ' + handle + '.';
  });
  builder.addEventListener('click',e => {
    if (e.target === builder) dismiss(builder);
  });
  builder.addEventListener('close',() => {
    copyAttempt++;
    send.href = studio;
    preview.textContent = '';
  });

  return function open(selected, customStyle) {
    const design = customStyle || papers[selected];
    if (customStyle || choice !== selected) {
      choice = selected;
      fields.paper.value = selected;
      fields.wax.value = design.wax;
      fields.cord.checked = design.cord;
      fields.flower.checked = design.flower;
    }
    update(false);
    go(0,false);
    builder.showModal();
    title.focus({ preventScroll:true });
    builder.scrollTop = 0;
    animate(one('.build-layout',builder),[
      {opacity:0,transform:'scale(.965) translateY(28px)'},
      {opacity:1,transform:'scale(1) translateY(0px)'}
    ],{duration:600});
    animate(model,[
      {transform:'rotate(-19deg) translateY(14%)',opacity:0},
      {transform:'rotate(-9deg) translateY(0)',opacity:1}
    ],{delay:60,duration:760,fill:'backwards'});
  };
}
