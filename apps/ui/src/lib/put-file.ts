// Без `server-only`: файл передаёт браузер.

/**
 * `PUT` файла по подписанной ссылке. `XMLHttpRequest`, а не `fetch`: только он
 * сообщает, сколько уже отправлено. `false` — отказ, обрыв или отмена.
 *
 * Ссылка пишет только в свободный ключ, поэтому 412 значит, что файл уже в
 * хранилище: это тоже успех, а размер проверит подтверждение.
 */
export function putFile(
  url: string,
  file: File,
  {
    contentType,
    signal,
    onProgress,
  }: {
    contentType: string;
    signal: AbortSignal;
    onProgress: (percent: number) => void;
  },
): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);

  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.upload.onprogress = ({ lengthComputable, loaded, total }) => {
      if (lengthComputable) onProgress(Math.round((loaded / total) * 100));
    };
    request.onload = () =>
      resolve(
        (request.status >= 200 && request.status < 300) ||
          request.status === 412,
      );
    request.onerror = request.onabort = () => resolve(false);
    signal.addEventListener('abort', () => request.abort(), { once: true });
    request.open('PUT', url);
    request.setRequestHeader('content-type', contentType);
    // Входит в подпись ссылки: без него хранилище откажет.
    request.setRequestHeader('if-none-match', '*');
    request.send(file);
  });
}
