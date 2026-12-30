/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';

import { TableIcon, type TableIconName } from '../../../meguri/src/tableIcon';

import s from './parts.module.css';

const NAMES: readonly TableIconName[] = [
  'table',
  'merge',
  'split',
  'row-before',
  'row-after',
  'row-back',
  'row-on',
  'row-remove',
  'row-select',
  'row-even',
  'column-before',
  'column-after',
  'column-back',
  'column-on',
  'column-remove',
  'column-select',
  'column-even',
  'lines-all',
  'lines-inner',
  'lines-outer',
  'lines-none',
  'lines-top',
  'lines-right',
  'lines-bottom',
  'lines-left',
];

/** On the buttons for the rows, columns and lines of a table. */
const meta = {
  title: 'Parts/Icons/TableIcon',
  component: TableIcon,
  args: { name: 'table' },
  render: ({ name }) => (
    <div className={s['icons']}>
      <TableIcon name={name} />
    </div>
  ),
} satisfies Meta<typeof TableIcon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** All of them, with the names that they have in the code. */
export const AllIcons: Story = {
  render: () => (
    <ul className={s['icons']}>
      {NAMES.map((name) => (
        <li key={name}>
          <TableIcon name={name} />
          {name}
        </li>
      ))}
    </ul>
  ),
};
