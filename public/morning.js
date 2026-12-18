// Утренние задачи — справочник, не дополнительная отчётность.

// Московское время (UTC+3). Время влияет только на порядок разделов.
export function shiftPriority(now = Date.now()) {
  const msk = new Date(now + 3 * 60 * 60 * 1000);
  const minutes = msk.getUTCHours() * 60 + msk.getUTCMinutes();
  if (minutes >= 7 * 60 && minutes < 11 * 60) return 'morning';
  if (minutes >= 19 * 60 && minutes < 22 * 60) return 'closing';
  return 'normal';
}

export function renderMorning({el,add,section,tile,point,hasDisplay,phase,openEspresso,openReport}) {
  const card = section();
  card.className = 'morning-panel';
  add(card,
    el('small',phase==='morning'?'УТРЕННИЙ ИНТЕНСИВ · 07:00–11:00':'УТРО · 07:00–11:00'),
    el('h3','Утренняя подготовка'),
    el('p','Главный приоритет утра — выручка и обслуживание гостей. Качественное закрытие помогает подготовить точку заранее.','muted')
  );
  if (hasDisplay) add(card,tile('Витрина','Выкладка · эталон · комментарии',()=>openReport('display')));
  // GHD Университи-04 (id 18): настройка эспрессо не требуется.
  if (String(point?.id) !== '18') {
    add(card,tile('Помол и пролив','Настройка эспрессо · проверка и подсказки',openEspresso));
  }
  add(card,tile('Маркировки','Проверить актуальность · калькулятор · справочник',()=>openReport('labels')));
  const notes=el('ul');
  add(notes,el('li','Заполнить журналы.'),el('li','Поддерживать чистоту рабочих зон в течение смены.'));
  add(card,notes,el('small','Справочный блок. Дополнительные отчёты не требуются. Доступен в любое время.'));
  return card;
}
