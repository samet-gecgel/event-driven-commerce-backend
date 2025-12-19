# Event-Driven Commerce Backend

Production-grade, event-driven e-commerce backend built with **Node.js**, **TypeScript**, and modern cloud-native technologies.

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Database Schemas](#database-schemas)
  - [PostgreSQL Tables](#postgresql-tables)
  - [MongoDB Collections](#mongodb-collections)
- [API Endpoints](#api-endpoints)
- [Event-Driven System](#event-driven-system)
- [Getting Started](#getting-started)
- [Docker Deployment](#docker-deployment)
- [Testing](#testing)
- [Project Structure](#project-structure)

---

## Overview

This project demonstrates **real-world backend engineering practices** including:

- **Event-Driven Architecture** - Asynchronous processing with RabbitMQ
- **Microservices-Ready Design** - Modular, decoupled components
- **Real-Time Updates** - Socket.IO for live notifications
- **Multi-Database Strategy** - Right tool for the right job
- **Full API Documentation** - Interactive Swagger/OpenAPI docs
- **Comprehensive Testing** - Unit and integration tests
- **Production-Ready Patterns** - Error handling, logging, validation

---

## Architecture

```
                                    ┌─────────────────┐
                                    │   Client Apps   │
                                    │  (Web/Mobile)   │
                                    └────────┬────────┘
                                             │
                                             ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                              API Gateway                                    │
│                         (Express.js + TypeScript)                          │
├────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐ │
│  │   Auth   │  │ Products │  │  Orders  │  │  Users   │  │    Search    │ │
│  │  Module  │  │  Module  │  │  Module  │  │  Module  │  │    Module    │ │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  └──────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
         │                │               │                      │
         ▼                ▼               ▼                      ▼
┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  ┌─────────────────────┐
│  PostgreSQL │  │   MongoDB   │  │    RabbitMQ     │  │   Elasticsearch     │
│   (Primary) │  │   (Logs)    │  │  (Message Bus)  │  │      (Search)       │
└─────────────┘  └─────────────┘  └────────┬────────┘  └─────────────────────┘
                                           │
                      ┌────────────────────┼────────────────────┐
                      ▼                    ▼                    ▼
               ┌────────────┐       ┌────────────┐       ┌────────────┐
               │   Order    │       │   Stock    │       │   Audit    │
               │   Worker   │       │   Worker   │       │   Worker   │
               └────────────┘       └────────────┘       └────────────┘
                      │                    │                    │
                      └────────────────────┼────────────────────┘
                                           ▼
                                    ┌─────────────┐
                                    │  Socket.IO  │
                                    │ (Real-time) │
                                    └─────────────┘
```

---

## Technology Stack

### Backend Framework
| Technology | Purpose | Why? |
|------------|---------|------|
| **Node.js 20+** | Runtime | Non-blocking I/O, excellent for event-driven apps |
| **TypeScript** | Language | Type safety, better DX, fewer runtime errors |
| **Express.js** | Web Framework | Mature, flexible, extensive middleware ecosystem |

### Databases
| Database | Purpose | Why? |
|----------|---------|------|
| **PostgreSQL 16** | Primary Database | ACID compliance, relational integrity, complex queries |
| **MongoDB 7** | Audit & Event Logs | Flexible schema, high write throughput, document storage |
| **Elasticsearch 8** | Search Engine | Full-text search, filtering, analytics |
| **Redis 7** | Caching (planned) | In-memory speed, session storage |

### Message Broker
| Technology | Purpose | Why? |
|------------|---------|------|
| **RabbitMQ 3** | Event Bus | Reliable message delivery, dead letter queues, routing |

### Real-Time
| Technology | Purpose | Why? |
|------------|---------|------|
| **Socket.IO** | WebSocket Communication | Bi-directional, fallback support, room-based messaging |

### Security
| Technology | Purpose |
|------------|---------|
| **JWT** | Stateless authentication with access/refresh token rotation |
| **bcrypt** | Password hashing with configurable salt rounds |
| **Helmet** | HTTP security headers |
| **CORS** | Cross-origin resource sharing |
| **Rate Limiting** | DDoS protection, abuse prevention |

### Validation & Documentation
| Technology | Purpose |
|------------|---------|
| **Zod** | Runtime schema validation with TypeScript inference |
| **Swagger/OpenAPI 3.0** | Interactive API documentation |

### Development & Testing
| Technology | Purpose |
|------------|---------|
| **Vitest** | Fast unit testing |
| **Supertest** | HTTP integration testing |
| **Prisma** | Type-safe ORM with migrations |
| **Pino** | Structured JSON logging |
| **ESLint + Prettier** | Code quality and formatting |

---

## Database Schemas

### PostgreSQL Tables

PostgreSQL stores the core business data with ACID transactions and relational integrity.

#### Users Table (`users`)
| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `email` | VARCHAR | Unique email address |
| `password` | VARCHAR | Bcrypt hashed password |
| `first_name` | VARCHAR | User's first name |
| `last_name` | VARCHAR | User's last name |
| `role` | ENUM | `USER` or `ADMIN` |
| `is_active` | BOOLEAN | Account status |
| `refresh_token` | VARCHAR | Current refresh token |
| `created_at` | TIMESTAMP | Creation timestamp |
| `updated_at` | TIMESTAMP | Last update timestamp |

#### Products Table (`products`)
| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `name` | VARCHAR | Product name |
| `description` | TEXT | Product description |
| `price` | DECIMAL(10,2) | Product price |
| `stock` | INTEGER | Available stock quantity |
| `sku` | VARCHAR | Unique stock keeping unit |
| `is_active` | BOOLEAN | Product availability |
| `created_at` | TIMESTAMP | Creation timestamp |
| `updated_at` | TIMESTAMP | Last update timestamp |

**Indexes:** `name`, `sku`

#### Orders Table (`orders`)
| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `order_number` | VARCHAR | Unique order number (e.g., ORD-20231220-ABC123) |
| `user_id` | UUID | Foreign key to users |
| `status` | ENUM | Order status (see below) |
| `total_amount` | DECIMAL(10,2) | Total order amount |
| `notes` | TEXT | Optional order notes |
| `created_at` | TIMESTAMP | Creation timestamp |
| `updated_at` | TIMESTAMP | Last update timestamp |

**Order Statuses:**
- `PENDING` - Order created, awaiting confirmation
- `CONFIRMED` - Order confirmed
- `PROCESSING` - Order being prepared
- `SHIPPED` - Order shipped
- `DELIVERED` - Order delivered
- `CANCELLED` - Order cancelled
- `REFUNDED` - Order refunded

**Indexes:** `user_id`, `status`, `order_number`

#### Order Items Table (`order_items`)
| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `order_id` | UUID | Foreign key to orders |
| `product_id` | UUID | Foreign key to products |
| `quantity` | INTEGER | Item quantity |
| `unit_price` | DECIMAL(10,2) | Price per unit at time of order |
| `total_price` | DECIMAL(10,2) | quantity * unit_price |

**Indexes:** `order_id`, `product_id`

---

### MongoDB Collections

MongoDB stores event logs and audit trails with flexible schemas optimized for write-heavy workloads.

#### Order Events Collection (`order_events`)
Stores all order-related events for event sourcing and analytics.

```javascript
{
  eventId: "uuid",           // Unique event identifier
  eventType: "ORDER_CREATED" | "ORDER_UPDATED" | "ORDER_CANCELLED",
  orderId: "uuid",           // Reference to order
  orderNumber: "ORD-...",    // Human-readable order number
  userId: "uuid",            // User who triggered the event
  payload: {                 // Event-specific data
    // Full order details, status changes, etc.
  },
  timestamp: ISODate,        // Event timestamp
  createdAt: ISODate         // Document creation time
}
```

**Indexes:**
- `eventId` (unique)
- `orderId + timestamp`
- `userId + timestamp`
- `eventType`

#### Audit Logs Collection (`audit_logs`)
Comprehensive audit trail for compliance and debugging.

```javascript
{
  eventId: "uuid",           // Unique event identifier
  action: "ORDER_CREATED" | "STOCK_UPDATED" | "USER_LOGIN" | ...,
  userId: "uuid",            // User who performed the action (optional)
  resourceType: "Order" | "Product" | "User",
  resourceId: "uuid",        // Affected resource ID
  details: {                 // Action-specific details
    // Previous values, new values, metadata
  },
  ipAddress: "192.168.1.1",  // Client IP address
  timestamp: ISODate,        // Action timestamp
  createdAt: ISODate         // Document creation time
}
```

**Indexes:**
- `eventId` (unique)
- `resourceType + resourceId`
- `userId + timestamp`
- `action + timestamp`

---

## API Endpoints

### Base URL
```
http://localhost:3000/api/v1
```

### Swagger Documentation
```
http://localhost:3000/api/v1/docs
```

---

### Authentication Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `POST` | `/auth/register` | Register new user | No |
| `POST` | `/auth/login` | Login with email/password | No |
| `POST` | `/auth/refresh-token` | Refresh access token | No |
| `POST` | `/auth/logout` | Logout current user | Yes |
| `GET` | `/auth/me` | Get current user profile | Yes |

#### Register
```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

**Password Requirements:**
- Minimum 8 characters
- At least 1 lowercase letter
- At least 1 uppercase letter
- At least 1 number

#### Login
```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123"
  }'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "USER"
    },
    "accessToken": "eyJhbG...",
    "refreshToken": "eyJhbG..."
  }
}
```

---

### User Endpoints

| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| `GET` | `/users/profile` | Get own profile | Yes | Any |
| `PATCH` | `/users/profile` | Update own profile | Yes | Any |
| `POST` | `/users/change-password` | Change password | Yes | Any |
| `GET` | `/users` | List all users | Yes | Admin |
| `GET` | `/users/:id` | Get user by ID | Yes | Admin |
| `PATCH` | `/users/:id` | Update user | Yes | Admin |
| `DELETE` | `/users/:id` | Delete user | Yes | Admin |

#### Update Profile
```bash
curl -X PATCH http://localhost:3000/api/v1/users/profile \
  -H "Authorization: Bearer <access_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Jane",
    "lastName": "Smith"
  }'
```

---

### Product Endpoints

| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| `GET` | `/products` | List all products | No | - |
| `GET` | `/products/:id` | Get product by ID | No | - |
| `POST` | `/products` | Create product | Yes | Admin |
| `PATCH` | `/products/:id` | Update product | Yes | Admin |
| `DELETE` | `/products/:id` | Delete product | Yes | Admin |
| `PATCH` | `/products/:id/stock` | Update stock | Yes | Admin |

#### List Products (with filters)
```bash
curl "http://localhost:3000/api/v1/products?page=1&limit=10&minPrice=10&maxPrice=100&inStock=true&search=phone"
```

#### Create Product
```bash
curl -X POST http://localhost:3000/api/v1/products \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "iPhone 15 Pro",
    "description": "Latest Apple smartphone",
    "price": 999.99,
    "stock": 100,
    "sku": "IPHONE-15-PRO-256"
  }'
```

#### Update Stock
```bash
curl -X PATCH http://localhost:3000/api/v1/products/:id/stock \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "quantity": 50,
    "operation": "add"  // "add" | "subtract" | "set"
  }'
```

---

### Order Endpoints

| Method | Endpoint | Description | Auth | Role |
|--------|----------|-------------|------|------|
| `POST` | `/orders` | Create order | Yes | Any |
| `GET` | `/orders/my-orders` | Get own orders | Yes | Any |
| `GET` | `/orders/:id` | Get order by ID | Yes | Owner/Admin |
| `POST` | `/orders/:id/cancel` | Cancel order | Yes | Owner |
| `GET` | `/orders` | List all orders | Yes | Admin |
| `PATCH` | `/orders/:id/status` | Update status | Yes | Admin |

#### Create Order
```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer <access_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
      { "productId": "uuid-1", "quantity": 2 },
      { "productId": "uuid-2", "quantity": 1 }
    ],
    "notes": "Please deliver to back door"
  }'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "orderNumber": "ORD-20231220-ABC123",
    "status": "PENDING",
    "totalAmount": 149.97,
    "items": [
      {
        "productId": "uuid-1",
        "quantity": 2,
        "unitPrice": 49.99,
        "totalPrice": 99.98
      }
    ]
  }
}
```

---

### Search Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `GET` | `/search/products` | Search products (Elasticsearch) | No |
| `GET` | `/search/orders` | Search orders (Elasticsearch) | Yes |

#### Search Products
```bash
curl "http://localhost:3000/api/v1/search/products?q=iphone&minPrice=500&maxPrice=1500"
```

---

## Event-Driven System

### Message Queues (RabbitMQ)

| Queue Name | Publisher | Consumer | Purpose |
|------------|-----------|----------|---------|
| `order.created` | Order Service | Order Worker | Process new orders |
| `order.updated` | Order Service | Order Worker | Handle status changes |
| `order.cancelled` | Order Service | Order Worker | Handle cancellations |
| `stock.update` | Order Service | Stock Worker | Update inventory |
| `notification.send` | Order Service | Notification Worker | Send notifications |
| `audit.log` | All Services | Audit Worker | Log all actions |

### Event Flow Example: Order Creation

```
1. User creates order via POST /orders
         │
         ▼
