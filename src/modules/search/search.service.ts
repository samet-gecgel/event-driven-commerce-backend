import { getElasticClient, isElasticsearchConnected, INDICES } from '../../config/index.js';
import { logger } from '../../shared/logger/index.js';
import { InternalError, BadRequestError } from '../../shared/errors/index.js';
import type {
  ProductSearchQuery,
  ProductSearchResult,
  ProductDocument,
  OrderSearchQuery,
  OrderSearchResult,
  OrderDocument,
  SearchResponse,
} from './search.types.js';

// Product indexing
export async function indexProduct(product: ProductDocument): Promise<void> {
  if (!isElasticsearchConnected()) {
    logger.debug({ msg: 'Elasticsearch not connected, skipping product index' });
    return;
  }

  try {
    const client = getElasticClient()!;
    await client.index({
      index: INDICES.PRODUCTS,
      id: product.id,
      document: product,
      refresh: true,
    });

    logger.debug({ msg: 'Product indexed', productId: product.id });
  } catch (error) {
    logger.error({ msg: 'Failed to index product', error, productId: product.id });
  }
}

export async function updateProductIndex(
  productId: string,
  updates: Partial<ProductDocument>
): Promise<void> {
  if (!isElasticsearchConnected()) return;

  try {
    const client = getElasticClient()!;
    await client.update({
      index: INDICES.PRODUCTS,
      id: productId,
      doc: updates,
      refresh: true,
    });

    logger.debug({ msg: 'Product index updated', productId });
  } catch (error) {
    logger.error({ msg: 'Failed to update product index', error, productId });
  }
}

export async function deleteProductFromIndex(productId: string): Promise<void> {
  if (!isElasticsearchConnected()) return;

  try {
    const client = getElasticClient()!;
    await client.delete({
      index: INDICES.PRODUCTS,
      id: productId,
      refresh: true,
    });

    logger.debug({ msg: 'Product removed from index', productId });
  } catch (error) {
    logger.error({ msg: 'Failed to delete product from index', error, productId });
  }
}

// Product search
export async function searchProducts(
  query: ProductSearchQuery
): Promise<SearchResponse<ProductSearchResult>> {
  if (!isElasticsearchConnected()) {
    throw new BadRequestError('SEARCH_UNAVAILABLE', 'Search service is not available');
  }

  try {
    const client = getElasticClient()!;
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const from = (page - 1) * limit;

    // Build query
    const must: object[] = [];
    const filter: object[] = [];

    // Text search
    if (query.query) {
      must.push({
        multi_match: {
          query: query.query,
          fields: ['name^3', 'description', 'sku^2'],
          fuzziness: 'AUTO',
        },
      });
    }

    // Price range filter
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      const range: { gte?: number; lte?: number } = {};
      if (query.minPrice !== undefined) range.gte = query.minPrice;
      if (query.maxPrice !== undefined) range.lte = query.maxPrice;
      filter.push({ range: { price: range } });
    }

    // Stock filter
    if (query.inStock) {
      filter.push({ range: { stock: { gt: 0 } } });
    }

    // Active filter
    if (query.isActive !== undefined) {
      filter.push({ term: { isActive: query.isActive } });
    }

    // Build sort
    const sortField = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const sort = [{ [sortField === 'name' ? 'name.keyword' : sortField]: sortOrder }];

    const response = await client.search<ProductDocument>({
      index: INDICES.PRODUCTS,
      from,
      size: limit,
      query: {
        bool: {
          must: must.length > 0 ? must : [{ match_all: {} }],
          filter,
        },
      },
      sort,
    });

    const total =
      typeof response.hits.total === 'number'
        ? response.hits.total
        : response.hits.total?.value ?? 0;

    const results: ProductSearchResult[] = response.hits.hits.map((hit) => ({
      id: hit._source!.id,
      name: hit._source!.name,
      description: hit._source!.description,
      sku: hit._source!.sku,
      price: hit._source!.price,
      stock: hit._source!.stock,
      isActive: hit._source!.isActive,
      score: hit._score ?? undefined,
    }));

    return {
      results,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  } catch (error) {
    logger.error({ msg: 'Product search failed', error });
    throw new InternalError('SEARCH_FAILED', 'Failed to search products');
  }
}

