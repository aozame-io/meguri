/** The documents that a project begins with, together with the drawings that come into them. */
import { expect, test } from 'bun:test';

import { readDiagram } from '@meguri-dev/core';
import { documentFrom } from '@meguri-dev/core/later';
import { newProject } from '@meguri-dev/project';

const files = new Map(newProject('在庫').map(({ path, text }) => [path, text]));
const design = files.get('02_基本設計/基本設計書.md') ?? '';
const drawing = files.get('02_基本設計/設計の図.megu') ?? '';
const filled = async (text: string) =>
  documentFrom(await readDiagram(text), { name: '', file: '基本設計書.md', before: design });

test('an empty drawing leaves the design as it is', async () => {
  const { text } = await filled(drawing);
  expect(text).toBe(design);
});

test('each mark in the design is filled when all pages are drawn on', async () => {
  const things = [
    { id: 'a', shape: 'screen', text: 'ログイン' },
    { id: 'b', shape: 'screen', text: '一覧' },
    { from: 'a', to: 'b', text: '押す' },
  ];
  const drawn = drawing.replaceAll('"things": []', `"things": ${JSON.stringify(things)}`);
  const { text, pictures, gone } = await filled(drawn);
  expect(gone).toEqual([]);
  expect(pictures).toHaveLength(3);
  expect(text).toContain('| 1 | ログイン |');
  expect(text).toContain('見出しを「## BD-001 注文画面」のように番号で始め');
});
