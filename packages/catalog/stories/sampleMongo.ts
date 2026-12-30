/** A shop in MongoDB. One thing that is asked of it has no index yet. */
import { readDiagram } from 'meguri/preact';

export const mongoShop = await readDiagram(`mongodb

reads Access patterns
  A customer by e-mail: customers by email
  Orders of a customer: orders by customerId sorted orderedAt desc
  An order with its customer: orders + customers by _id
  Orders of a product: orders by lines.productId
  Orders to send: orders by status sorted orderedAt

collection customers
  _id: objectId
  email: string (required)
  address.city: string
  tags: string[]
  index email (unique)

collection orders
  _id: objectId
  customerId: objectId -> customers (required)
  status: string
  orderedAt: date
  lines: object[]
  lines.productId: objectId
  lines.quantity: int
  index customerId, orderedAt desc
  index lines.productId
`);
