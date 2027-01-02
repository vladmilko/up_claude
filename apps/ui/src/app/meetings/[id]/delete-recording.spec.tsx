import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteRecording } from './actions';
import { DeleteRecording } from './delete-recording';

const router = vi.hoisted(() => ({ refresh: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({ deleteRecording: vi.fn() }));

const onReplaced = vi.fn();
const props = { meetingId: 'm1', recordingId: 'r1', onReplaced };

const dialog = () => screen.queryByRole('alertdialog');
const button = (name: string) => screen.getByRole('button', { name });

async function open() {
  render(<DeleteRecording {...props} fileName="Планёрка.mp3" />);
  await userEvent.click(button('Удалить запись'));
}

describe('DeleteRecording', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(deleteRecording).mockResolvedValue({ deleted: true });
  });

  it('asks before deleting', async () => {
    await open();

    expect(dialog()?.textContent).toContain('Планёрка.mp3');
    expect(deleteRecording).not.toHaveBeenCalled();
  });

  it.each([
    ['«Отмена»', () => userEvent.click(button('Отмена'))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('deletes nothing after %s', async (_name, dismiss) => {
    await open();

    await dismiss();

    expect(dialog()).toBeNull();
    expect(deleteRecording).not.toHaveBeenCalled();
  });

  it('deletes after the confirmation and rereads the page', async () => {
    await open();

    await userEvent.click(button('Удалить'));

    expect(deleteRecording).toHaveBeenCalledWith('m1', 'r1');
    expect(router.refresh).toHaveBeenCalled();
    expect(dialog()).toBeNull();
  });

  it('cannot be repeated or dismissed while deleting', async () => {
    let answer: () => void = () => {};
    vi.mocked(deleteRecording).mockReturnValue(
      new Promise((resolve) => {
        answer = () => resolve({ deleted: true });
      }),
    );
    await open();

    await userEvent.click(button('Удалить'));
    await userEvent.click(screen.getByRole('button', { name: /Удаляем/ }));
    await userEvent.keyboard('{Escape}');

    expect(deleteRecording).toHaveBeenCalledTimes(1);
    expect(button('Отмена').hasAttribute('disabled')).toBe(true);
    expect(dialog()).not.toBeNull();
    await act(async () => answer());
    expect(dialog()).toBeNull();
  });

  // Кнопка исчезает вместе с записью: фокус не должен уйти в начало страницы.
  it('moves the focus to the section heading once the recording is gone', async () => {
    const section = (withRecording: boolean) => (
      <section>
        <h2 tabIndex={-1}>Запись встречи</h2>
        {withRecording ? <DeleteRecording {...props} fileName="a.mp3" /> : null}
      </section>
    );
    const { rerender } = render(section(true));
    await userEvent.click(button('Удалить запись'));
    await userEvent.click(button('Удалить'));

    rerender(section(false));

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading')),
    );
  });

  it('moves the focus when a failed deletion turns out to have happened', async () => {
    vi.mocked(deleteRecording).mockRejectedValue(new Error('down'));
    const section = (withRecording: boolean) => (
      <section>
        <h2 tabIndex={-1}>Запись встречи</h2>
        {withRecording ? <DeleteRecording {...props} fileName="a.mp3" /> : null}
      </section>
    );
    const { rerender } = render(section(true));
    await userEvent.click(button('Удалить запись'));
    await userEvent.click(button('Удалить'));

    rerender(section(false));

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading')),
    );
  });

  it('waits for the closing dialog to release the page', async () => {
    const { container } = render(
      <section>
        <h2 tabIndex={-1}>Запись встречи</h2>
      </section>,
    );
    const heading = screen.getByRole('heading');
    container.setAttribute('inert', '');
    const focus = vi.spyOn(heading, 'focus');
    const dialogTree = render(<DeleteRecording {...props} fileName="a" />, {
      container: heading.parentElement!.appendChild(
        document.createElement('div'),
      ),
    });
    await userEvent.click(
      dialogTree.getByRole('button', { name: 'Удалить запись', hidden: true }),
    );
    await userEvent.click(button('Удалить'));

    dialogTree.unmount();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(focus).not.toHaveBeenCalled();
    container.removeAttribute('inert');

    await waitFor(() => expect(focus).toHaveBeenCalled());
  });

  // Уход со страницы тоже размонтирует эффекты.
  it('leaves the focus alone when nothing was deleted', () => {
    const { unmount } = render(
      <section>
        <h2 tabIndex={-1}>Запись встречи</h2>
        <DeleteRecording {...props} fileName="a.mp3" />
      </section>,
    );
    const focus = vi.spyOn(screen.getByRole('heading'), 'focus');

    unmount();

    expect(focus).not.toHaveBeenCalled();
  });

  it.each([
    ['refuses', () => Promise.resolve({ error: 'Сбой' }), 'Сбой'],
    ['is lost', () => Promise.reject(new Error('down')), 'временно недоступен'],
  ])(
    'keeps the dialog and rereads the page when the deletion %s',
    async (_name, answer, message) => {
      vi.mocked(deleteRecording).mockImplementationOnce(answer);
      await open();

      await userEvent.click(button('Удалить'));

      expect(screen.getByRole('alert').textContent).toContain(message);
      // Запись могли удалить, а ответ — потеряться.
      expect(router.refresh).toHaveBeenCalled();

      // Повтор — той же кнопкой, без старой ошибки.
      await userEvent.click(button('Удалить'));
      expect(deleteRecording).toHaveBeenCalledTimes(2);
      expect(dialog()).toBeNull();
    },
  );

  it('forgets the error once the dialog is closed', async () => {
    vi.mocked(deleteRecording).mockResolvedValue({ error: 'Сбой' });
    await open();
    await userEvent.click(button('Удалить'));

    await userEvent.click(button('Отмена'));
    await userEvent.click(button('Удалить запись'));

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('closes the dialog and reports a replaced recording', async () => {
    vi.mocked(deleteRecording).mockResolvedValue({ replaced: true });
    await open();

    await userEvent.click(button('Удалить'));

    expect(dialog()).toBeNull();
    expect(onReplaced).toHaveBeenLastCalledWith('r1');
    expect(router.refresh).toHaveBeenCalled();

    // Новая попытка начинается без старого объяснения.
    await userEvent.click(button('Удалить запись'));
    expect(onReplaced).toHaveBeenLastCalledWith(null);
  });

  // Страницу перечитывают и после отказа, а диалог остаётся открытым.
  it('keeps to the recording it was opened for', async () => {
    const { rerender } = render(
      <DeleteRecording {...props} fileName="Старая.mp3" />,
    );
    await userEvent.click(button('Удалить запись'));

    rerender(
      <DeleteRecording {...props} recordingId="r2" fileName="Новая.mp3" />,
    );

    expect(dialog()?.textContent).toContain('Старая.mp3');
    await userEvent.click(button('Удалить'));
    expect(deleteRecording).toHaveBeenCalledWith('m1', 'r1');
  });

  it('leads to the login when the token is rejected', async () => {
    vi.mocked(deleteRecording).mockResolvedValue({ unauthorized: true });
    await open();

    await userEvent.click(button('Удалить'));

    expect(router.replace).toHaveBeenCalledWith('/login');
  });
});
