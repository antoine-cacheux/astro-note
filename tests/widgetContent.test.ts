import { noteToWidgetRows, toggleTaskInHtml } from '../src/domain/widgetContent';

const TASKS =
  '<ul data-type="taskList">' +
  '<li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>Lait</p></div></li>' +
  '<li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Pain &amp; beurre</p></div></li>' +
  '</ul>';

describe('noteToWidgetRows', () => {
  it('découpe titres, paragraphes, puces, listes numérotées et citations', () => {
    const rows = noteToWidgetRows(
      '<h1>Courses</h1><p>Pour <strong>samedi</strong></p><p></p>' +
        '<ul><li><p>Un</p></li><li><p>Deux</p></li></ul>' +
        '<ol><li><p>Premier</p></li><li><p>Second</p></li></ol>' +
        '<blockquote><p>Citation</p></blockquote><img src="images/a.jpg">',
    );
    expect(rows.map((r) => [r.kind, r.text, r.number])).toEqual([
      ['h1', 'Courses', undefined],
      ['text', 'Pour samedi', undefined],
      ['bullet', 'Un', undefined],
      ['bullet', 'Deux', undefined],
      ['number', 'Premier', 1],
      ['number', 'Second', 2],
      ['quote', 'Citation', undefined],
      ['image', 'Image', undefined],
    ]);
  });

  it('lit les cases à cocher, leur état et leur rang', () => {
    expect(noteToWidgetRows(TASKS)).toEqual([
      { kind: 'task', text: 'Lait', depth: 0, checked: false, taskIndex: 0 },
      { kind: 'task', text: 'Pain & beurre', depth: 0, checked: true, taskIndex: 1 },
    ]);
  });

  it('gère les listes imbriquées (profondeur) et une case vide', () => {
    const rows = noteToWidgetRows(
      '<ul><li><p>Parent</p><ul><li><p>Enfant</p></li></ul></li></ul>' +
        '<ul data-type="taskList"><li data-checked="false" data-type="taskItem"><div><p></p></div></li></ul>',
    );
    expect(rows.map((r) => [r.kind, r.text, r.depth])).toEqual([
      ['bullet', 'Parent', 0],
      ['bullet', 'Enfant', 1],
      ['task', '', 0],
    ]);
  });

  it('accepte le texte brut et le HTML vide', () => {
    expect(noteToWidgetRows('')).toEqual([]);
    expect(noteToWidgetRows('<p>a<br>b</p>')).toEqual([{ kind: 'text', text: 'a b', depth: 0 }]);
  });
});

describe('toggleTaskInHtml', () => {
  it('coche puis décoche une case précise, sans toucher aux autres', () => {
    const once = toggleTaskInHtml(TASKS, 0)!;
    expect(noteToWidgetRows(once).map((r) => r.checked)).toEqual([true, true]);
    const twice = toggleTaskInHtml(once, 1)!;
    expect(noteToWidgetRows(twice).map((r) => r.checked)).toEqual([true, false]);
    expect(toggleTaskInHtml(twice, 0)).toBe(toggleTaskInHtml(TASKS, 1));
  });

  it('renvoie null pour une case inexistante', () => {
    expect(toggleTaskInHtml(TASKS, 2)).toBeNull();
    expect(toggleTaskInHtml('<p>rien</p>', 0)).toBeNull();
  });
});
