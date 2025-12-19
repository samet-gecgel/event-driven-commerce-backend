import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Decimal } from '@prisma/client/runtime/library';
import { prisma } from '../../src/config/index.js';
import * as orderService from '../../src/modules/orders/order.service.js';

vi.mock('../../src/config/index.js', () => ({
  prisma: {
    product: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    order: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('../../src/shared/logger/index.js', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

vi.mock('../../src/shared/events/index.js', () => ({
  publishOrderCreated: vi.fn(),
  publishOrderUpdated: vi.fn(),
  publishOrderCancelled: vi.fn(),
  publishNotification: vi.fn(),
}));

vi.mock('../../src/shared/realtime/index.js', () => ({
  emitOrderCreated: vi.fn(),
  emitOrderUpdated: vi.fn(),
  emitOrderCancelled: vi.fn(),
}));

describe('Order Service', () => {
  const mockProduct = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    name: 'Test Product',
    sku: 'TEST-001',
    price: new Decimal(99.99),
    stock: 100,
    isActive: true,
  };

  const mockOrder = {
    id: '550e8400-e29b-41d4-a716-446655440010',
    orderNumber: 'ORD-ABC123-XYZ',
    userId: '550e8400-e29b-41d4-a716-446655440002',
    status: 'PENDING' as const,
    totalAmount: new Decimal(199.98),
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    items: [
      {
        id: '550e8400-e29b-41d4-a716-446655440020',
        productId: mockProduct.id,
        quantity: 2,
        unitPrice: new Decimal(99.99),
        totalPrice: new Decimal(199.98),
        product: {
          name: mockProduct.name,
          sku: mockProduct.sku,
        },
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createOrder', () => {
    const userId = '550e8400-e29b-41d4-a716-446655440002';
    const createOrderInput = {
      items: [{ productId: mockProduct.id, quantity: 2 }],
      notes: 'Test order',
    };

    it('should create an order successfully', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([mockProduct] as any);
      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          product: { update: vi.fn() },
          order: { create: vi.fn().mockResolvedValue(mockOrder) },
        });
      });

      const result = await orderService.createOrder(userId, createOrderInput);

      expect(result.orderNumber).toBe(mockOrder.orderNumber);
      expect(result.userId).toBe(mockOrder.userId);
      expect(result.items).toHaveLength(1);
      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: [mockProduct.id] },
          isActive: true,
        },
        select: expect.any(Object),
      });
    });

    it('should throw error on transaction failure', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([mockProduct] as any);
      vi.mocked(prisma.$transaction).mockRejectedValue(new Error('Transaction failed'));

      await expect(orderService.createOrder(userId, createOrderInput)).rejects.toMatchObject({
        code: 'CREATE_ORDER_FAILED',
      });
    });
  });

  describe('getOrderById', () => {
    it('should get order by ID for owner', async () => {
      vi.mocked(prisma.order.findUnique).mockResolvedValue(mockOrder as any);

      const result = await orderService.getOrderById(mockOrder.id, mockOrder.userId);

      expect(result.id).toBe(mockOrder.id);
      expect(result.orderNumber).toBe(mockOrder.orderNumber);
    });

    it('should get order by ID for admin', async () => {
      vi.mocked(prisma.order.findUnique).mockResolvedValue(mockOrder as any);

      const result = await orderService.getOrderById(mockOrder.id, undefined, true);

      expect(result.id).toBe(mockOrder.id);
    });
  });

  describe('updateOrderStatus', () => {
    it('should update order status with valid transition', async () => {
      vi.mocked(prisma.order.findUnique).mockResolvedValue({ status: 'PENDING' } as any);
      vi.mocked(prisma.order.update).mockResolvedValue({
        ...mockOrder,
        status: 'CONFIRMED',
      } as any);

      const result = await orderService.updateOrderStatus(mockOrder.id, 'CONFIRMED');

      expect(result.status).toBe('CONFIRMED');
    });

    it('should allow PENDING -> CONFIRMED transition', async () => {
      vi.mocked(prisma.order.findUnique).mockResolvedValue({ status: 'PENDING' } as any);
      vi.mocked(prisma.order.update).mockResolvedValue({
        ...mockOrder,
        status: 'CONFIRMED',
      } as any);

      const result = await orderService.updateOrderStatus(mockOrder.id, 'CONFIRMED');
      expect(result.status).toBe('CONFIRMED');
    });

    it('should allow PENDING -> CANCELLED transition', async () => {
      vi.mocked(prisma.order.findUnique).mockResolvedValue({ status: 'PENDING' } as any);
      vi.mocked(prisma.order.update).mockResolvedValue({
        ...mockOrder,
        status: 'CANCELLED',
      } as any);

      const result = await orderService.updateOrderStatus(mockOrder.id, 'CANCELLED');
      expect(result.status).toBe('CANCELLED');
    });
  });

  describe('cancelOrder', () => {
    it('should cancel order successfully for owner', async () => {
      vi.mocked(prisma.order.findUnique).mockResolvedValue({
        ...mockOrder,
        status: 'PENDING',
      } as any);
      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          product: { update: vi.fn() },
          order: { update: vi.fn().mockResolvedValue({ ...mockOrder, status: 'CANCELLED' }) },
        });
      });

      const result = await orderService.cancelOrder(mockOrder.id, mockOrder.userId);

      expect(result.status).toBe('CANCELLED');
    });

    it('should cancel order successfully for admin', async () => {
      vi.mocked(prisma.order.findUnique).mockResolvedValue({
        ...mockOrder,
        status: 'CONFIRMED',
      } as any);
      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          product: { update: vi.fn() },
          order: { update: vi.fn().mockResolvedValue({ ...mockOrder, status: 'CANCELLED' }) },
        });
      });

      const result = await orderService.cancelOrder(mockOrder.id, undefined, true);

      expect(result.status).toBe('CANCELLED');
    });
  });

  describe('listOrders', () => {
    it('should list orders with pagination', async () => {
      vi.mocked(prisma.order.findMany).mockResolvedValue([
        { ...mockOrder, _count: { items: 1 } },
      ] as any);
      vi.mocked(prisma.order.count).mockResolvedValue(1);

      const result = await orderService.listOrders({ page: 1, limit: 10 }, mockOrder.userId);

      expect(result.orders).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should list all orders for admin', async () => {
      vi.mocked(prisma.order.findMany).mockResolvedValue([
        { ...mockOrder, _count: { items: 1 } },
      ] as any);
      vi.mocked(prisma.order.count).mockResolvedValue(1);

      const result = await orderService.listOrders({ page: 1, limit: 10 }, undefined, true);

      expect(result.orders).toHaveLength(1);
    });

    it('should filter by status', async () => {
      vi.mocked(prisma.order.findMany).mockResolvedValue([]);
      vi.mocked(prisma.order.count).mockResolvedValue(0);

      await orderService.listOrders({ status: 'PENDING' }, mockOrder.userId);

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'PENDING' }),
        })
      );
    });

    it('should filter by date range', async () => {
      vi.mocked(prisma.order.findMany).mockResolvedValue([]);
      vi.mocked(prisma.order.count).mockResolvedValue(0);

      await orderService.listOrders(
        { startDate: '2024-01-01', endDate: '2024-12-31' },
        mockOrder.userId
      );

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        })
      );
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.order.findMany).mockRejectedValue(new Error('DB Error'));

      await expect(orderService.listOrders({}, mockOrder.userId)).rejects.toMatchObject({
        code: 'LIST_ORDERS_FAILED',
      });
    });
  });
});