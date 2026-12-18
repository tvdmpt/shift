// Рабочий стандарт espresso-trainer, адаптация для «Смены».
// Источник: https://github.com/tvdmpt/espresso-trainer/blob/main/src/diagnose.ts
export function parseDecimal(raw) {
  const value = raw.trim();
  if (!value || !/^(?:\d+|\d+[.,]\d+|[.,]\d+)$/.test(value)) return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}
export function diagnose(dose, seconds) {
  if (dose > 16.2) return {
    kind:'dose-high', title:'Слишком много кофе',
    recommendation:'Сократи время работы кофемолки и повторно взвесь дозу. Цель — 16,0 г. Регулятор FINE / COARSE пока не меняй.',
    nextAction:'Скорректируй вес и проверь снова.'
  };
  if (dose < 15.8) return {
    kind:'dose-low', title:'Слишком мало кофе',
    recommendation:'Увеличь время работы кофемолки и повторно взвесь дозу. Цель — 16,0 г. Регулятор FINE / COARSE пока не меняй.',
    nextAction:'Скорректируй вес и проверь снова.'
  };
  if (seconds < 20) return {
    kind:'fast', title:'Пролив слишком быстрый', badge:'FINE · МЕЛЬЧЕ',
    recommendation:'Сделай помол немного мельче, в сторону FINE, и повтори пролив.',
    explanation:'Мелкий помол обычно увеличивает время пролива.',
    nextAction:'Измени помол небольшим шагом, проверь дозу и повтори пролив.'
  };
  if (seconds > 25) return {
    kind:'slow', title:'Пролив слишком медленный', badge:'COARSE · КРУПНЕЕ',
    recommendation:'Сделай помол немного крупнее, в сторону COARSE, и повтори пролив.',
    explanation:'Крупный помол обычно сокращает время пролива.',
    nextAction:'Измени помол небольшим шагом, проверь дозу и повтори пролив.'
  };
  return {
    kind:'ok', title:'Отлично! Всё в норме', badge:'В ДИАПАЗОНЕ',
    recommendation:'Доза и время соответствуют рабочему стандарту. Оставь настройки и оцени вкус эспрессо.',
    nextAction:'Сохрани текущие настройки и оцени вкус.'
  };
}
export function renderEspresso({app,el,add,section,base,back,point}) {
  if (!point || String(point.id)==='18') return back();
  base(back);
  const root=el('div',null,'espresso-screen');
  add(app,root);
  add(root,el('small',point.name||point.short),el('h2','Помол и пролив'));
  const intro=section(); intro.className='espresso-intro';
  add(intro,el('small','РАБОЧИЙ СТАНДАРТ'),el('h3','Настройка эспрессо'),el('p','Сначала проверь дозу кофе, затем время пролива.','muted'));
  const targets=el('div',null,'espresso-targets');
  for (const [label,value,detail] of [['Доза','16,0 г','Допуск ±0,2 г'],['Пролив','20–25 сек','Целевое время']]) {
    const item=el('div',null,'espresso-target');add(item,el('small',label),el('strong',value),el('small',detail));add(targets,item);
  }
  add(intro,targets);add(root,intro);
  const form=el('form');form.noValidate=true;
  const panel=section();panel.className='espresso-measure';
  function field(id,title,placeholder,unit,help) {
    const label=el('label',title);label.htmlFor=id;
    const input=el('input'); input.id=id;input.type='text';input.inputMode='decimal';input.autocomplete='off';input.placeholder=placeholder;
    const hint=el('small',help);hint.id=id+'-help';input.setAttribute('aria-describedby',hint.id);
    const err=el('p','', 'error espresso-error');err.id=id+'-error';err.hidden=true;
    const line=el('div',null,'espresso-input');add(line,input,el('span',unit));
    add(panel,label,line,hint,err);return {input,err,hint};
  }
  const dose=field('espresso-dose','Фактическая доза','16,0','г','Взвесь молотый кофе.');
  const time=field('espresso-time','Время пролива','23','сек','Укажи измеренное время.');
  const check=el('button','Проверить','primary');check.type='submit';
  add(panel,check);add(form,panel);add(root,form);
  const result=section();result.className='espresso-result';result.setAttribute('aria-live','polite');result.setAttribute('aria-atomic','true');add(root,result);
  function idle(){result.className='espresso-result';result.replaceChildren(el('h3','Готов к проверке'),el('p','Введи фактическую дозу и время пролива.','muted'));}
  function error(field,msg){field.err.hidden=!msg;field.err.textContent=msg||'';field.input.setAttribute('aria-invalid',String(!!msg));field.input.setAttribute('aria-describedby',msg?field.err.id:field.hint.id);}
  for(const field of [dose,time])field.input.addEventListener('input',()=>{error(field,'');idle();});
  form.addEventListener('submit',event=>{
    event.preventDefault();const d=parseDecimal(dose.input.value),t=parseDecimal(time.input.value);
    error(dose,d===null?'Введи вес числом, например 16,0.':'');error(time,t===null?'Введи время числом, например 23.':'');
    if(d===null||t===null){idle();(d===null?dose:time).input.focus();return;}
    const r=diagnose(d,t);result.className='espresso-result espresso-'+r.kind;result.replaceChildren();
    add(result,el('small','РЕЗУЛЬТАТ ПРОВЕРКИ'),el('h3',r.title));
    if(r.badge)add(result,el('div',r.badge,'espresso-direction'));
    add(result,el('p',r.recommendation));if(r.explanation)add(result,el('p',r.explanation,'muted'));
    const next=el('div',null,'espresso-next');add(next,el('small','СЛЕДУЮЩЕЕ ДЕЙСТВИЕ'),el('p',r.nextAction));add(result,next);
  });
  idle();
  const guide=section();guide.className='espresso-guide';
  const direction=el('div',null,'espresso-grind');add(direction,el('span','FINE · мельче'),el('span','↔'),el('span','COARSE · крупнее'));
  add(guide,el('h3','Регулятор помола'),direction,el('p','Меняй помол небольшими шагами. После изменения проверь дозу и повтори пролив.','muted'),el('small','Вес и время — ориентиры. Оценивай также вкус эспрессо.'));
  add(root,guide);
}