2. Order Service:
   ├── Validates products & stock
   ├── Creates order in PostgreSQL (transaction)
   ├── Decreases product stock
   └── Publishes events to RabbitMQ:
       ├── ORDER_CREATED → order.created queue
       ├── STOCK_UPDATE → stock.update queue (for each item)
       └── NOTIFICATION → notification.send queue
         │
         ▼
3. Workers consume events:
   │
   ├── Order Worker:
   │   ├── Saves event to MongoDB (order_events)
   │   └── Publishes AUDIT_LOG event
   │
   ├── Stock Worker:
   │   ├── Checks for low stock alerts
   │   ├── Logs stock changes
   │   └── Publishes AUDIT_LOG event
   │
   ├── Notification Worker:
   │   └── Sends email/push notifications
   │
   └── Audit Worker:
       └── Saves to MongoDB (audit_logs)
         │
         ▼
4. Socket.IO emits real-time updates:
   ├── order:created → Admin dashboard
   └── stock:updated → Inventory management
```

### Socket.IO Events

| Event | Direction | Payload | Description |
|-------|-----------|---------|-------------|
| `order:created` | Server → Client | Order data | New order notification |
| `order:updated` | Server → Client | Order + status | Status change notification |
| `stock:updated` | Server → Client | Product + stock | Inventory update |
| `notification` | Server → Client | Message | General notifications |

---

## Getting Started

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- Git

### Local Development

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/event-driven-commerce-backend.git
cd event-driven-commerce-backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
```bash
cp .env.example .env
# Edit .env with your configurations
```

4. **Start infrastructure services**
```bash
docker compose up postgres mongo rabbitmq elasticsearch redis -d
```

5. **Run database migrations**
```bash
npx prisma migrate dev
npx prisma generate
```

6. **Start the development server**
```bash
# Terminal 1: API Server
npm run dev

