import { hashPassword } from "../utils/security.js";
import type {
  AccountRecord,
  BuyerRecord,
  OrderRecord,
  PaymentRecord,
  ProductCategory,
  ProductRecord,
  ProductStatus,
  SellerRecord,
} from "./types.js";

const SEED_TIMESTAMP = "2026-11-15T00:00:00.000Z";

const SEED_BUYER_PASSWORD_HASH = hashPassword("buyer123");
const SEED_SELLER_PASSWORD_HASH = hashPassword("seller123");

type SeedProduct = {
  id: number;
  title: string;
  price: number;
  stock: number;
  category: ProductCategory;
  status: ProductStatus;
  sellerName: string;
  description: string;
};

const SEED_PRODUCTS: SeedProduct[] = [
  {
    id: 1,
    title: "降噪蓝牙耳机 Pro",
    price: 19900,
    stock: 12,
    category: "数码",
    status: "on",
    sellerName: "校园数码铺",
    description: "主动降噪，续航 30 小时，适合图书馆使用。",
  },
  {
    id: 2,
    title: "考研数学复习全书",
    price: 4990,
    stock: 30,
    category: "图书",
    status: "on",
    sellerName: "旧书回收站",
    description: "九成新，附赠真题册。",
  },
  {
    id: 3,
    title: "晨光中性笔 12 支装",
    price: 1999,
    stock: 50,
    category: "文具",
    status: "on",
    sellerName: "校园数码铺",
    description: "0.5mm 黑色，考试专用。",
  },
  {
    id: 4,
    title: "《百年孤独》精装版",
    price: 3990,
    stock: 0,
    category: "图书",
    status: "on",
    sellerName: "旧书回收站",
    description: "魔幻现实主义代表作，全新未拆封。",
  },
  {
    id: 5,
    title: "坚果礼盒（迎新版）",
    price: 8900,
    stock: 6,
    category: "食品",
    status: "off",
    sellerName: "校园文创社",
    description: "节令坚果礼盒，内含六种坚果。",
  },
  {
    id: 6,
    title: "校园文创贴纸（单张）",
    price: 199,
    stock: 999,
    category: "文具",
    status: "on",
    sellerName: "校园文创社",
    description: "校徽图案，防水耐磨，可贴笔记本或行李箱。",
  },
  {
    id: 7,
    title: "机械键盘 87 键",
    price: 25900,
    stock: 1,
    category: "数码",
    status: "on",
    sellerName: "校园数码铺",
    description: "青轴，白色背光，宿舍友好度一般。",
  },
  {
    id: 8,
    title: "兰州大学纪念卫衣",
    price: 12900,
    stock: 8,
    category: "服饰",
    status: "off",
    sellerName: "校园文创社",
    description: "加绒款，校徽刺绣，M/L/XL 可选。",
  },
  {
    id: 9,
    title: "手工辣椒酱（500g）",
    price: 2590,
    stock: 40,
    category: "食品",
    status: "on",
    sellerName: "校园文创社",
    description: "本地特产，宿舍必备下饭神器。",
  },
  {
    id: 10,
    title: "A4 笔记本 3 本装",
    price: 2490,
    stock: 25,
    category: "文具",
    status: "on",
    sellerName: "校园数码铺",
    description: "80 页横线，适合记课堂笔记。",
  },
  {
    id: 11,
    title: "速干运动 T 恤",
    price: 5900,
    stock: 3,
    category: "服饰",
    status: "on",
    sellerName: "校园文创社",
    description: "透气速干，适合体育课与夜跑。",
  },
  {
    id: 12,
    title: "考研英语真题（2005-2025）",
    price: 3590,
    stock: 20,
    category: "图书",
    status: "on",
    sellerName: "旧书回收站",
    description: "含详细解析，字迹干净。",
  },
  {
    id: 13,
    title: "笔记本内胆包 14 寸",
    price: 6900,
    stock: 15,
    category: "数码",
    status: "on",
    sellerName: "校园数码铺",
    description: "防泼水，适配主流 14 寸轻薄本。",
  },
  {
    id: 14,
    title: "二手 27 寸显示器",
    price: 9999999,
    stock: 2,
    category: "数码",
    status: "on",
    sellerName: "校园数码铺",
    description: "毕业清仓，2K 分辨率，含 HDMI 线。",
  },
  {
    id: 15,
    title: "桌面护眼台灯",
    price: 4590,
    stock: 6,
    category: "数码",
    status: "on",
    sellerName: "校园数码铺",
    description: "三档色温，USB 供电。",
  },
  {
    id: 16,
    title: "☕ 宿舍用保温杯",
    price: 3290,
    stock: 18,
    category: "文具",
    status: "on",
    sellerName: "校园文创社",
    description: "500ml，316 不锈钢，杯身带校徽。",
  },
  {
    id: 17,
    title: "高等数学（第七版）上册",
    price: 4590,
    stock: 12,
    category: "图书",
    status: "on",
    sellerName: "旧书回收站",
    description: "有少量笔记，不影响阅读。",
  },
  {
    id: 18,
    title: "英语四级词汇书",
    price: 1990,
    stock: 5,
    category: "图书",
    status: "off",
    sellerName: "旧书回收站",
    description: "按词频编排，附例句。",
  },
  {
    id: 19,
    title: "蓝白格子衬衫",
    price: 6900,
    stock: 9,
    category: "服饰",
    status: "on",
    sellerName: "校园文创社",
    description: "纯棉，宽松版型，男女同款。",
  },
  {
    id: 20,
    title: "校运会纪念棒球帽",
    price: 3590,
    stock: 14,
    category: "服饰",
    status: "on",
    sellerName: "校园文创社",
    description: "可调节，遮阳防晒。",
  },
  {
    id: 21,
    title: "手冲挂耳咖啡 10 包",
    price: 2990,
    stock: 33,
    category: "食品",
    status: "on",
    sellerName: "校园文创社",
    description: "中深烘焙，自习室续命装。",
  },
  {
    id: 22,
    title: "兰州牛肉面速食装",
    price: 1590,
    stock: 60,
    category: "食品",
    status: "on",
    sellerName: "校园文创社",
    description: "免煮冲泡，附赠辣油包。",
  },
  {
    id: 23,
    title:
      "九成新英语听力耳机二手转让含原装收纳盒与两副耳帽可小刀兰州大学本部自提优先诚心要的联系请备注宿舍楼号",
    price: 8990,
    stock: 4,
    category: "数码",
    status: "on",
    sellerName: "校园数码铺",
    description: "含原装收纳盒与两副耳帽，本部自提优先。",
  },
  {
    id: 24,
    title: "<script>alert('xss')</script> 二手教材",
    price: 1299,
    stock: 7,
    category: "图书",
    status: "on",
    sellerName: "旧书回收站",
    description: "二手教材，笔记完整，不影响阅读。",
  },
];

