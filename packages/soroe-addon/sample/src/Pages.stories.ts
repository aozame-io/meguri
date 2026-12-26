import type { Meta, StoryObj } from '@soroe/soroe';

type Page = { title: string; lines: readonly string[]; button: string };

const add = (tag: string, text: string, style = ''): HTMLElement =>
  Object.assign(document.createElement(tag), { textContent: text, style });

const meta: Meta<Page> = {
  title: 'Shop/Pages',
  render({ title, lines, button }) {
    const page = add('main', '', 'font:16px sans-serif;padding:16px');
    page.append(
      add('h1', title, 'font-size:24px'),
      ...lines.map((line) => add('p', line, 'padding:16px;background:#eef2f8;border-radius:8px')),
      add('button', button, 'font:inherit;padding:12px 24px'),
    );
    return page;
  },
};
export default meta;
type Story = StoryObj<Page>;

export const Coffee: Story = {
  args: { title: 'Coffee', lines: ['Dark roast', 'Light roast'], button: 'To the cart' },
};
export const SoldOut: Story = {
  args: { title: 'Coffee', lines: ['Sold out until Monday'], button: 'Tell me' },
};
export const Checkout: Story = {
  args: { title: 'Checkout', lines: ['Name', 'Email'], button: 'Order' },
};
export const Thanks: Story = {
  args: { title: 'Thank you', lines: ['Your order is on its way.'], button: 'Back' },
};
