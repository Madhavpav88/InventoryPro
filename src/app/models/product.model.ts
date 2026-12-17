export interface Product {
  id: number;
  name: string;
  sku: string;
  category: string;
  description: string;
  price: number;
  quantity: number;
  minStock: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export const CATEGORIES = [
  'Accessories',
  'Electronics',
  'Furniture',
  'Networking',
  'Office Supplies',
  'Storage',
] as const;

export const STOCK_STATUSES: StockStatus[] = ['In Stock', 'Low Stock', 'Out of Stock'];

export function stockStatus(p: Pick<Product, 'quantity' | 'minStock'>): StockStatus {
  if (p.quantity <= 0) return 'Out of Stock';
  if (p.quantity <= p.minStock) return 'Low Stock';
  return 'In Stock';
}

export function formatProductId(id: number): string {
  return 'P-' + id;
}

export interface ActivityEntry {
  id: number;
  type: 'added' | 'updated' | 'deleted';
  text: string;
  at: string; // ISO date
}
