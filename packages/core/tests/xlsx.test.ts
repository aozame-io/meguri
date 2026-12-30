import { describe, expect, test } from 'bun:test';

import { seenIn } from '../src/cells/looks';
import { worthsOf } from '../src/cells/worth';
import { zipOf } from '../src/file/zip';
import { readDiagram, type Diagram } from '../src/index';

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const rels = (all: readonly (readonly [string, string])[]): string =>
  `<Relationships>${all.map(([type, to], i) => `<Relationship Id="r${String(i + 1)}" Type="${REL}/${type}" Target="${to}"/>`).join('')}</Relationships>`;

type Sheet = { readonly name?: string; readonly state?: string; readonly inside: string };
type Sample = {
  readonly sheets: readonly Sheet[];
  readonly shared?: string;
  readonly styles?: string;
  readonly theme?: string;
  readonly settings?: string;
};
/** A file as Excel writes it. */
function workbook({ sheets, shared = '', styles = '', theme = '', settings = '' }: Sample): File {
  const list = sheets.map(
    ({ name = 'One', state }, i) =>
      `<sheet name="${name}" sheetId="${String(i + 1)}" ${state === undefined ? '' : `state="${state}" `}r:id="r${String(i + 1)}"/>`,
  );
  const files: Record<string, string> = {
    '_rels/.rels': rels([['officeDocument', 'xl/workbook.xml']]),
    'xl/workbook.xml': `<?xml version="1.0"?><workbook>${settings}<sheets>${list.join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': rels([
      ...sheets.map((_, i) => ['worksheet', `worksheets/sheet${String(i + 1)}.xml`] as const),
      ['sharedStrings', 'sharedStrings.xml'],
      ['styles', 'styles.xml'],
      ['theme', 'theme/theme1.xml'],
    ]),
    'xl/sharedStrings.xml': `<sst>${shared}</sst>`,
    'xl/styles.xml': `<styleSheet>${styles}</styleSheet>`,
    'xl/theme/theme1.xml': theme,
    ...Object.fromEntries(
      sheets.map(({ inside }, i) => [
        `xl/worksheets/sheet${String(i + 1)}.xml`,
        `<worksheet>${inside}</worksheet>`,
      ]),
    ),
  };
  const packed = zipOf(
    Object.entries(files).map(([name, text]) => ({ name, bytes: new TextEncoder().encode(text) })),
  );
  return new File([packed], 'sales.xlsx');
}
const read = (sample: Sample): Promise<Diagram> => readDiagram(workbook(sample));
const data = (rows: string): Sheet => ({ inside: `<sheetData>${rows}</sheetData>` });
const rowsOf = ({ pages }: Diagram, page = 0) => pages[page]?.cells?.rows;

describe('a workbook of Excel', () => {
  test('has a page for each sheet that is seen, with its texts and its widths', async () => {
    const diagram = await read({
      shared:
        '<si><t>東京</t><rPh sb="0" eb="2"><t>トウキョウ</t></rPh></si><si><r><t>a &amp; </t></r><r><t xml:space="preserve">b_x000A_c</t></r></si><si><t>=1+1</t></si>',
      sheets: [
        {
          name: 'Sales',
          inside:
            '<cols><col min="1" max="1" width="30" customWidth="true" hidden="false"/><col min="2" max="16384" width="9"/></cols><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="3"><c r="B3" t="s"><v>2</v></c><c t="b"><v>1</v></c><c t="inlineStr"><is><t>in</t></is></c><c t="e"><v>#N/A</v></c><c s="0"/></row></sheetData>',
        },
        { name: 'Secret', state: 'hidden', inside: '' },
        { name: 'Last', inside: '<mergeCells count="1"><mergeCell ref="A1:B2"/></mergeCells>' },
      ],
    });
    expect(diagram.pages.map(({ name }) => name)).toEqual(['Sales', 'Last']);
    expect(diagram.pages[0]?.cells).toEqual({
      rows: [['東京', 'a & b\nc'], [], ['', "'=1+1", 'TRUE', 'in', '#N/A']],
      widths: { 0: 215 },
    });
    expect([...(diagram.unread ?? [])]).toEqual(['hidden', 'merged']);
    // A file of ours is made when it is saved
    expect(diagram.format).toBeUndefined();
  });

  test('shows numbers as their cells do, without losing a digit', async () => {
    const styles = `<numFmts><numFmt numFmtId="170" formatCode="&quot;¥&quot;#,##0"/><numFmt numFmtId="171" formatCode="yyyy&quot;年&quot;m&quot;月&quot;d&quot;日&quot;"/><numFmt numFmtId="172" formatCode="yyyy-mm-dd hh:mm"/><numFmt numFmtId="173" formatCode="0.00&quot; days&quot;"/></numFmts><cellXfs>${[
      0, 170, 171, 172, 9, 14, 46, 173, 4,
    ]
      .map((id) => `<xf numFmtId="${String(id)}"/>`)
      .join('')}</cellXfs>`;
    const cells = [
      [0, '1234567890123'],
      [0, '0.30000000000000004'],
      [1, '-1234.5'],
      [2, '46386'],
      [3, '46386.75'],
      [4, '0.125'],
      [5, '1'],
      [6, '1.5'],
      [7, '2.25'],
      [8, '1000000'],
    ];
    const row = cells.map(([s, v]) => `<c s="${String(s)}"><v>${String(v)}</v></c>`).join('');
    const diagram = await read({ styles, sheets: [data(`<row>${row}</row>`)] });
    const table = diagram.pages[0]?.cells ?? { rows: [] };
    const worths = worthsOf(table);
    expect(table.rows[0]?.map((_, at) => seenIn(table, worths, 0, at))).toEqual([
      '1234567890123',
      '0.3',
      '-¥1,235',
      '2026/12/30',
      '2026-12-30 18:00',
      '13%',
      '1900/01/01',
      '36:00:00',
      '2.25',
      '1,000,000.00',
    ]);
    // What is behind the point is only not seen
    expect(table.rows[0]?.[2]).toBe('-1234.5');
    expect(table.rows[0]?.[5]).toBe('12.5%');
    const old = await read({
      styles,
      settings: '<workbookPr date1904="1"/>',
      sheets: [data('<row><c s="5"><v>0</v></c></row>')],
    });
    expect(rowsOf(old)).toEqual([['1904/01/01']]);
  });

  test('has the colors and lines of its cells, also those of a theme', async () => {
    const styles =
      '<fonts><font><color theme="1"/></font><font><b/></font></fonts>' +
      '<fills><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE08A"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor theme="4" tint="0.5"/></patternFill></fill></fills>' +
      '<borders><border><left/><right/></border><border><left style="thin"><color auto="1"/></left><top style="double"/><bottom/></border></borders>' +
      '<cellStyleXfs><xf fillId="2"/></cellStyleXfs><cellXfs><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="0" fillId="2" borderId="1"/><xf numFmtId="0" fontId="0" fillId="3"/><xf fontId="1"/></cellXfs>';
    const sheets = [
      data('<row r="1"><c r="A1" s="1"><v>1</v></c><c r="B1" s="2"/><c r="C1"/></row>'),
    ];
    const theme =
      '<a:theme><a:clrScheme><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:accent1><a:srgbClr val="4472C4"/></a:accent1></a:clrScheme></a:theme>';
    const diagram = await read({ styles, theme, sheets });
    expect(diagram.pages[0]?.cells?.looks).toEqual([
      { cells: 'A1', fill: '#ffe08a', lines: 'tl' },
      { cells: 'B1', fill: '#a2b9e2' },
    ]);
    expect(diagram.unread).toBeUndefined();
    const bold = await read({ styles, sheets: [data('<row><c s="3"><v>1</v></c></row>')] });
    expect([...(bold.unread ?? [])]).toEqual(['look']);
  });

  test('keeps the sums that come to the same here, and the results of the others', async () => {
    const diagram = await read({
      sheets: [
        data(
          '<row r="1"><c r="A1"><v>2</v></c><c r="B1"><f t="shared" ref="B1:B2" si="0">A1*2</f><v>4</v></c><c r="C1"><f>SUM(A:A)</f><v>5</v></c></row>' +
            '<row r="2"><c r="A2"><v>3</v></c><c r="B2"><f t="shared" si="0"/><v>6</v></c><c r="C2"><f>VLOOKUP(1,A1:B2,2)</f><v>7</v></c><c r="D2"><f>Other!A1</f><v>8</v></c><c r="E2"><f>A1+1</f><v>99</v></c><c r="F2"><f t="array" ref="F2">A1:A2*2</f><v>4</v></c><c r="G2"><f>A1/0</f><v/></c></row>',
        ),
      ],
    });
    expect(rowsOf(diagram)).toEqual([
      ['2', '=A1*2', '=SUM(A:A)'],
      ['3', '=A2*2', '7', '8', '99', '4', '=A1/0'],
    ]);
    expect([...(diagram.unread ?? [])]).toEqual(['sums']);
  });

  test('that is damaged is refused with words, and soon', async () => {
    const whole = new Uint8Array(await workbook({ sheets: [data('')] }).arrayBuffer());
    const cut = [100, 400, whole.length - 30].map(
      (end) => new File([whole.slice(0, end)], 'a.xlsx'),
    );
    const far = [
      '<row r="999999"><c r="A999999"><v>1</v></c></row>',
      '<row r="1"><c r="ZZZ1"><v>1</v></c></row>',
      Array.from(
        { length: 200 },
        (_, i) => `<row r="${String(i + 1)}"><c r="XFD${String(i + 1)}"><v>1</v></c></row>`,
      ).join(''),
    ].map((rows) => workbook({ sheets: [data(rows)] }));
    const all = await Promise.allSettled([...cut, ...far].map((file) => readDiagram(file)));
    all.forEach((one) => {
      expect(one).toMatchObject({ status: 'rejected', reason: { name: 'DiagramError' } });
    });
  });
  test('with nonsense in it is read as far as it goes', async () => {
    const odd = [
      '<row r="-1"><c r="??"><v>x</v></c></row>',
      '<row r="1"><c r="A1" t="s"><v>99</v></c><c s="99"><v>1e999</v></c><c><f>((((</f><v>3</v></c></row>',
      `<row><c ${'a="b" '.repeat(100_000)}`,
      `<row><c r="${'A'.repeat(100_000)}`,
      '<c><v>'.repeat(50_000),
    ];
    const all = await Promise.all(odd.map((rows) => read({ sheets: [data(rows)] })));
    expect(all.map((one) => rowsOf(one)?.[0])).toEqual([
      ['x'],
      ['', '1e999', '3'],
      undefined,
      undefined,
      undefined,
    ]);
  });
});
