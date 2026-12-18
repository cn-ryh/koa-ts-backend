export const PRODUCT_CATEGORIES = ["数码", "图书", "服饰", "食品", "文具"] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export type Role = "BUYER" | "SELLER";
export type UserStatus = 0 | 1;
export type ProductStatus = "on" | "off";
export type OrderStatus = "created" | "paid" | "cancelled";
export type PaymentMethod = "alipay" | "wechat";
export type PaymentStatus = "processing" | "paid" | "failed";

export interface AccountRecord {
  id: number;
  account: string;
  passwordHash: string;
  name: string;
  phone: string;
  role: Role;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BuyerRecord {
  id: number;
  accountId: number;
  name: string;
  phone: string;
  status: UserStatus;
  cooperationStatus: 1 | 2;
  createdAt: string;
  updatedAt: string;
}

export interface SellerRecord {
  id: number;
  accountId: number;
  name: string;
  phone: string;
  shopName: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRecord {
  id: number;
  title: string;
  price: number;
  stock: number;
  category: ProductCategory;
  status: ProductStatus;
  sellerName: string;
  description: string;
  sellerId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderRecord {
  id: number;
  orderNo: string;
  productId: number;
  productTitle: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  paidAt: string | null;
  buyerId: number;
  buyerAccountId: number;
}

export interface PaymentRecord {
  paymentId: string;
  orderId: number;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  createdAt: string;
  startedAt: number;
  paidAt: string | null;
}
