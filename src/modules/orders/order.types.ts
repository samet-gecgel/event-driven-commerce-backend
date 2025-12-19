import type { Decimal } from '@prisma/client/runtime/library';
import type { OrderStatus } from '@prisma/client';

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

export interface CreateOrderInput {
  items: OrderItemInput[];
  notes?: string;
}

export interface UpdateOrderStatusInput {
  status: OrderStatus;
}

export interface OrderItemResponse {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice: Decimal;
  totalPrice: Decimal;
}

export interface OrderResponse {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  totalAmount: Decimal;
  notes: string | null;
  items: OrderItemResponse[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderListResponse {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  totalAmount: Decimal;
  itemCount: number;
  createdAt: Date;
}

export interface OrderListQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  userId?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: 'createdAt' | 'totalAmount' | 'orderNumber';
  sortOrder?: 'asc' | 'desc';
}
