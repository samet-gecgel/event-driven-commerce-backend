import type { Decimal } from '@prisma/client/runtime/library';

export interface ProductSearchQuery {
  query?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  isActive?: boolean;
  page?: number;
  limit?: number;
  sortBy?: 'price' | 'name' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface ProductSearchResult {
  id: string;
  name: string;
  description: string | null;
  sku: string;
  price: number;
  stock: number;
  isActive: boolean;
  score?: number;
}

export interface SearchResponse<T> {
  results: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductDocument {
  id: string;
  name: string;
  description: string | null;
  sku: string;
  price: number;
  stock: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDocument {
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  totalAmount: number;
  itemCount: number;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface OrderSearchQuery {
  query?: string;
  userId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  minAmount?: number;
  maxAmount?: number;
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'totalAmount';
  sortOrder?: 'asc' | 'desc';
}

export interface OrderSearchResult {
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
  score?: number;
}
