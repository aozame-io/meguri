/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';

import { OFFERED } from '../../../meguri/src/offered';
import { ShapeIcon } from '../../../meguri/src/shapeIcon';
import { useWords } from './useWords';

import s from './parts.module.css';

/** A shape as a small picture of itself, in the color of the text around it. */
const meta = {
  title: 'Parts/Icons/ShapeIcon',
  component: ShapeIcon,
  args: { shape: 'rhombus' },
  render: ({ shape }) => (
    <div className={s['icons']}>
      <ShapeIcon shape={shape} />
    </div>
  ),
} satisfies Meta<typeof ShapeIcon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** All that the list of shapes offers, by kind, with their names. */
export const AllIcons: Story = {
  render: function All() {
    const { shapeKinds, shapeNames } = useWords();
    return (
      <>
        {OFFERED.map(([kind, shapes]) => (
          <section key={kind}>
            <h2>{shapeKinds[kind]}</h2>
            <ul className={s['icons']}>
              {shapes.map((shape) => (
                <li key={shape}>
                  <ShapeIcon shape={shape} />
                  {shapeNames[shape] ?? shape}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </>
    );
  },
};
