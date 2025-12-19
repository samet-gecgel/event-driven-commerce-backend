import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Decimal } from '@prisma/client/runtime/library';
import { prisma } from '../../src/config/index.js';
import * as productService from '../../src/modules/products/product.service.js';

vi.mock('../../src/config/index.js', () => ({
  prisma: {
    product: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
  },
}));

vi.mock('../../src/shared/logger/index.js', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock('../../src/modules/search/search.service.js', () => ({
  indexProduct: vi.fn(),
  updateProductIndex: vi.fn(),
  deleteProductFromIndex: vi.fn(),
}));

describe('Product Service', () => {
  const mockProduct = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    name: 'Test Product',
    description: 'A test product description',
    price: new Decimal(99.99),
    stock: 100,
    sku: 'TEST-001',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createProduct', () => {
    const createInput = {
      name: 'New Product',
      description: 'New product description',
      price: 149.99,
      stock: 50,
      sku: 'NEW-001',
    };

    it('should create a product successfully', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.product.create).mockResolvedValue({
        ...mockProduct,
        ...createInput,
        price: new Decimal(createInput.price),
      } as any);

      const result = await productService.createProduct(createInput);

      expect(result.name).toBe(createInput.name);
      expect(result.sku).toBe(createInput.sku);
      expect(prisma.product.findUnique).toHaveBeenCalledWith({
        where: { sku: createInput.sku },
      });
      expect(prisma.product.create).toHaveBeenCalled();
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.product.create).mockRejectedValue(new Error('DB Error'));

      await expect(productService.createProduct(createInput)).rejects.toMatchObject({
        code: 'CREATE_PRODUCT_FAILED',
      });
    });
  });

  describe('getProductById', () => {
    it('should get product by ID successfully', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue(mockProduct as any);

      const result = await productService.getProductById(mockProduct.id);

      expect(result.id).toBe(mockProduct.id);
      expect(result.name).toBe(mockProduct.name);
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.product.findUnique).mockRejectedValue(new Error('DB Error'));

      await expect(productService.getProductById(mockProduct.id)).rejects.toMatchObject({
        code: 'GET_PRODUCT_FAILED',
      });
    });
  });

  describe('updateProduct', () => {
    const updateInput = {
      name: 'Updated Product',
      price: 199.99,
    };

    it('should update product successfully', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue(mockProduct as any);
      vi.mocked(prisma.product.update).mockResolvedValue({
        ...mockProduct,
        ...updateInput,
        price: new Decimal(updateInput.price),
      } as any);

      const result = await productService.updateProduct(mockProduct.id, updateInput);

      expect(result.name).toBe(updateInput.name);
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: mockProduct.id },
        data: updateInput,
        select: expect.any(Object),
      });
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue(mockProduct as any);
      vi.mocked(prisma.product.update).mockRejectedValue(new Error('DB Error'));

      await expect(productService.updateProduct(mockProduct.id, updateInput)).rejects.toMatchObject({
        code: 'UPDATE_PRODUCT_FAILED',
      });
    });
  });

  describe('deleteProduct', () => {
    it('should delete product successfully', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue(mockProduct as any);
      vi.mocked(prisma.product.delete).mockResolvedValue(mockProduct as any);

      await expect(productService.deleteProduct(mockProduct.id)).resolves.toBeUndefined();
      expect(prisma.product.delete).toHaveBeenCalledWith({ where: { id: mockProduct.id } });
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue(mockProduct as any);
      vi.mocked(prisma.product.delete).mockRejectedValue(new Error('DB Error'));

      await expect(productService.deleteProduct(mockProduct.id)).rejects.toMatchObject({
        code: 'DELETE_PRODUCT_FAILED',
      });
    });
  });

  describe('updateStock', () => {
    it('should increase stock successfully', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue({ stock: 100 } as any);
      vi.mocked(prisma.product.update).mockResolvedValue({
        ...mockProduct,
        stock: 150,
      } as any);

      const result = await productService.updateStock(mockProduct.id, {
        quantity: 50,
        operation: 'increase',
      });

      expect(result.stock).toBe(150);
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: mockProduct.id },
        data: { stock: 150 },
        select: expect.any(Object),
      });
    });

    it('should decrease stock successfully', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue({ stock: 100 } as any);
      vi.mocked(prisma.product.update).mockResolvedValue({
        ...mockProduct,
        stock: 70,
      } as any);

      const result = await productService.updateStock(mockProduct.id, {
        quantity: 30,
        operation: 'decrease',
      });

      expect(result.stock).toBe(70);
    });

    it('should set stock successfully', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue({ stock: 100 } as any);
      vi.mocked(prisma.product.update).mockResolvedValue({
        ...mockProduct,
        stock: 200,
      } as any);

      const result = await productService.updateStock(mockProduct.id, {
        quantity: 200,
        operation: 'set',
      });

      expect(result.stock).toBe(200);
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValue({ stock: 100 } as any);
      vi.mocked(prisma.product.update).mockRejectedValue(new Error('DB Error'));

      await expect(
        productService.updateStock(mockProduct.id, { quantity: 10, operation: 'increase' })
      ).rejects.toMatchObject({
        code: 'UPDATE_STOCK_FAILED',
      });
    });
  });

  describe('listProducts', () => {
    it('should list products with pagination', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([mockProduct] as any);
      vi.mocked(prisma.product.count).mockResolvedValue(1);

      const result = await productService.listProducts({ page: 1, limit: 10 });

      expect(result.products).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 10,
        })
      );
    });

    it('should filter by isActive', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([]);
      vi.mocked(prisma.product.count).mockResolvedValue(0);

      await productService.listProducts({ isActive: true });

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ isActive: true }),
        })
      );
    });

    it('should filter by inStock', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([]);
      vi.mocked(prisma.product.count).mockResolvedValue(0);

      await productService.listProducts({ inStock: true });

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ stock: { gt: 0 } }),
        })
      );
    });

    it('should filter by price range', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([]);
      vi.mocked(prisma.product.count).mockResolvedValue(0);

      await productService.listProducts({ minPrice: 50, maxPrice: 200 });

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            price: { gte: 50, lte: 200 },
          }),
        })
      );
    });

    it('should search by name, description, or sku', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([]);
      vi.mocked(prisma.product.count).mockResolvedValue(0);

      await productService.listProducts({ search: 'test' });

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ name: { contains: 'test', mode: 'insensitive' } }),
            ]),
          }),
        })
      );
    });

    it('should sort by specified field', async () => {
      vi.mocked(prisma.product.findMany).mockResolvedValue([]);
      vi.mocked(prisma.product.count).mockResolvedValue(0);

      await productService.listProducts({ sortBy: 'price', sortOrder: 'asc' });

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { price: 'asc' },
        })
      );
    });

    it('should throw error on database failure', async () => {
      vi.mocked(prisma.product.findMany).mockRejectedValue(new Error('DB Error'));

      await expect(productService.listProducts({})).rejects.toMatchObject({
        code: 'LIST_PRODUCTS_FAILED',
      });
    });
  });
});