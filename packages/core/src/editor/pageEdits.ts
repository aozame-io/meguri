/** Edits of which pages there are. */
import { newPage, type Diagram } from '../model';
import { named } from './edits';
import type { Moment } from './moments';

type Pages = {
  readonly now: () => Moment;
  readonly commit: (next: Partial<Moment>) => void;
  readonly inStep: (next: Diagram) => Diagram;
};
export const pageEdits = ({ now, commit, inStep }: Pages) => ({
  addPage(name: string): void {
    const next = newPage(name);
    const { diagram: all } = now();
    commit({ diagram: { ...all, pages: [...all.pages, next] }, page: next.id, selection: [] });
  },
  renamePage(id: string, name: string): void {
    const { diagram: all } = now();
    commit({ diagram: { ...all, pages: all.pages.map((one) => named(one, id, name)) } });
  },
  removePage(id: string): void {
    const { diagram: all, page: shown } = now();
    const at = all.pages.findIndex((one) => one.id === id);
    if (at === -1 || all.pages.length < 2) return;
    const pages = all.pages.filter((one) => one.id !== id);
    const next = shown === id ? (pages[Math.max(0, at - 1)]?.id ?? '') : shown;
    commit({ diagram: inStep({ ...all, pages }), page: next, selection: [] });
  },
});