const SEED_ORDERS: Array<Omit<OrderRecord, "buyerId" | "buyerAccountId">> = [
  {
    id: 1,
    orderNo: "SO202611150001",
    productId: 2,
    productTitle: "考研数学复习全书",
    quantity: 1,
    unitPrice: 4990,
    totalAmount: 4990,
    status: "paid",
    createdAt: "2026-11-15T02:10:00.000Z",
    paidAt: "2026-11-15T02:10:20.000Z",
  },
  {
    id: 2,
    orderNo: "SO202611180001",
    productId: 9,
    productTitle: "手工辣椒酱（500g）",
    quantity: 2,
    unitPrice: 2590,
    totalAmount: 5180,
    status: "created",
    createdAt: "2026-11-18T09:30:00.000Z",
    paidAt: null,
  },
];

export class Store {
  accounts: AccountRecord[] = [];
  buyers: BuyerRecord[] = [];
  sellers: SellerRecord[] = [];
  products: ProductRecord[] = [];
  orders: OrderRecord[] = [];
  payments: PaymentRecord[] = [];

  private accountIdSeq = 0;
  private buyerIdSeq = 0;
  private sellerIdSeq = 0;
  private productIdSeq = 0;
  private orderIdSeq = 0;
  private paymentIdSeq = 0;

  constructor() {
    this.reset();
  }

  reset(): void {
    this.accounts.length = 0;
    this.buyers.length = 0;
    this.sellers.length = 0;
    this.products.length = 0;
    this.orders.length = 0;
    this.payments.length = 0;
    this.accountIdSeq = 0;
    this.buyerIdSeq = 0;
    this.sellerIdSeq = 0;
    this.productIdSeq = 0;
    this.orderIdSeq = 0;
    this.paymentIdSeq = 0;

    const buyerAccount: AccountRecord = {
      id: 1,
      account: "buyer",
      passwordHash: SEED_BUYER_PASSWORD_HASH,
      name: "演示买家",
      phone: "13800000001",
      role: "BUYER",
      status: 1,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
    const sellerAccount: AccountRecord = {
      id: 2,
      account: "seller",
      passwordHash: SEED_SELLER_PASSWORD_HASH,
      name: "演示卖家",
      phone: "13800000002",
      role: "SELLER",
      status: 1,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
    this.accounts.push(buyerAccount, sellerAccount);

    const buyer: BuyerRecord = {
      id: 1,
      accountId: 1,
      name: "演示买家",
      phone: "13800000001",
      status: 1,
      cooperationStatus: 1,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
    this.buyers.push(buyer);

    const seller: SellerRecord = {
      id: 1,
      accountId: 2,
      name: "演示卖家",
      phone: "13800000002",
      shopName: "校园数码铺",
      status: 1,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
    this.sellers.push(seller);

    for (const seed of SEED_PRODUCTS) {
      this.products.push({
        ...seed,
        sellerId: 1,
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      });
    }

    for (const seed of SEED_ORDERS) {
      this.orders.push({ ...seed, buyerId: 1, buyerAccountId: 1 });
    }

    this.accountIdSeq = 2;
    this.buyerIdSeq = 1;
    this.sellerIdSeq = 1;
    this.productIdSeq = 24;
    this.orderIdSeq = 2;
    this.paymentIdSeq = 0;
  }

  nextAccountId(): number {
    this.accountIdSeq += 1;
    return this.accountIdSeq;
  }

  nextBuyerId(): number {
    this.buyerIdSeq += 1;
    return this.buyerIdSeq;
  }

  nextSellerId(): number {
    this.sellerIdSeq += 1;
    return this.sellerIdSeq;
  }

  nextProductId(): number {
    this.productIdSeq += 1;
    return this.productIdSeq;
  }

  nextOrderId(): number {
    this.orderIdSeq += 1;
    return this.orderIdSeq;
  }

  nextPaymentSeq(): number {
    this.paymentIdSeq += 1;
    return this.paymentIdSeq;
  }

  nextPaymentId(): string {
    return `PAY${String(this.nextPaymentSeq()).padStart(10, "0")}`;
  }
}

export const store = new Store();

export function resetStore(): void {
  store.reset();
}
