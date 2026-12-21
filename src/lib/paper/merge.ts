import { generateId } from '../utils/uuid';

export interface Row {
  id: string;
  text: string;
  qty: string;
  done: boolean;
  createdAt: string;
}
interface Entry {
  id: string;
  name: string;
}
export interface Note extends Entry {
  kind: 'note';
  title: string;
  text: string;
}
export interface List extends Entry {
  kind: 'list';
  items: Row[];
}
export type Card = Note | List;

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => Object.hasOwn(b, k) && same(Reflect.get(a, k), Reflect.get(b, k)))
  );
}

function indexed<T extends { id: string }>(values: T[]) {
  return new Map(values.map((v) => [v.id, v]));
}

// Reorder only when this device moved common entries. Keep independent additions
// from both sides adjacent to their nearest surviving neighbour.
function sequence<T extends { id: string }>(
  base: T[],
  local: T[],
  remote: T[],
  combine: (old: T, mine: T, theirs: T) => T,
  recover?: (mine: T) => T
): T[] {
  const prior = indexed(base),
    mine = indexed(local),
    theirs = indexed(remote);
  const out = indexed(remote);
  for (const old of base) if (!mine.has(old.id)) out.delete(old.id);
  for (const item of local) {
    const old = prior.get(item.id),
      other = theirs.get(item.id);
    if (!old) {
      if (!other) out.set(item.id, item);
    } else if (!same(old, item)) {
      if (other) out.set(item.id, combine(old, item, other));
      else if (recover) {
        const copy = recover(item);
        out.set(copy.id, copy);
      }
    }
  }
  const ids = (xs: T[]) => xs.map((v) => v.id);
  const moved = !same(
    ids(base).filter((id) => mine.has(id)),
    ids(local).filter((id) => prior.has(id))
  );
  const order = ids(moved ? local : remote).filter((id) => out.has(id));
  const other = ids(moved ? remote : local);
  let cursor = 0;
  for (const id of other) {
    if (!out.has(id)) continue;
    const at = order.indexOf(id);
    if (at >= 0) cursor = at + 1;
    else order.splice(cursor++, 0, id);
  }
  const sorted = new Set([...order, ...out.keys()]);
  return Array.from(sorted, (id) => out.get(id)!);
}

function mergeRow(old: Row, mine: Row, theirs: Row): Row {
  return {
    ...theirs,
    text: mine.text === old.text ? theirs.text : mine.text,
    qty: mine.qty === old.qty ? theirs.qty : mine.qty,
    done: mine.done === old.done ? theirs.done : mine.done,
  };
}

export function mergeCards(base: Card[], local: Card[], remote: Card[]): Card[] {
  if (same(base, local)) return remote;
  if (same(base, remote)) return local;
  const copies: Card[] = [];
  function recover(card: Card): Card {
    const name = card.name.slice(0, 460) + ' (helyi másolat)';
    return card.kind === 'note'
      ? { ...card, name, title: name, id: generateId() }
      : { ...card, name, id: generateId() };
  }
  const merged = sequence<Card>(
    base,
    local,
    remote,
    (old, mine, theirs) => {
      if (old.kind === 'note' && mine.kind === 'note' && theirs.kind === 'note') {
        const conflict = (['text', 'title'] as const).some(
          (k) => old[k] !== mine[k] && old[k] !== theirs[k] && mine[k] !== theirs[k]
        );
        if (conflict) {
          copies.push(recover(mine));
          return theirs;
        }
        const title = old.title === mine.title ? theirs.title : mine.title;
        const text = old.text === mine.text ? theirs.text : mine.text;
        return { ...theirs, title, text, name: title || text.trim().split('\n')[0]!.slice(0, 48) };
      }
      if (old.kind === 'list' && mine.kind === 'list' && theirs.kind === 'list') {
        return {
          ...theirs,
          name: old.name === mine.name ? theirs.name : mine.name,
          items: sequence(old.items, mine.items, theirs.items, mergeRow),
        };
      }
      return theirs;
    },
    recover
  );
  return [...copies, ...merged];
}

export function changes(base: Card[], local: Card[]) {
  const prior = indexed(base),
    next = indexed(local);
  return {
    order: local.map((x) => x.id),
    deleted: base.filter((x) => !next.has(x.id)).map((x) => x.id),
    changes: local.filter((x) => !same(x, prior.get(x.id))),
  };
}
