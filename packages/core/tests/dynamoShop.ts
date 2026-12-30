/** A shop in one table of DynamoDB, for the tests. */
import type { Diagram } from '../src/index';

export const SHOP = `dynamodb

reads Access patterns
  profile: Customer by customerId
  by e-mail: Customer by email
  newest orders: Order by customerId sorted orderedAt desc
  orders of a time: Order by customerId, orderedAt..
  customer with orders: Customer + Order by customerId
  order with lines: Order + Line by orderId
  open orders: Order by status sorted orderedAt
  lines of a product: Line by productId
  orders by total: Order by customerId sorted total
  cheap orders: Order by customerId, total..

table Shop
  key: PK, SK
  GSI1: GSI1PK, GSI1SK
  GSI2: status, orderedAt (KEYS_ONLY)

item Customer
  PK = CUSTOMER#{customerId}
  SK = PROFILE
  GSI1PK = EMAIL#{email}
  GSI1SK = CUSTOMER
  name: S

item Order
  PK = CUSTOMER#{customerId}
  SK = ORDER#{orderedAt}#{orderId}
  GSI1PK = ORDER#{orderId}
  GSI1SK = ORDER
  status: S
  orderedAt: S
  total: N

item Line
  PK = ORDER#{orderId}
  SK = ITEM#{productId}
  GSI1PK = ORDER#{orderId}
  GSI1SK = ITEM#{productId}
  quantity: N
`;

export const pageOf = (diagram: Diagram) => {
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  return page;
};
