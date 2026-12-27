import { z } from 'zod';

// Email приводится к нижнему регистру, чтобы регистр букв не различался.
const email = z.string().trim().toLowerCase().pipe(z.email());

export const registerSchema = z.object({
  email,
  password: z.string().min(8).max(128),
});

// При входе минимальная длина не проверяется: правила регистрации могут меняться.
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
