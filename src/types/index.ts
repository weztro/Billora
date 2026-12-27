export type UserRole = "super_admin" | "shop_owner" | "manager" | "cashier" | "staff";

export type SubscriptionPlanId = "free" | "basic" | "professional" | "enterprise";

export type PermissionKey =
  | "products.view"
  | "products.manage"
  | "pos.access"
  | "pos.price_override"
  | "pos.discount"
  | "sales.view"
  | "sales.refund"
  | "inventory.view"
  | "inventory.manage"
  | "customers.manage"
  | "suppliers.manage"
  | "purchases.manage"
  | "expenses.manage"
  | "reports.view"
  | "settings.manage"
  | "users.manage";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  shopId?: string;
  permissions: PermissionKey[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface ProductFieldConfig {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "select";
  enabled: boolean;
  required: boolean;
  isCustom?: boolean;
  options?: string[];
}

export interface BillingConfig {
  gstEnabled: boolean;
  gstNumber?: string;
  taxInclusive: boolean;
  defaultTaxRate: number;
  allowDiscounts: boolean;
  maxDiscountPercent: number;
  roundOffEnabled: boolean;
  currency: string;
  currencySymbol: string;
  invoicePrefix: string;
  invoiceStartNumber: number;
  currentInvoiceNumber: number;
  paymentMethods: ("cash" | "upi" | "card" | "split")[];
}

export interface PrinterConfig {
  printerType: "thermal" | "normal" | "pdf";
  paperSize: "58mm" | "80mm" | "A4" | "custom";
  customWidthMm?: number;
  customHeightMm?: number;
  copies: number;
  autoPrintAfterPayment: boolean;
  headerText?: string;
  footerText?: string;
  connectionMode: "browser" | "webusb" | "webserial" | "qz_tray";
  selectedPrinterName?: string;
}

export interface ScannerConfig {
  enabled: boolean;
  mode: "usb_hid" | "wireless" | "keyboard_wedge";
  prefix: string;
  suffix: "Enter" | "Tab" | "None";
  autoIncrementOnDuplicate: boolean;
  beepOnScan: boolean;
}

export interface PosScreenConfig {
  defaultView: "grid" | "list";
  showProductImages: boolean;
  showSku: boolean;
  showBarcode: boolean;
  enableQuickSearch: boolean;
  enableCustomerSelection: boolean;
  enableDiscounts: boolean;
  enableMultiplePayments: boolean;
}

export interface ShopEnabledModules {
  pos: boolean;
  products: boolean;
  inventory: boolean;
  customers: boolean;
  suppliers: boolean;
  sales: boolean;
  expenses: boolean;
  reports: boolean;
  printTemplates: boolean;
  printerConfig: boolean;
  barcodeScanner: boolean;
  settings: boolean;
}

export interface Shop {
  id: string;
  name: string;
  ownerName: string;
  ownerUid: string;
  email: string;
  phone: string;
  address: string;
  city?: string;
  state?: string;
  gstNumber?: string;
  logoUrl?: string;
  categoryId: string;
  categoryName: string;
  status: "active" | "inactive" | "suspended";
  onboardingCompleted: boolean;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionStatus: "active" | "trial" | "expired" | "cancelled";
  subscriptionExpiresAt: string;
  billingConfig: BillingConfig;
  productFields: ProductFieldConfig[];
  printerConfig: PrinterConfig;
  scannerConfig: ScannerConfig;
  posConfig: PosScreenConfig;
  enabledModules?: ShopEnabledModules;
  defaultTemplateId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  isSystem: boolean;
  defaultBillingConfig: Partial<BillingConfig>;
  defaultProductFields: ProductFieldConfig[];
  createdAt: string;
}

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  currency: string;
  maxShops: number;
  maxUsers: number;
  maxProducts: number;
  maxMonthlyInvoices: number;
  features: string[];
  isPopular?: boolean;
  enabledModules?: ShopEnabledModules;
  isActive: boolean;
}