# Terminal 2: Workers
npm run dev:workers
```

7. **Access the application**
- API: http://localhost:3000/api/v1
- Swagger Docs: http://localhost:3000/api/v1/docs
- RabbitMQ Management: http://localhost:15672 (guest/guest)
- Elasticsearch: http://localhost:9200

---

## Docker Deployment

### Quick Start with Docker Compose

```bash
# Build and start all services
docker compose up --build -d

# View logs
docker compose logs -f api
docker compose logs -f workers

# Stop all services
docker compose down
```

### Services

| Service | Port | Description |
|---------|------|-------------|
| `api` | 3000 | Main API server |
| `workers` | - | Background job processors |
| `postgres` | 5432 | PostgreSQL database |
| `mongo` | 27017 | MongoDB database |
| `rabbitmq` | 5672, 15672 | Message broker + Management UI |
| `elasticsearch` | 9200 | Search engine |
| `redis` | 6379 | Cache (planned) |

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | development | Environment mode |
| `PORT` | 3000 | API server port |
| `DATABASE_URL` | - | PostgreSQL connection string |
| `MONGO_URI` | - | MongoDB connection string |
| `RABBITMQ_URL` | - | RabbitMQ connection string |
| `ELASTICSEARCH_URL` | - | Elasticsearch URL |
| `JWT_SECRET` | - | JWT signing secret |
| `JWT_REFRESH_SECRET` | - | Refresh token secret |
| `JWT_EXPIRES_IN` | 15m | Access token expiry |
| `JWT_REFRESH_EXPIRES_IN` | 7d | Refresh token expiry |
| `BCRYPT_SALT_ROUNDS` | 12 | Password hashing rounds |
| `API_PREFIX` | /api/v1 | API route prefix |
| `LOG_LEVEL` | info | Logging level |

---

## Testing

### Run All Tests
```bash
npm test
```

### Watch Mode
```bash
npm run test:watch
```

### Coverage Report
```bash
npm run test:coverage
```

### Test Structure
```
tests/
├── unit/                    # Unit tests
│   ├── auth.service.test.ts
│   ├── user.service.test.ts
│   ├── product.service.test.ts
│   ├── order.service.test.ts
│   ├── validation.test.ts
│   └── utils.test.ts
├── auth.test.ts            # Auth integration tests
├── user.test.ts            # User integration tests
├── product.test.ts         # Product integration tests
├── order.test.ts           # Order integration tests
└── setup.ts                # Test configuration
```

---

## Project Structure

```
src/
├── config/                  # Configuration files
│   ├── env.ts              # Environment variables
│   ├── postgres.ts         # Prisma client
│   ├── mongo.ts            # MongoDB connection
│   ├── rabbitmq.ts         # RabbitMQ connection
│   ├── elastic.ts          # Elasticsearch client
│   └── swagger.ts          # Swagger configuration
│
├── modules/                 # Feature modules
│   ├── auth/               # Authentication
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── auth.routes.ts
│   │   ├── auth.validation.ts
│   │   └── auth.types.ts
│   ├── users/              # User management
│   ├── products/           # Product catalog
│   ├── orders/             # Order processing
│   └── search/             # Search functionality
│
├── workers/                 # Background workers
│   ├── base.worker.ts      # Base worker class
│   ├── order.worker.ts     # Order event processing
│   ├── stock.worker.ts     # Stock management
│   ├── notification.worker.ts
│   └── audit.worker.ts     # Audit logging
│
├── middlewares/            # Express middlewares
│   ├── auth.middleware.ts  # JWT authentication
│   ├── error.middleware.ts # Error handling
│   ├── validate.middleware.ts
│   └── rate-limit.middleware.ts
│
├── shared/                  # Shared utilities
│   ├── logger/             # Pino logger
│   ├── errors/             # Custom error classes
│   ├── response/           # Response formatters
│   ├── events/             # Event publishers
│   ├── models/             # MongoDB models
│   └── constants/          # Constants
│
├── routes.ts               # Route aggregator
├── app.ts                  # Express app setup
├── server.ts               # HTTP server
├── worker.ts               # Worker entry point
└── index.ts                # Main entry point

prisma/
├── schema.prisma           # Database schema
└── migrations/             # Database migrations

tests/                       # Test files
docker-compose.yml          # Docker services
Dockerfile                  # Container build
```

---

## Error Response Format

All errors follow a consistent format:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "password: Password must be at least 8 characters",
    "details": [
      {
        "field": "password",
        "messages": [
          "Password must be at least 8 characters",
          "Password must contain at least one lowercase, one uppercase, and one number"
        ]
      }
    ]
  }
}
```

### Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 422 | Request validation failed |
| `UNAUTHORIZED` | 401 | Authentication required |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Resource conflict (duplicate) |
| `INVALID_CREDENTIALS` | 401 | Wrong email or password |
| `INSUFFICIENT_STOCK` | 400 | Not enough product stock |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## Contact

For questions and support, please open an issue on GitHub.
