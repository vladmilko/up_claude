'use client';

import { Alert, AlertDialog, Button, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';
import { deleteRecording } from './actions';

/** Пока открытый диалог не исчез, остальная страница `inert`: фокус не встанет. */
function focusWhenReachable(element: Element & HTMLOrSVGElement) {
  requestAnimationFrame(() => {
    if (element.closest('[inert]')) focusWhenReachable(element);
    else element.focus();
  });
}

export function DeleteRecording({
  meetingId,
  recordingId,
  fileName,
  onReplaced,
}: {
  meetingId: string;
  recordingId: string;
  fileName: string;
  /** Получает `id` записи, которую заменили, или `null` перед новой попыткой. */
  onReplaced: (replacedId: string | null) => void;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  // Запись, о которой спрашивает диалог: страница под ним может перечитаться.
  const [target, setTarget] = useState({ recordingId, fileName });
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  /** Удаление запрошено, и пользователь не закрыл диалог сам. */
  const requestedRef = useRef(false);

  // После удаления кнопка исчезает вместе с записью: фокус — на заголовок раздела.
  useLayoutEffect(() => {
    const heading = triggerRef.current?.closest('section')?.querySelector('h2');
    return () => {
      if (requestedRef.current && heading) focusWhenReachable(heading);
    };
  }, []);

  function handleOpenChange(open: boolean) {
    requestedRef.current = false;
    setIsOpen(open);
    setError(null);
  }

  function openConfirmation() {
    setTarget({ recordingId, fileName });
    onReplaced(null);
    handleOpenChange(true);
  }

  async function remove() {
    requestedRef.current = true;
    setIsDeleting(true);
    setError(null);
    const result = await deleteRecording(meetingId, target.recordingId).catch(
      () => ({ error: 'Сервис временно недоступен. Попробуйте ещё раз.' }),
    );
    setIsDeleting(false);

    if ('unauthorized' in result) {
      router.replace('/login');
      return;
    }
    if ('error' in result) setError(result.error);
    else setIsOpen(false);
    if ('replaced' in result) {
      // Ничего не удалено: фокус уводить не нужно.
      requestedRef.current = false;
      onReplaced(target.recordingId);
    }
    // И после отказа: запись могли удалить, а ответ — потеряться.
    router.refresh();
  }

  return (
    <AlertDialog>
      <Button
        ref={triggerRef}
        variant="danger-soft"
        className="min-h-11"
        onPress={openConfirmation}
      >
        Удалить запись
      </Button>
      <AlertDialog.Backdrop
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        isKeyboardDismissDisabled={isDeleting}
      >
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-md">
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>Удалить запись?</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p className="wrap-anywhere">
                Файл «{target.fileName}» будет удалён навсегда. После этого
                можно загрузить новый.
              </p>
              {error ? (
                <Alert status="danger" role="alert" className="mt-3">
                  <Alert.Indicator />
                  <Alert.Content>
                    <Alert.Title>{error}</Alert.Title>
                  </Alert.Content>
                </Alert>
              ) : null}
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button
                slot="close"
                variant="tertiary"
                className="min-h-11"
                isDisabled={isDeleting}
              >
                Отмена
              </Button>
              <Button
                variant="danger-soft"
                className="min-h-11"
                isPending={isDeleting}
                onPress={() => void remove()}
              >
                {isDeleting ? (
                  <>
                    <Spinner color="current" size="sm" aria-hidden />
                    Удаляем…
                  </>
                ) : (
                  'Удалить'
                )}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
}
