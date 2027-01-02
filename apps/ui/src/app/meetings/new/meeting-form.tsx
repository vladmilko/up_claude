'use client';

import {
  Alert,
  Button,
  FieldError,
  Form,
  Input,
  Label,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';
import { useRouter } from 'next/navigation';
import {
  startTransition,
  useActionState,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import { createMeeting, type CreateMeetingState } from './actions';

// Пределы те же, что проверяет backend.
const TITLE_LIMIT = 200;
const DESCRIPTION_LIMIT = 2000;

const INITIAL_STATE: CreateMeetingState = {};

const FIELDS = ['title', 'description', 'startsAt', 'endsAt'] as const;
type Field = (typeof FIELDS)[number];
type Values = Record<Field, string>;

const EMPTY: Values = {
  title: '',
  description: '',
  startsAt: '',
  endsAt: '',
};

const isReadable = (value: string) => !Number.isNaN(Date.parse(value));

function validate({ title, description, startsAt, endsAt }: Values) {
  const errors: Partial<Values> = {};
  if (!title.trim()) errors.title = 'Введите название';
  else if (title.trim().length > TITLE_LIMIT) {
    errors.title = `Не длиннее ${TITLE_LIMIT} символов`;
  }
  if (description.length > DESCRIPTION_LIMIT) {
    errors.description = `Не длиннее ${DESCRIPTION_LIMIT} символов`;
  }
  if (!startsAt) errors.startsAt = 'Укажите начало';
  else if (!isReadable(startsAt)) errors.startsAt = 'Проверьте дату';
  if (!endsAt) errors.endsAt = 'Укажите окончание';
  else if (!isReadable(endsAt)) errors.endsAt = 'Проверьте дату';
  else if (startsAt && new Date(endsAt) <= new Date(startsAt)) {
    errors.endsAt = 'Окончание должно быть позже начала';
  }
  return errors;
}

export function MeetingForm() {
  // Next.js не размонтирует скрытые страницы: новая встреча — пустая форма.
  const { bfcacheId } = useRouter();
  return <MeetingFields key={bfcacheId} />;
}

function MeetingFields() {
  const [state, formAction, isPending] = useActionState(
    createMeeting,
    INITIAL_STATE,
  );
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Values>>({});
  const formRef = useRef<HTMLFormElement>(null);

  function change(field: Field, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    // Показанные ошибки исправляются на ходу, новые появятся при отправке.
    const found = validate(next);
    setErrors((shown) =>
      Object.fromEntries(
        FIELDS.filter((name) => shown[name]).map((name) => [name, found[name]]),
      ),
    );
  }

  // Не через action у формы: тогда React сбросил бы поля после ответа с ошибкой.
  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);

    const invalid = FIELDS.find((name) => found[name]);
    if (invalid) {
      formRef.current?.querySelector<HTMLElement>(`[name=${invalid}]`)?.focus();
      return;
    }

    const formData = new FormData();
    formData.set('title', values.title);
    formData.set('description', values.description);
    // Часовой пояс знает только браузер: на сервер уходит момент времени.
    formData.set('startsAt', new Date(values.startsAt).toISOString());
    formData.set('endsAt', new Date(values.endsAt).toISOString());
    startTransition(() => formAction(formData));
  }

  const fieldProps = (name: Field) => ({
    name,
    value: values[name],
    onChange: (value: string) => change(name, value),
    isInvalid: Boolean(errors[name]),
    fullWidth: true,
  });

  return (
    <Form
      ref={formRef}
      // method: отправка до гидратации не должна класть текст в адресную строку.
      method="post"
      className="flex w-full flex-col gap-5"
      validationBehavior="aria"
      onSubmit={handleSubmit}
    >
      {state.formError && !isPending ? (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{state.formError}</Alert.Title>
          </Alert.Content>
        </Alert>
      ) : null}

      <TextField isRequired {...fieldProps('title')}>
        <Label>Название</Label>
        <Input variant="secondary" className="h-12" />
        <FieldError>{errors.title}</FieldError>
      </TextField>

      <TextField {...fieldProps('description')}>
        <Label>Описание</Label>
        <TextArea variant="secondary" rows={4} />
        <FieldError>{errors.description}</FieldError>
      </TextField>

      <div className="grid w-full gap-5 sm:grid-cols-2">
        <TextField isRequired {...fieldProps('startsAt')}>
          <Label>Начало</Label>
          <Input type="datetime-local" variant="secondary" className="h-12" />
          <FieldError>{errors.startsAt}</FieldError>
        </TextField>
        <TextField isRequired {...fieldProps('endsAt')}>
          <Label>Окончание</Label>
          <Input type="datetime-local" variant="secondary" className="h-12" />
          <FieldError>{errors.endsAt}</FieldError>
        </TextField>
      </div>

      <Button type="submit" size="lg" isPending={isPending}>
        {isPending ? <Spinner color="current" size="sm" /> : null}
        {isPending ? 'Создаём…' : 'Создать встречу'}
      </Button>
    </Form>
  );
}
