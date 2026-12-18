// GHD Университи-04 (id 18). Источник: фото таблицы маркировок,
// с исправлением пользователя: вскрытые сосиски — 24 ч, не 36 ч.
export const isGhd = point => String(point?.id) === '18';
export const hasDisplay = point => !isGhd(point);
export const ghdGroups = Object.freeze({ fridge: 'Холодильник', warm: 'В тепле', freezer: 'Морозилка' });
export const ghdProducts = Object.freeze([
  {id:'fr-sauce',group:'fridge',name:'Соусы',amount:72,unit:'h'},
  {id:'fr-ketchup',group:'fridge',name:'Кетчуп',amount:5,unit:'d'},
  {id:'fr-danish',group:'fridge',name:'Булочка датская',amount:5,unit:'d'},
  {id:'fr-french',group:'fridge',name:'Французская булочка',amount:3,unit:'d'},
  {id:'fr-cucumber',group:'fridge',name:'Огурцы',amount:7,unit:'d',note:'7 дней по аннотации. Проверьте срок на упаковке; не превышайте его.'},
  {id:'fr-toast',group:'fridge',name:'Сыр тостовый',amount:3,unit:'d'},
  {id:'fr-mozzarella',group:'fridge',name:'Сыр моцарелла',amount:3,unit:'d'},
  {id:'fr-cabbage',group:'fridge',name:'Капуста квашеная',amount:30,unit:'d'},
  {id:'fr-sausage',group:'fridge',name:'Сосиски вскрытые',amount:24,unit:'h',note:'Актуальный срок: 24 часа после вскрытия.'},
  {id:'wa-sauce',group:'warm',name:'Соусы',amount:12,unit:'h'},
  {id:'wa-cucumber',group:'warm',name:'Огурцы',amount:3,unit:'h'},
  {id:'wa-cabbage',group:'warm',name:'Капуста квашеная',amount:3,unit:'h'},
  {id:'wa-sausage',group:'warm',name:'Сосиски',amount:3,unit:'h'},
  {id:'wa-sriracha',group:'warm',name:'Шрирача',amount:1,unit:'m'},
  {id:'wa-danish',group:'warm',name:'Булочки датские',amount:1,unit:'d'},
  {id:'wa-french',group:'warm',name:'Булочки френчи',amount:3,unit:'d'},
  {id:'fz-fries',group:'freezer',name:'Фри',amount:7,unit:'d'},
  {id:'fz-country',group:'freezer',name:'Картошка по-деревенски',amount:7,unit:'d'},
  {id:'fz-strips',group:'freezer',name:'Стрипсы',manual:true},
  {id:'fz-cheese',group:'freezer',name:'Палочки сырные',manual:true}
]);
const unitNames={h:'ч',d:'сут.',m:'мес.'};
export const ghdDuration = p => p.manual?'По аннотации производителя':`${p.amount} ${unitNames[p.unit]}`;
export const ghdHours = (amount,unit) => unit==='h'?amount:unit==='d'?amount*24:Infinity;
export function ghdLabel(date,time,amount,unit){
  if(!['h','d','m'].includes(unit)||!Number.isSafeInteger(amount)||amount<1||amount>({h:87600,d:3650,m:120}[unit])) throw Error('Укажите корректный срок хранения');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Укажите фактическую дату начала срока');
  const withTime=ghdHours(amount,unit)<=72;
  if((withTime||time)&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||'')) throw Error('Укажите фактическое время начала хранения');
  const a=new Date(`${date}T${time||'00:00'}:00Z`);
  if(!Number.isFinite(+a)||a.toISOString().slice(0,10)!==date) throw Error('Некорректная дата');
  const b=new Date(a);
  if(unit==='m'){
    const day=b.getUTCDate(); b.setUTCDate(1); b.setUTCMonth(b.getUTCMonth()+amount);
    b.setUTCDate(Math.min(day,new Date(Date.UTC(b.getUTCFullYear(),b.getUTCMonth()+1,0)).getUTCDate()));
  }else b.setTime(+b+ghdHours(amount,unit)*3600000);
  if(!Number.isFinite(+b)||b.getUTCFullYear()>9999) throw Error('Некорректный срок');
  // Формат штампа с фото: ДД ММ ЧЧММ либо ДД ММ ГГГГ.
  const fmt=d=>{const s=d.toISOString();return `${s.slice(8,10)} ${s.slice(5,7)} ${withTime?s.slice(11,16).replace(':',''):s.slice(0,4)}`;};
  return {lines:[fmt(a),fmt(b)],withTime,exact:time?`${b.toISOString().slice(8,10)}.${b.toISOString().slice(5,7)}.${b.toISOString().slice(0,4)} ${b.toISOString().slice(11,16)}`:null};
}
export function renderGhdReference({el,add,section}){
  const card=section();add(card,el('h3','Сроки хранения GHD · Университи-04'));
  for(const [group,title] of Object.entries(ghdGroups)){
    add(card,el('h3',title));
    for(const p of ghdProducts.filter(p=>p.group===group)){
      add(card,el('p',`${p.name} — ${ghdDuration(p)}`));
      if(p.note)add(card,el('small',p.note));
    }
  }
  add(card,el('small','Сроки из памятки GHD, с актуальным исправлением для вскрытых сосисок (24 ч).'));
  return card;
}
export function renderGhdCalculator({app,el,add,section,base,back,point}){
  if(!isGhd(point))return back();
  base(back);add(app,el('small',point.name),el('h2','Калькулятор маркировок GHD'));
  const option=(value,text)=>{const o=el('option',text);o.value=value;return o;};
  const group=el('select');for(const [id,title] of Object.entries(ghdGroups))add(group,option(id,title));
  const q=el('input');q.type='search';q.placeholder='Найти продукт';
  const select=el('select');
  const form=section();
  add(app,el('label','Условия хранения'),group,q,el('label','Продукт'),select,form);
  function showProduct(){
    form.replaceChildren();const p=ghdProducts.find(p=>p.id===select.value);
    if(!p){add(form,el('p','Продукт не найден','muted'));return;}
    add(form,el('h3',p.name),el('p',`${ghdGroups[p.group]} · ${ghdDuration(p)}`));
    if(p.note)add(form,el('p',p.note,'muted'));
    const amount=el('input');amount.type='number';amount.min='1';amount.step='1';amount.placeholder='Срок с упаковки';
    const unit=el('select');add(unit,option('h','Часы'),option('d','Сутки'),option('m','Календарные месяцы'));
    if(p.manual)add(form,el('label','Введите срок по аннотации производителя'),amount,unit);
    const date=el('input');date.type='date';
    const time=el('input');time.type='time';
    const timeLabel=el('label','Время (МСК)');
    const out=section();
    add(form,el('label',p.id==='fr-sausage'?'Дата вскрытия':'Фактическая дата начала срока по инструкции'),date,timeLabel,time,out);
    function update(){
      out.replaceChildren();
      const n=p.manual?Number(amount.value):p.amount;
      const u=p.manual?unit.value:p.unit;
      const needsTime=ghdHours(n,u)<=72;
      timeLabel.textContent=needsTime?'Время начала хранения (МСК)':'Время начала хранения (МСК, если известно)';
      if(p.manual&&!amount.value){add(out,el('p','Укажите срок с упаковки.','muted'));return;}
      if(!date.value||(needsTime&&!time.value)){add(out,el('p','Укажите фактическое начало срока хранения.','muted'));return;}
      try{
        const result=ghdLabel(date.value,time.value,n,u);
        const label=el('div',null,'label');add(label,...result.lines.map(line=>el('div',line)));
        add(out,el('small',`${n} ${unitNames[u]} · Готовая маркировка`),label);
        if(!result.withTime&&result.exact)add(out,el('small','Точное окончание срока (МСК): '+result.exact));
        add(out,el('small',result.withTime?'Формат: день, месяц, время.':'Формат: день, месяц, год.'));
      }catch(e){add(out,el('p',e.message,'error'));}
    }
    amount.oninput=unit.onchange=date.onchange=time.onchange=update;
    add(form,el('small','Не превышайте исходный срок годности и срок производителя. Расчёт не продлевает срок уже вскрытого продукта.'));
    update();
  }
  function filter(){
    const old=select.value;
    select.replaceChildren();
    for(const p of ghdProducts.filter(p=>p.group===group.value&&p.name.toLowerCase().includes(q.value.trim().toLowerCase())))add(select,option(p.id,p.name));
    if([...select.options].some(o=>o.value===old))select.value=old;
    showProduct();
  }
  group.onchange=()=>{q.value='';filter();};q.oninput=filter;select.onchange=showProduct;filter();
}