// Order indexing
export async function indexOrder(order: OrderDocument): Promise<void> {
  if (!isElasticsearchConnected()) return;

  try {
    const client = getElasticClient()!;
    await client.index({
      index: INDICES.ORDERS,
      id: order.id,
      document: order,
      refresh: true,
    });

    logger.debug({ msg: 'Order indexed', orderId: order.id });
  } catch (error) {
    logger.error({ msg: 'Failed to index order', error, orderId: order.id });
  }
}

export async function updateOrderIndex(
  orderId: string,
  updates: Partial<OrderDocument>
): Promise<void> {
  if (!isElasticsearchConnected()) return;

  try {
    const client = getElasticClient()!;
    await client.update({
      index: INDICES.ORDERS,
      id: orderId,
      doc: updates,
      refresh: true,
    });

    logger.debug({ msg: 'Order index updated', orderId });
  } catch (error) {
    logger.error({ msg: 'Failed to update order index', error, orderId });
  }
}

// Order search
export async function searchOrders(
  query: OrderSearchQuery,
  requestingUserId?: string,
  isAdmin = false
): Promise<SearchResponse<OrderSearchResult>> {
  if (!isElasticsearchConnected()) {
    throw new BadRequestError('SEARCH_UNAVAILABLE', 'Search service is not available');
  }

  try {
    const client = getElasticClient()!;
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const from = (page - 1) * limit;

    const must: object[] = [];
    const filter: object[] = [];

    // User filter (non-admin can only see their orders)
    if (!isAdmin && requestingUserId) {
      filter.push({ term: { userId: requestingUserId } });
    } else if (query.userId) {
      filter.push({ term: { userId: query.userId } });
    }

    // Text search (order number, product names)
    if (query.query) {
      must.push({
        bool: {
          should: [
            { match: { orderNumber: query.query } },
            {
              nested: {
                path: 'items',
                query: {
                  match: { 'items.productName': query.query },
                },
              },
            },
          ],
        },
      });
    }

    // Status filter
    if (query.status) {
      filter.push({ term: { status: query.status } });
    }

    // Date range filter
    if (query.startDate || query.endDate) {
      const range: { gte?: string; lte?: string } = {};
      if (query.startDate) range.gte = query.startDate;
      if (query.endDate) range.lte = query.endDate;
      filter.push({ range: { createdAt: range } });
    }

    // Amount range filter
    if (query.minAmount !== undefined || query.maxAmount !== undefined) {
      const range: { gte?: number; lte?: number } = {};
      if (query.minAmount !== undefined) range.gte = query.minAmount;
      if (query.maxAmount !== undefined) range.lte = query.maxAmount;
      filter.push({ range: { totalAmount: range } });
    }

    // Build sort
    const sortField = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const sort = [{ [sortField]: sortOrder }];

    const response = await client.search<OrderDocument>({
      index: INDICES.ORDERS,
      from,
      size: limit,
      query: {
        bool: {
          must: must.length > 0 ? must : [{ match_all: {} }],
          filter,
        },
      },
      sort,
    });

    const total =
      typeof response.hits.total === 'number'
        ? response.hits.total
        : response.hits.total?.value ?? 0;

    const results: OrderSearchResult[] = response.hits.hits.map((hit) => ({
      id: hit._source!.id,
      orderNumber: hit._source!.orderNumber,
      userId: hit._source!.userId,
      status: hit._source!.status,
      totalAmount: hit._source!.totalAmount,
      itemCount: hit._source!.itemCount,
      createdAt: hit._source!.createdAt,
      score: hit._score ?? undefined,
    }));

    return {
      results,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  } catch (error) {
    logger.error({ msg: 'Order search failed', error });
    throw new InternalError('SEARCH_FAILED', 'Failed to search orders');
  }
}

// Bulk index products (for initial sync)
export async function bulkIndexProducts(products: ProductDocument[]): Promise<void> {
  if (!isElasticsearchConnected() || products.length === 0) return;

  try {
    const client = getElasticClient()!;
    const operations = products.flatMap((product) => [
      { index: { _index: INDICES.PRODUCTS, _id: product.id } },
      product,
    ]);

    const response = await client.bulk({ refresh: true, operations });

    if (response.errors) {
      const errorItems = response.items.filter((item) => item.index?.error);
      logger.error({
        msg: 'Bulk index had errors',
        errorCount: errorItems.length,
        errors: errorItems.slice(0, 5),
      });
    }

    logger.info({ msg: 'Bulk indexed products', count: products.length });
  } catch (error) {
    logger.error({ msg: 'Bulk index failed', error });
    throw new InternalError('BULK_INDEX_FAILED', 'Failed to bulk index products');
  }
}
