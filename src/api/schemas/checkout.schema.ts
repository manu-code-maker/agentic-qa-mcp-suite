/**
 * Checkout and Order Contract Schemas (Zod)
 */

import { z } from 'zod';

export const CouponValidationRequestSchema = z.strictObject({
  code: z.string().min(3),
  cartSubtotal: z.number().positive()
});

export const CouponValidationResponseSchema = z.strictObject({
  valid: z.boolean(),
  discountPercentage: z.number().min(0).max(100),
  discountAmount: z.number().min(0),
  newTotal: z.number().min(0),
  message: z.string()
});

export const OrderCreationRequestSchema = z.strictObject({
  customerId: z.string(),
  items: z.array(z.strictObject({
    sku: z.string(),
    quantity: z.number().int().positive(),
    price: z.number().positive()
  })),
  couponCode: z.string().optional(),
  paymentMethod: z.enum(['credit_card', 'bizum', 'bank_transfer'])
});

export const OrderConfirmationResponseSchema = z.strictObject({
  orderId: z.string(),
  status: z.enum(['PENDING', 'AUTHORIZED', 'CONFIRMED']),
  totalPaid: z.number().positive(),
  authorizationCode: z.string(),
  createdAt: z.string()
});

export type CouponValidationRequest = z.infer<typeof CouponValidationRequestSchema>;
export type CouponValidationResponse = z.infer<typeof CouponValidationResponseSchema>;
export type OrderCreationRequest = z.infer<typeof OrderCreationRequestSchema>;
export type OrderConfirmationResponse = z.infer<typeof OrderConfirmationResponseSchema>;
