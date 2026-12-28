'use client';

import { Button, Spinner } from '@heroui/react';
import { useFormStatus } from 'react-dom';
import { logout } from './actions';

export function LogoutButton() {
  return (
    <form action={logout}>
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant="outline"
      className="min-h-11"
      isPending={pending}
    >
      {pending ? <Spinner color="current" size="sm" /> : null}
      Выйти
    </Button>
  );
}
