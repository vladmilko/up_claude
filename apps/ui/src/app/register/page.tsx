import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth-shell';
import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Регистрация',
  description: 'Создание аккаунта по email и паролю',
};

export default function RegisterPage() {
  return (
    <AuthShell>
      <RegisterForm />
    </AuthShell>
  );
}
