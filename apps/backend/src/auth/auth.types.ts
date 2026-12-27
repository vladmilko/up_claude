/** Пользователь в том виде, в каком его отдают команды и запросы: без хеша. */
export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  user?: AuthUser;
}
