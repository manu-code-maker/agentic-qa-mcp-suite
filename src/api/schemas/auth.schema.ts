/**
 * Authentication API Contract Schemas (Zod)
 * Uses strictObject() to reject unannounced payload modifications from backend.
 */

import { z } from 'zod';

export const LoginRequestSchema = z.strictObject({
  email: z.string().email(),
  password: z.string().min(8)
});

export const AuthTokenResponseSchema = z.strictObject({
  accessToken: z.string().min(20),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number().positive(),
  user: z.strictObject({
    id: z.string(),
    email: z.string().email(),
    roles: z.array(z.string())
  })
});

export const ApiErrorResponseSchema = z.strictObject({
  statusCode: z.number(),
  error: z.string(),
  message: z.string(),
  timestamp: z.string()
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type AuthTokenResponse = z.infer<typeof AuthTokenResponseSchema>;
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;
