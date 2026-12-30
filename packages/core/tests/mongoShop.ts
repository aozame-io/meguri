/** A shop in MongoDB, for the tests. */
export const MONGO_SHOP = `mongodb

reads Access patterns
  a customer: customers by _id
  by e-mail: customers by email
  newest orders: orders by customerId sorted orderedAt desc
  oldest orders: orders by customerId sorted orderedAt
  orders of a time: orders by customerId, orderedAt..
  open orders: orders by customerId, status sorted orderedAt desc
  orders to send: orders by status sorted orderedAt
  cheap orders: orders by customerId, total.. sorted orderedAt desc
  orders by total: orders by customerId sorted total
  orders of a product: orders by lines.productId
  order with customer: orders + customers by _id
  customer with orders: customers + orders by email
  customer with reviews: customers + reviews by _id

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
  total: decimal | null
  lines: object[]
  lines.productId: objectId
  lines.quantity: int
  index customerId, orderedAt desc
  index lines.productId

collection reviews
  _id: objectId
  customerId: objectId -> customers
  stars: int
`;
