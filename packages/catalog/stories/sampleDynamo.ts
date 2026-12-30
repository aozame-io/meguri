/** A shop in one table of DynamoDB. One thing that is asked of it has no key yet. */
import { readDiagram } from 'meguri/preact';

export const dynamoShop = await readDiagram(`dynamodb

reads Access patterns
  A customer: Customer by customerId
  A customer by e-mail: Customer by email
  Orders of a customer: Order by customerId sorted orderedAt desc
  An order with its lines: Order + Line by orderId
  Orders to send: Order by status sorted orderedAt

table Shop
  key: PK, SK
  GSI1: GSI1PK, GSI1SK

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
`);
