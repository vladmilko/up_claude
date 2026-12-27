import { loginSchema, registerSchema } from './auth.schemas.js';

describe('схемы auth', () => {
  const email = ' User@Example.COM ';

  it('приводит email к нижнему регистру и обрезает пробелы', () => {
    expect(registerSchema.parse({ email, password: 'password' }).email).toBe(
      'user@example.com',
    );
  });

  it('требует от 8 до 128 символов при регистрации', () => {
    const valid = (length: number) =>
      registerSchema.safeParse({ email, password: 'a'.repeat(length) }).success;

    expect([7, 8, 128, 129].map(valid)).toEqual([false, true, true, false]);
  });

  it('не проверяет минимальную длину при входе', () => {
    expect(loginSchema.safeParse({ email, password: 'a' }).success).toBe(true);
    expect(loginSchema.safeParse({ email, password: '' }).success).toBe(false);
  });
});
