/** Pages of a shop in two groups, for the diagram editor. */
import { newDiagram, type Diagram, type Page } from 'meguri/preact';

const page = (name: string, folder?: string): Page => {
  const [first] = newDiagram(name).pages;
  if (first === undefined) throw new Error('a new drawing has a page');
  return { ...first, folder };
};

export const grouped: Diagram = {
  ...newDiagram(),
  pages: [
    page('Overview'),
    page('Cart', 'Orders'),
    page('Payment', 'Orders'),
    page('Refund', 'Orders'),
    page('Shelves', 'Storage'),
    page('Delivery', 'Storage'),
  ],
};