export interface Product {
  id: string;
  shopId: string;
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  categoryName: string;
  purchasePrice: number;
  sellingPrice: number;
  mrp: number;
  taxRate: number;
  stock: number;
  minStock: number;
  unit: string;
  imageUrl?: string;
  brand?: string;
  size?: string;
  color?: string;
  weight?: string;
  batchNumber?: string;
  expiryDate?: string;
  manufacturer?: string;
  customFields?: Record<string, string | number>;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  shopId: string;
  name: string;
  description?: string;
  color?: string;
  productCount?: number;
  createdAt: string;
}

export interface Customer {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  gstNumber?: string;
  totalPurchases: number;
  totalSpent: number;
  outstandingBalance: number;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  gstNumber?: string;
  totalPurchased: number;
  totalPaid: number;
  outstandingPayable: number;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  barcode: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  mrp: number;
  taxRate: number;
  discountPercent: number;
  discountAmount: number;
  taxAmount: number;
  lineTotal: number;
  maxStock: number;
}

export interface PaymentBreakdown {
  cash: number;
  upi: number;
  card: number;
}

export interface Sale {
  id: string;
  shopId: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerGst?: string;
  cashierUid: string;
  cashierName: string;
  items: CartItem[];
  subtotal: number;
  itemDiscountTotal: number;
  invoiceDiscountPercent: number;
  invoiceDiscountAmount: number;
  taxTotal: number;
  roundOff: number;
  grandTotal: number;
  paymentMethod: "cash" | "upi" | "card" | "split";
  paymentBreakdown: PaymentBreakdown;
  amountTendered: number;
  changeGiven: number;
  status: "completed" | "held" | "cancelled" | "refunded";
  notes?: string;
  shopSnapshot: {
    name: string;
    address: string;
    phone: string;
    gstNumber?: string;
    logoUrl?: string;
  };
  createdAt: string;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  taxRate: number;
  lineTotal: number;
  batchNumber?: string;
  expiryDate?: string;
}

export interface Purchase {
  id: string;
  shopId: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseItem[];
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  paidAmount: number;
  paymentStatus: "paid" | "partial" | "unpaid";
  notes?: string;
  createdByUid: string;
  createdAt: string;
}

export interface InventoryTransaction {
  id: string;
  shopId: string;
  productId: string;
  productName: string;
  type: "stock_in" | "stock_out" | "sale" | "purchase" | "adjustment" | "return";
  quantityChange: number;
  previousStock: number;
  newStock: number;
  referenceId?: string;
  reason?: string;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  shopId: string;
  title: string;
  category: string;
  amount: number;
  paymentMethod: "cash" | "upi" | "card" | "bank_transfer";
  date: string;
  notes?: string;
  createdByUid: string;
  createdAt: string;
}

export type TemplateElementType =
  | "logo"
  | "shop_name"
  | "address"
  | "phone"
  | "gst_number"
  | "invoice_number"
  | "date"
  | "customer_info"
  | "product_table"
  | "subtotal"
  | "discount"
  | "tax"
  | "grand_total"
  | "payment_method"
  | "qr_code"
  | "barcode"
  | "footer"
  | "terms"
  | "custom_text";

export interface TemplateElement {
  id: string;
  type: TemplateElementType;
  label: string;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: "normal" | "medium" | "semibold" | "bold";
  textAlign: "left" | "center" | "right";
  marginTop: number;
  marginBottom: number;
  padding: number;
  borderBottom: boolean;
  borderTop: boolean;
  customText?: string;
}

export interface PrintTemplate {
  id: string;
  shopId: string; // "global" for system defaults
  name: string;
  paperSize: "58mm" | "80mm" | "A4" | "custom";
  widthMm: number;
  heightMm?: number;
  isDefault: boolean;
  elements: TemplateElement[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  shopId?: string;
  actorUid: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId?: string;
  details: string;
  createdAt: string;
}
