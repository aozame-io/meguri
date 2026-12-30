/** Drawings to begin with: designs for databases that find things by keys and indexes. */
import { fromText, type Template } from './template';

export const DESIGNS: readonly Template[] = [
  {
    kind: 'software',
    words: {
      en: [
        'Design for DynamoDB',
        'Access patterns',
        'Profile of a customer',
        'Customer by e-mail',
        'Newest orders of a customer',
        'An order with its lines',
        'Open orders, oldest first',
        'Customer',
        'Order',
        'Line',
      ],
      ja: [
        'DynamoDB の設計',
        'アクセスパターン',
        '顧客のプロフィール',
        'メールアドレスで顧客を探す',
        '顧客の注文を新しい順に',
        '注文と、その明細',
        '発送待ちの注文を古い順に',
        '顧客',
        '注文',
        '明細',
      ],
      zh: [
        'DynamoDB 设计',
        '访问模式',
        '客户资料',
        '按邮箱查找客户',
        '客户的最新订单',
        '订单及其明细',
        '待发货订单，从旧到新',
        '客户',
        '订单',
        '明细',
      ],
    },
    draw: fromText(`dynamodb

reads $1
  $2: $7 by customerId
  $3: $7 by email
  $4: $8 by customerId sorted orderedAt desc
  $5: $8 + $9 by orderId
  $6: $8 by status sorted orderedAt

table Shop
  key: PK, SK
  GSI1: GSI1PK, GSI1SK
  GSI2: status, orderedAt

item $7
  PK = CUSTOMER#{customerId}
  SK = PROFILE
  GSI1PK = EMAIL#{email}
  GSI1SK = CUSTOMER
  name: S

item $8
  PK = CUSTOMER#{customerId}
  SK = ORDER#{orderedAt}#{orderId}
  GSI1PK = ORDER#{orderId}
  GSI1SK = ORDER
  status: S
  orderedAt: S
  total: N

item $9
  PK = ORDER#{orderId}
  SK = ITEM#{productId}
  GSI1PK = ORDER#{orderId}
  GSI1SK = ITEM#{productId}
  quantity: N`),
  },
  {
    kind: 'software',
    words: {
      en: [
        'Design for MongoDB',
        'Access patterns',
        'Customer by e-mail',
        'Newest orders of a customer',
        'An order with its customer',
        'Orders of a product',
        'Open orders, oldest first',
      ],
      ja: [
        'MongoDB の設計',
        'アクセスパターン',
        'メールアドレスで顧客を探す',
        '顧客の注文を新しい順に',
        '注文と、その顧客',
        '商品が入っている注文',
        '発送待ちの注文を古い順に',
      ],
      zh: [
        'MongoDB 设计',
        '访问模式',
        '按邮箱查找客户',
        '客户的最新订单',
        '订单及其客户',
        '包含某商品的订单',
        '待发货订单，从旧到新',
      ],
    },
    draw: fromText(`mongodb

reads $1
  $2: customers by email
  $3: orders by customerId sorted orderedAt desc
  $4: orders + customers by _id
  $5: orders by lines.productId
  $6: orders by status sorted orderedAt

collection customers
  _id: objectId
  name: string (required)
  email: string (required)
  address.city: string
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
  index status, orderedAt
  index lines.productId`),
  },
];
