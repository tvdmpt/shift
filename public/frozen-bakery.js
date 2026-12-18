// Индивидуальные правила для ЗИЛ, ВК03, Автозаводской, Лужников 03 и Университи-02.
const bakeryPointIds = new Set(['1', '4', '8', '14', '17']);
export const hasFrozenBakery = point => bakeryPointIds.has(String(point?.id));
export const croissantStages = Object.freeze({
  freezer: { title: 'Морозилка', hours: 90 * 24, basis: 'Дата изготовления' },
  fridge: { title: 'Холодильник', hours: 5 * 24, basis: 'Дата перекладывания из морозилки' },
  display: { title: 'Витрина', hours: 24, basis: 'Дата выкладки из холодильника' }
});

// UTC применяется только как арифметическая шкала для введённого московского времени.
// Дата без времени допускается только для срока, заданного целыми сутками > 3 суток.
export function bakeryLabel(date, time, hours) {
  if (!Number.isSafeInteger(hours) || hours <= 0 || hours > 24 * 3650)
    throw Error('Укажите корректный срок с упаковки');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Укажите дату начала срока');
  const dateOnly = !time;
  if (dateOnly && (hours <= 72 || hours % 24 !== 0))
    throw Error('Для этого срока укажите точное время начала хранения');
  if (!dateOnly && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('Укажите корректное время');
  const a = new Date(`${date}T${time || '00:00'}:00Z`);
  if (!Number.isFinite(+a) || a.toISOString().slice(0,10) !== date) throw Error('Некорректная дата');
  const b = new Date(+a + hours * 3600000);
  if (!Number.isFinite(+b) || b.getUTCFullYear() > 9999) throw Error('Некорректный срок');
  const fmt = (d, clock = false) => {
    const s = d.toISOString();
    return `${s.slice(8,10)}.${s.slice(5,7)}${clock ? ' '+s.slice(11,16) : '.'+s.slice(0,4)}`;
  };
  return { lines: [fmt(a,hours<=72), fmt(b,hours<=72)], exact: dateOnly ? fmt(b) : `${fmt(b)} ${b.toISOString().slice(11,16)}`, dateOnly };
}

// Для кукисов — шесть календарных месяцев от выбранной даты.
export function cookieLabel(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Укажите дату начала срока');
  const a = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(+a) || a.toISOString().slice(0,10) !== date) throw Error('Некорректная дата');
  const b = new Date(a);
  const day = b.getUTCDate();
  b.setUTCDate(1);
  b.setUTCMonth(b.getUTCMonth()+6);
  b.setUTCDate(Math.min(day,new Date(Date.UTC(b.getUTCFullYear(),b.getUTCMonth()+1,0)).getUTCDate()));
  if (b.getUTCFullYear()>9999) throw Error('Некорректный срок');
  const fmt=d=>{const s=d.toISOString();return `${s.slice(8,10)}.${s.slice(5,7)}.${s.slice(0,4)}`;};
  return [fmt(a),fmt(b)];
}

export function renderFrozenBakery({app, el, add, section, base, back, point}) {
  if (!hasFrozenBakery(point)) return back();
  base(back);
  add(app, el('small',point.name), el('h2','Кукисы и круассаны'));
  const product=el('select');
  const option=(value,text)=>{const o=el('option',text);o.value=value;return o;};
  add(product,option('croissant','Круассаны'),option('cookie','Кукисы'));
  const form=section();
  add(app,el('label','Продукт'),product,form);
  function render(){
    form.replaceChildren();
    const isCookie=product.value==='cookie';
    const choice=el('select');
    if(isCookie){
      add(choice,option('arrival','Изготовления / размораживания'),option('made','Изготовления'));
      add(form,el('label','Что написано на упаковке?'),choice,el('p','Срок годности: 6 календарных месяцев.'));
    }else{
      for(const [key,stage] of Object.entries(croissantStages)) add(choice,option(key,stage.title));
      add(form,el('label','Этап хранения'),choice);
    }
    const basis=el('label');
    const hint=el('p','','muted');
    const date=el('input');date.type='date';
    const time=el('input');time.type='time';
    const timeLabel=el('label','Время (МСК)');
    const out=section();
    function update(){
      const stage=croissantStages[choice.value];
      const hours=isCookie ? null : stage.hours;
      basis.textContent=isCookie?(choice.value==='arrival'?'Дата поставки (размораживания)':'Дата изготовления с упаковки'):stage.basis;
      hint.textContent=isCookie?(choice.value==='arrival'?'Если размораживание происходит при поставке, укажи фактическую дату поставки.':'Укажи дату изготовления с упаковки, а не дату поставки.'):`Срок хранения: ${stage.hours/24} сут. от выбранной даты.`;
      const needsTime=!isCookie&&(hours<=72||hours%24!==0||choice.value!=='freezer');
      timeLabel.textContent=needsTime?'Время (МСК)':'Время (МСК, если указано на упаковке)';
      out.replaceChildren();
      if(!date.value){add(out,el('p','Укажи фактическую дату начала срока.','muted'));return;}
      if(needsTime&&!time.value){add(out,el('p','Укажи фактическое время начала хранения.','muted'));return;}
      try{
        if(isCookie){
          const lines=cookieLabel(date.value);
          add(out,el('small','6 месяцев · Готовая маркировка'));
          const label=el('div',null,'label');add(label,...lines.map(line=>el('div',line)));add(out,label);return;
        }
        const result=bakeryLabel(date.value,time.value,hours);
        add(out,el('small',`${hours} ч · Готовая маркировка`));
        const label=el('div',null,'label');add(label,...result.lines.map(line=>el('div',line)));add(out,label);
        if(hours>72&&!result.dateOnly)add(out,el('small','Точное окончание срока (МСК): '+result.exact));
        if(result.dateOnly)add(out,el('small','Время изготовления не указано: результат только по календарной дате.'));
      }catch(e){add(out,el('p',e.message,'error'));}
    }
    choice.onchange=()=>{date.value='';time.value='';update();};
    date.onchange=time.onchange=update;
    add(form,hint,basis,date);
    if(!isCookie)add(form,timeLabel,time);
    add(form,out);
    if(!isCookie){
      const rules=section();
      add(rules,el('h3','Правила хранения круассанов'),el('p','Морозилка: изготовление + 90 суток.'),el('p','Холодильник: перекладывание из морозилки + 5 суток.'),el('p','Витрина: выкладка из холодильника + 1 сутки.'),el('p','На каждом этапе указывай фактическую дату перехода. Повторно замораживать после разморозки запрещено.','error'));
      add(form,rules);
    }
    add(form,el('small','Не превышай срок годности производителя и действующие предельные сроки партии. Не используй расчёт для перемаркировки просроченной продукции.'));
    update();
  }
  product.onchange=render;render();
}
