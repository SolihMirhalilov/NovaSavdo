export type Locale = "ru" | "uz" | "en";
export type ID = string;

export interface Category {
  id: ID;
  slug: string;
  name: string;
  parentId: ID | null;
  icon: string; // lucide icon name
  image?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductVariantOptions {
  sizes: string[];
  colors: string[];
}

export interface ProductOutfitSettings {
  enabled: boolean;
  category: string;
  defaultPosition: "auto" | "center" | "left" | "right" | "top" | "bottom";
  defaultScale: number;
  layerPriority: number;
  images: Record<string, string>;
}

export interface Product {
  id: ID;
  slug: string;
  name: string;
  /** The name in every language, so look rules don't change with the shopper's language. */
  allNames?: string;
  description: string;
  sku: string;
  barcode: string;
  brand: string;
  categoryId: ID;
  price: number;
  oldPrice?: number;
  images: string[];
  stock: number;
  specs: Record<string, string>;
  variants: ProductVariantOptions;
  popularity: number;
  createdAt: string;
  isFeatured: boolean;
  isActive: boolean;
  /** The shop that sells it (db/sellers.sql). */
  sellerId?: string;
  outfit?: ProductOutfitSettings;
}

export interface CartItem {
  productId: ID;
  quantity: number;
  size?: string;
  color?: string;
  outfitGroupId?: string;
  outfitRuleId?: string;
  outfitDiscountPercent?: number;
  unitPrice?: number;
  originalUnitPrice?: number;
}

export type OrderStatus = "new" | "pending" | "confirmed" | "processing" | "ready" | "shipped" | "delivered" | "cancelled";

export interface OrderItem {
  productId: ID;
  name: string;
  price: number;
  quantity: number;
  size?: string;
  color?: string;
  originalPrice?: number;
  outfitRuleId?: string;
  outfitDiscountPercent?: number;
  quantityDiscountPercent?: number;
  /** Where the item is: in China, in cargo, delivered (set by the admin on the order). */
  deliveryStage?: "china" | "cargo" | "delivered";
  /** When it left China, YYYY-MM-DD. */
  chinaDepartedAt?: string;
}

export interface Order {
  id: ID;
  number: number;
  customerName: string;
  phone: string;
  address?: string;
  comment?: string;
  items: OrderItem[];
  /** Goods after discounts; what the buyer pays is total + deliveryFee. */
  total: number;
  /** Delivery the buyer pays on top; missing on orders saved before the delivery rule. */
  deliveryFee?: number;
  status: OrderStatus;
  /** Who cancelled it, when the server says it is cancelled. */
  cancelledBy?: "customer" | "admin";
  createdAt: string;
}

export type WidgetType =
  | "hero_banner"
  | "promo_banner"
  | "flash_sale"
  | "discounted"
  | "popular"
  | "new_arrivals"
  | "featured"
  | "category_grid"
  | "category_carousel"
  | "custom_collection"
  | "countdown"
  | "info_banner";

export interface HomeWidget {
  id: ID;
  type: WidgetType;
  title: string;
  subtitle?: string;
  image?: string;
  link?: string;
  endsAt?: string;
  productIds?: ID[];
  limit?: number;
  isEnabled: boolean;
  sortOrder: number;
}

export interface Promotion {
  id: ID;
  name: string;
  discountPercent: number;
  categoryId: ID | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export interface StoreSettings {
  storeName: string;
  phone: string;
  address: string;
  workingHours: string;
  defaultLocale: Locale;
}

export interface CustomerProfile {
  name: string;
  phone: string;
  address: string;
}

export interface StoreState {
  categories: Category[];
  products: Product[];
  orders: Order[];
  widgets: HomeWidget[];
  promotions: Promotion[];
  settings: StoreSettings;
  cart: CartItem[];
  favorites: ID[];
  searchHistory: string[];
  profile: CustomerProfile;
  locale: Locale;
  /** The shopper's own sizes (top, trousers, shoes), see lib/sizes.ts. */
  mySizes?: Partial<Record<"top" | "bottom" | "shoes", string>>;
  /** Active "more items, bigger discount" tiers from the database (not saved in the browser). */
  quantityTiers?: { minimumQuantity: number; percent: number }[];
}
