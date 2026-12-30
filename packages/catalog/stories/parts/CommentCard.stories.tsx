/** @jsxImportSource #jsx */
import { useLocale } from '@najimu/ui/preact';
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect, fn } from '@soroe/soroe/test';
import { type Comment, sure, CommentId } from 'meguri/preact';

import { CommentCard, type CommentCardProps } from '../../../meguri/src/commentCard';
import { inEnglish } from '../../texts/language';
import { InPanel } from './inPanel';
import { useWords } from './useWords';

import s from './parts.module.css';

const comment: Comment = {
  id: sure(CommentId, 'c1'),
  by: 'Mika',
  at: '2026-04-01T09:30:00.000Z',
  text: 'Could this be checked while the reader types?',
  place: { x: 0.5, y: 0.5 },
  replies: [],
};
const answered: Comment = {
  ...comment,
  replies: [
    {
      id: sure(CommentId, 'r1'),
      by: 'Ren',
      at: '2026-04-01T10:05:00.000Z',
      text: 'Yes, from now on.',
    },
  ],
};

type Args = Omit<CommentCardProps, 'words' | 'locale'>;
/** One comment of the panel. A press opens it, with the replies and what can be done with it. */
const meta: Meta<Args> = {
  title: 'Parts/Comments/CommentCard',
  component: CommentCard,
  args: {
    comment,
    sign: '1',
    page: undefined,
    author: 'Ren',
    isOpen: false,
    onOpen: fn(),
    onReply: fn(),
    onChange: fn(),
  },
  render: function Listed(args) {
    const words = useWords();
    const locale = useLocale(undefined);
    return (
      <InPanel>
        <ul className={s['list']}>
          <CommentCard {...args} words={words} locale={locale} />
        </ul>
      </InPanel>
    );
  },
};
export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** Somebody else's comment can be answered and settled. */
export const Open: Story = {
  args: { comment: answered, isOpen: true },
  play: inEnglish(async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: /repl/iu }), 'Thank you');
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await expect(args.onReply).toHaveBeenCalledWith('Thank you');
  }),
};

/** One's own can be put in other words and deleted too. */
export const OnesOwn: Story = { args: { author: 'Mika', isOpen: true } };

/** What it asked for is done. While all pages are listed, it says which one it is on. */
export const Settled: Story = { args: { comment: { ...answered, done: true }, page: 'Sign in' } };

const decided: Comment = {
  ...comment,
  text: 'Should orders go straight into the database?',
  done: true,
  replies: [
    {
      id: sure(CommentId, 'r1'),
      by: 'Ren',
      at: '2026-04-01T10:05:00.000Z',
      as: 'objection',
      text: 'A queue is one more thing to run.',
    },
    {
      id: sure(CommentId, 'r2'),
      by: 'Claude',
      at: '2026-04-01T10:20:00.000Z',
      as: 'decision',
      text: 'Through a queue, because orders come in bursts.',
    },
  ],
};
/** What was decided stands below the question, also while it is closed. */
export const Decided: Story = { args: { comment: decided } };

/** Open, it has the reasons and what was said against it. */
export const DecidedOpen: Story = { args: { comment: decided, isOpen: true } };

/** Without the name of an author it is only read. */
export const ToRead: Story = {
  args: { comment: answered, author: undefined, isOpen: true },
};
