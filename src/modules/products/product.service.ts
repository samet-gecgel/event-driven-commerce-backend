import { prisma } from '../../config/index.js';
import { logger } from '../../shared/logger/index.js';
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
  InternalError,
} from '../../shared/errors/index.js';
import {
  indexProduct,
  updateProductIndex,
  deleteProductFromIndex,
} from '../search/search.service.js';
import type {
  ProductResponse,
  CreateProductInput,
  UpdateProductInput,
  UpdateStockInput,
  ProductListQuery,
} from './product.types.js';

const productSelect = {
  id: true,
  name: true,
  description: true,
  price: true,
  stock: true,
  sku: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function createProduct(input: CreateProductInput): Promise<ProductResponse> {
  try {
    const existingProduct = await prisma.product.findUnique({
      where: { sku: input.sku },
    });

    if (existingProduct) {
      throw new ConflictError('SKU_EXISTS', 'Product with this SKU already exists');
    }

    const product = await prisma.product.create({
      data: {
        name: input.name,
        description: input.description,
        price: input.price,
        stock: input.stock,
        sku: input.sku,
      },
      select: productSelect,
    });

    logger.info({ msg: 'Product created', productId: product.id, sku: product.sku });

    // Index in Elasticsearch
    indexProduct({
      id: product.id,
      name: product.name,
      description: product.description,
      sku: product.sku,
      price: Number(product.price),
      stock: product.stock,
      isActive: product.isActive,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    });

    return product;
  } catch (error) {
    if (error instanceof ConflictError) {
      throw error;
    }

    logger.error({ msg: 'Failed to create product', error, sku: input.sku });
    throw new InternalError('CREATE_PRODUCT_FAILED', 'Failed to create product');
  }
}

export async function getProductById(id: string): Promise<ProductResponse> {
  try {
    const product = await prisma.product.findUnique({
      where: { id },
      select: productSelect,
    });

    if (!product) {
      throw new NotFoundError('PRODUCT_NOT_FOUND', 'Product not found');
    }

    return product;
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }

    logger.error({ msg: 'Failed to get product', error, id });
    throw new InternalError('GET_PRODUCT_FAILED', 'Failed to get product');
  }
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput
): Promise<ProductResponse> {
  try {
    const exists = await prisma.product.findUnique({ where: { id } });

    if (!exists) {
      throw new NotFoundError('PRODUCT_NOT_FOUND', 'Product not found');
    }

    const product = await prisma.product.update({
      where: { id },
      data: input,
      select: productSelect,
    });

    logger.info({ msg: 'Product updated', productId: id, updates: Object.keys(input) });

    // Update Elasticsearch index
    updateProductIndex(id, {
      ...input,
      price: input.price !== undefined ? Number(input.price) : undefined,
      updatedAt: product.updatedAt.toISOString(),
    });

    return product;
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }

    logger.error({ msg: 'Failed to update product', error, id });
    throw new InternalError('UPDATE_PRODUCT_FAILED', 'Failed to update product');
  }
}

export async function deleteProduct(id: string): Promise<void> {
  try {
    const exists = await prisma.product.findUnique({ where: { id } });

    if (!exists) {
      throw new NotFoundError('PRODUCT_NOT_FOUND', 'Product not found');
    }

    await prisma.product.delete({ where: { id } });

    logger.info({ msg: 'Product deleted', productId: id });

    // Remove from Elasticsearch index
    deleteProductFromIndex(id);
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }

    logger.error({ msg: 'Failed to delete product', error, id });
    throw new InternalError('DELETE_PRODUCT_FAILED', 'Failed to delete product');
  }
}

export async function updateStock(id: string, input: UpdateStockInput): Promise<ProductResponse> {
  try {
    const product = await prisma.product.findUnique({
      where: { id },
      select: { stock: true },
    });

    if (!product) {
      throw new NotFoundError('PRODUCT_NOT_FOUND', 'Product not found');
    }

    let newStock: number;

    switch (input.operation) {
      case 'increase':
        newStock = product.stock + input.quantity;
        break;
      case 'decrease':
        newStock = product.stock - input.quantity;
        if (newStock < 0) {
          throw new BadRequestError('INSUFFICIENT_STOCK', 'Insufficient stock');
        }
        break;
      case 'set':
        newStock = input.quantity;
        break;
    }

    const updated = await prisma.product.update({
      where: { id },
      data: { stock: newStock },
      select: productSelect,
    });

    logger.info({
      msg: 'Stock updated',
      productId: id,
      operation: input.operation,
      quantity: input.quantity,
      newStock,
    });

    // Update Elasticsearch index
    updateProductIndex(id, {
      stock: newStock,
      updatedAt: updated.updatedAt.toISOString(),
    });

    return updated;
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof BadRequestError) {
      throw error;
    }

    logger.error({ msg: 'Failed to update stock', error, id });
    throw new InternalError('UPDATE_STOCK_FAILED', 'Failed to update stock');
  }
}

export async function listProducts(
  query: ProductListQuery
): Promise<{ products: ProductResponse[]; total: number }> {
  try {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: {
      isActive?: boolean;
      stock?: { gt: number };
      price?: { gte?: number; lte?: number };
      OR?: Array<{
        name?: { contains: string; mode: 'insensitive' };
        description?: { contains: string; mode: 'insensitive' };
        sku?: { contains: string; mode: 'insensitive' };
      }>;
    } = {};

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.inStock) {
      where.stock = { gt: 0 };
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.price = {};
      if (query.minPrice !== undefined) {
        where.price.gte = query.minPrice;
      }
      if (query.maxPrice !== undefined) {
        where.price.lte = query.maxPrice;
      }
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { sku: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const orderBy: { [key: string]: 'asc' | 'desc' } = {};
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    orderBy[sortBy] = sortOrder;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        select: productSelect,
        skip,
        take: limit,
        orderBy,
      }),
      prisma.product.count({ where }),
    ]);

    return { products, total };
  } catch (error) {
    logger.error({ msg: 'Failed to list products', error });
    throw new InternalError('LIST_PRODUCTS_FAILED', 'Failed to list products');
  }
}
