/** Пользователь без секретных полей. */
export interface User {
  id: string;
  email: string;
}

/** Пользователь с хешем пароля: нужен только для проверки учётных данных. */
export interface UserCredentials extends User {
  passwordHash: string;
}
