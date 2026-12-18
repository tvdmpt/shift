// Смена v0.5.1 — справочник поставок (без учёта и отчётности).
export const suppliers = Object.freeze([
  'ТД Лето', 'Молочная империя', 'ООО «Боржоми»', 'Скай',
  'Мяопродукт', 'Фабрика ВБ еда', 'ИП Сенникова', 'ООО «МЕГАФУД»',
  'ООО «СИТИ»', 'ИП Макеев кофе', 'ИП Власенко И.Ю.',
  'Григорян Рафик Айкович', 'Булки PRO'
]);

export const discrepancyNotice = 'Если продукции приехало больше или меньше, чем указано в бумажной накладной, сделайте вычерк на накладной и незамедлительно сообщите МС.';

const normalize = (s) => String(s).toLowerCase().replace(/ё/g, 'е')
  .replace(/[«»"']/g, '').replace(/\s+/g, ' ').trim();

export function findSuppliers(query = '') {
  const q = normalize(query);
  return suppliers.filter(name => normalize(name).includes(q) ||
    (name === 'Булки PRO' && normalize('Булки ПРО').includes(q)));
}

export function supplierSteps(name) {
  if (!suppliers.includes(name)) throw new Error('Поставщик не найден');
  if (name === 'ООО «Боржоми»') return [
    'При поставке воды 19 л проверить накладную.',
    'Отдать поставщику все пустые и бракованные бутыли. Пересчитать, сколько бутылей передано.',
    'Пересчитать и принять бутыли с водой, которые привёз поставщик.',
    'В верхней таблице накладной указать фактическое количество полученных бутылей («Кол. факт»).',
    'В нижней таблице указать количество возвращённых бутылей цифрами и прописью («Бутыли. Всего возвращено»).',
    'При расхождениях сделать вычерк на накладной и незамедлительно сообщить МС.',
    'Принять накладную.',
    'Выложить накладную'
  ];
  return [
    'Проверить накладную',
    'Пересчитать продукцию',
    'При расхождениях сделать вычерк на накладной и сообщить МС',
    'Принять накладную',
    name === 'Булки PRO'
      ? 'Выложить накладную через бот как «Фабрика ВБ Еда»'
      : 'Выложить накладную через бот'
  ];
}

export function renderSuppliers({ app, el, add, tile, section, base, back, point }) {
  let query = '';
  function showList() {
    base(back);
    add(app, el('small', point.name || point.short), el('h2', 'Поставки'),
      el('p', 'Выберите поставщика, чтобы открыть алгоритм приёмки.', 'muted'));
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Поиск поставщика…';
    search.setAttribute('aria-label', 'Поиск поставщика');
    search.value = query;
    const list = el('div');
    function update() {
      query = search.value;
      list.replaceChildren();
      const matches = findSuppliers(query);
      if (!matches.length) add(list, el('p', 'Поставщик не найден', 'muted'));
      for (const name of matches) add(list, tile(name, 'Алгоритм приёмки', () => showSupplier(name)));
    }
    search.oninput = update;
    add(app, search, list);
    update();
  }
  function showSupplier(name) {
    base(showList);
    add(app, el('small', point.name || point.short), el('h2', name),
      el('small', 'АЛГОРИТМ ПРИЁМКИ'));
    const steps = section();
    const ol = el('ol');
    ol.style.paddingInlineStart = '24px';
    ol.style.margin = '0';
    for (const step of supplierSteps(name)) {
      const li = el('li', step);
      li.style.padding = '9px 0';
      li.style.lineHeight = '1.5';
      add(ol, li);
    }
    add(steps, ol);
    if (name === 'Булки PRO') {
      const alias = section();
      add(alias, el('h3', 'Важно: рабочий бот'),
        el('p', 'Булки PRO отсутствуют в базе рабочего бота. Выбирайте «Фабрика ВБ Еда» при выкладке накладной.'));
      add(app, steps, alias);
    } else add(app, steps);
    if (name === 'ООО «Боржоми»') {
      const example = section();
      const picture = el('img');
      picture.src = '/materials/suppliers/borjomi-example.png';
      picture.alt = 'Пример заполнения накладной: полученные и возвращённые бутыли';
      picture.loading = 'lazy';
      picture.style.width = '100%';
      picture.style.height = 'auto';
      picture.style.display = 'block';
      const link = el('a', 'Открыть пример крупнее');
      link.href = picture.src;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      add(example, el('h3', 'Как заполнить накладную'),
        el('p', 'Верхняя таблица — сколько привёз поставщик. Нижняя — сколько бутылей мы вернули поставщику.'),
        picture, link);
      add(app, example);
    }
    const warning = section();
    warning.style.border = '1px solid #ba985f';
    add(warning, el('h3', 'Важно для всех поставок'), el('p', discrepancyNotice));
    add(app, warning);
  }
  showList();
}
