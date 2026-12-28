'use client';

import { Button, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

export function RetryButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      isPending={isPending}
      onPress={() => startTransition(() => router.refresh())}
    >
      {isPending ? <Spinner color="current" size="sm" /> : null}
      Повторить
    </Button>
  );
}
