import type { Meta, StoryObj } from '@soroe/soroe';
import { expect } from '@soroe/soroe/test';

const add = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, style = '') => {
  const element = document.createElement(tag);
  element.textContent = text;
  element.style.cssText = style;
  return element;
};

/** Its docs page ends with a diagram of what the play functions below do. */
const meta: Meta = {
  title: 'Shop/Sign up',
  tags: ['autodocs'],
  render() {
    const page = add('main', '', 'font:16px sans-serif;padding:16px');
    const label = add('label', 'Email ', 'display:block;margin-block-end:16px');
    const field = add('input', '', 'font:inherit;padding:8px');
    const problem = add('p', 'This is no email address.', 'color:#b3261e');
    problem.role = 'alert';
    const button = add('button', 'Continue', 'font:inherit;padding:12px 24px');
    label.append(field);
    button.addEventListener('click', () => {
      if (field.value.includes('@'))
        page.replaceChildren(add('h1', 'Thank you'), add('p', 'We have sent you a letter.'));
      else button.before(problem);
    });
    page.append(add('h1', 'Sign up', 'font-size:24px'), label, button);
    return page;
  },
};
export default meta;
type Story = StoryObj;

export const Mistyped: Story = {
  async play({ canvas, userEvent }) {
    await userEvent.type(canvas.getByLabelText('Email'), 'mika');
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }));
    await expect(canvas.getByRole('alert')).toBeVisible();
  },
};
export const SignedUp: Story = {
  async play({ canvas, userEvent }) {
    await userEvent.type(canvas.getByLabelText('Email'), 'mika@example.com');
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }));
    await expect(await canvas.findByText('Thank you')).toBeVisible();
  },
};
