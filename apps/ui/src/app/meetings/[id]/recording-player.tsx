'use client';

import { Alert } from '@heroui/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useIsClient } from '@/lib/use-is-client';

export function RecordingPlayer({
  src,
  contentType,
}: {
  src: string;
  contentType: string;
}) {
  // Только в браузере: ошибку, случившуюся до гидратации, React не получит.
  const isClient = useIsClient();
  const Tag = contentType.startsWith('video/') ? 'video' : 'audio';
  // Место под плеер занято заранее, чтобы страница не прыгала.
  const frameClass = Tag === 'video' ? 'aspect-video w-full' : 'h-14 w-full';

  if (!isClient) return <div className={frameClass} />;
  // key: у новой ссылки своя попытка проиграть.
  return <Media key={src} Tag={Tag} src={src} className={frameClass} />;
}

function Media({
  Tag,
  src,
  className,
}: {
  Tag: 'audio' | 'video';
  src: string;
  className: string;
}) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);

  // Скрытая через `<Activity>` страница остаётся в DOM и продолжала бы играть.
  useLayoutEffect(() => {
    const media = ref.current;
    return () => media?.pause();
  }, []);

  if (failed) {
    return (
      <Alert status="warning" role="alert">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>Браузер не может проиграть эту запись.</Alert.Title>
          <Alert.Description>
            Скачайте файл и откройте его в другой программе. Если страница
            открыта давно, сначала обновите её.
          </Alert.Description>
        </Alert.Content>
      </Alert>
    );
  }

  return (
    <Tag
      ref={ref}
      src={src}
      controls
      preload="metadata"
      aria-label="Плеер записи"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
