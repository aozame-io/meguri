/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';

import { AlignIcon, type AlignIconName } from '../../../meguri/src/alignIcon';

import s from './parts.module.css';

const NAMES: readonly AlignIconName[] = [
  'left',
  'center',
  'right',
  'top',
  'middle',
  'bottom',
  'spread-x',
  'spread-y',
  'size-x',
  'size-y',
];

/** On the buttons that line shapes up, space them out and make them as large as each other. */
const meta = {
  title: 'Parts/Icons/AlignIcon',
  component: AlignIcon,
  args: { name: 'left' },
  render: ({ name }) => (
    <div className={s['icons']}>
      <AlignIcon name={name} />
    </div>
  ),
} satisfies Meta<typeof AlignIcon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** All of them, with the names that they have in the code. */
export const AllIcons: Story = {
  render: () => (
    <ul className={s['icons']}>
      {NAMES.map((name) => (
        <li key={name}>
          <AlignIcon name={name} />
          {name}
        </li>
      ))}
    </ul>
  ),
};
