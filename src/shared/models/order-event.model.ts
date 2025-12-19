import { Schema, model } from 'mongoose';

export interface IOrderEvent {
  eventId: string;
  eventType: 'ORDER_CREATED' | 'ORDER_UPDATED' | 'ORDER_CANCELLED';
  orderId: string;
  orderNumber: string;
  userId: string;
  payload: Record<string, unknown>;
  timestamp: Date;
  createdAt: Date;
}

const orderEventSchema = new Schema<IOrderEvent>(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
      enum: ['ORDER_CREATED', 'ORDER_UPDATED', 'ORDER_CANCELLED'],
      index: true,
    },
    orderId: {
      type: String,
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    payload: {
      type: Schema.Types.Mixed,
      required: true,
    },
    timestamp: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'order_events',
  }
);

// Compound indexes
orderEventSchema.index({ orderId: 1, timestamp: -1 });
orderEventSchema.index({ userId: 1, timestamp: -1 });

export const OrderEvent = model<IOrderEvent>('OrderEvent', orderEventSchema);
