import { expect, test } from 'vitest';
import { changes, mergeCards, type List, type Note } from '../../src/lib/paper/merge';

const list: List = {
  id: 'l',
  kind: 'list',
  name: 'Bolt',
  items: ['a', 'b', 'c'].map((id) => ({
    id,
    text: id,
    done: false,
    qty: '',
    createdAt: '2026-01-01T00:00:00Z',
  })),
};
const note: Note = { id: 'n', kind: 'note', title: 'Menü', name: 'Menü', text: 'Tea' };
test('merge different properties, additions, deletion and order by id', () => {
  const local = structuredClone(list),
    remote = structuredClone(list);
  local.items[1]!.done = true;
  local.items.reverse();
  remote.items[1]!.qty = '1 kg';
  remote.items.shift();
  remote.items.push({ ...remote.items[0]!, id: 'd' });
  const result = mergeCards([list], [local], [remote])[0] as List;
  expect(result.items.map((x) => x.id)).toEqual(['c', 'd', 'b']);
  expect(result.items[2]).toMatchObject({ done: true, qty: '1 kg' });
});
test('independent edits of title and text do not create a conflict', () => {
  const result = mergeCards(
    [note],
    [{ ...note, text: 'Víz' }],
    [{ ...note, title: 'Nyár', name: 'Nyár' }]
  );
  expect(result).toEqual([{ ...note, title: 'Nyár', name: 'Nyár', text: 'Víz' }]);
});
test('changed card deleted elsewhere survives as a separate copy', () => {
  const result = mergeCards([note], [{ ...note, text: 'Víz' }], []);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({ name: 'Menü (helyi másolat)', text: 'Víz' });
  expect(result[0]?.id).not.toBe(note.id);
});
test('retry of acknowledged changes does not duplicate additions', () => {
  const edited = { ...note, text: 'Méz' };
  expect(mergeCards([note], [edited, list], [edited, list])).toEqual([edited, list]);
  expect(changes([list, note], [edited])).toEqual({
    order: ['n'],
    deleted: ['l'],
    changes: [edited],
  });
});
test('revert after a sent check keeps other concurrent changes', () => {
  const sent = structuredClone(list);
  sent.items[0]!.done = true;
  const remote = structuredClone(sent);
  remote.items[2]!.done = true;
  const result = mergeCards([sent], [list], [remote])[0] as List;
  expect(result.items.map((r) => r.done)).toEqual([false, false, true]);
});
