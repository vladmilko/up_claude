'use client';

import {
  Alert,
  Button,
  buttonVariants,
  Description,
  FieldError,
  Form,
  InputGroup,
  Label,
  Spinner,
  TextField,
} from '@heroui/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type SyntheticEvent,
} from 'react';
import { register, type RegisterState } from './actions';

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INITIAL_STATE: RegisterState = {};

function validateEmail(value: string) {
  return EMAIL_PATTERN.test(value.trim()) ? null : 'Введите корректный email';
}

function validatePassword(value: string) {
  if (value.length < PASSWORD_MIN) {
    return `Минимум ${PASSWORD_MIN} символов`;
  }
  return value.length > PASSWORD_MAX
    ? `Не больше ${PASSWORD_MAX} символов`
    : null;
}

export function RegisterForm() {
  // Next.js не размонтирует скрытые страницы: новый переход начинает с чистой формы.
  const { bfcacheId } = useRouter();
  return <RegisterFields key={bfcacheId} />;
}

function RegisterFields() {
  const [state, formAction, isPending] = useActionState(
    register,
    INITIAL_STATE,
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  // Ответ сервера, ошибку из которого пользователь уже начал исправлять.
  const [editedAfter, setEditedAfter] = useState<{
    email?: RegisterState;
    password?: RegisterState;
  }>({});
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const shownEmailError =
    emailError ??
    (editedAfter.email === state ? undefined : state.fieldErrors?.email);
  const shownPasswordError =
    passwordError ??
    (editedAfter.password === state ? undefined : state.fieldErrors?.password);

  useEffect(() => {
    if (state.fieldErrors?.email) {
      emailRef.current?.focus();
    } else if (state.fieldErrors?.password) {
      passwordRef.current?.focus();
    }
  }, [state]);

  // Показанная ошибка перепроверяется при каждом изменении поля.
  function handleEmailChange(value: string) {
    setEmail(value);
    setEmailError((error) => (error ? validateEmail(value) : null));
    setEditedAfter((edited) => ({ ...edited, email: state }));
  }

  function handlePasswordChange(value: string) {
    setPassword(value);
    setPasswordError((error) => (error ? validatePassword(value) : null));
    setEditedAfter((edited) => ({ ...edited, password: state }));
  }

  // Пустое поле и переход к кнопкам формы не считаются окончанием ввода.
  function isInputFinished(event: FocusEvent<HTMLInputElement>) {
    const next = event.relatedTarget;
    return event.target.value !== '' && !(next instanceof HTMLButtonElement);
  }

  // Не через action у формы: тогда React сбросил бы поля после ответа с ошибкой.
  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextEmailError = validateEmail(email);
    const nextPasswordError = validatePassword(password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError) {
      emailRef.current?.focus();
    } else if (nextPasswordError) {
      passwordRef.current?.focus();
    } else {
      const formData = new FormData(event.currentTarget);
      startTransition(() => formAction(formData));
    }
  }

  if (state.registeredEmail) {
    return <Success email={state.registeredEmail} />;
  }

  const isLongEnough = password.length >= PASSWORD_MIN;

  return (
    <div className="rise flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Создайте аккаунт
        </h1>
        <p className="text-muted">Понадобятся только email и пароль.</p>
      </header>

      <Form
        className="flex flex-col gap-5"
        validationBehavior="aria"
        onSubmit={handleSubmit}
      >
        {state.formError ? (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{state.formError}</Alert.Title>
            </Alert.Content>
          </Alert>
        ) : null}

        <TextField
          isRequired
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={handleEmailChange}
          isInvalid={Boolean(shownEmailError)}
        >
          <Label>Email</Label>
          <InputGroup className="h-12">
            <InputGroup.Input
              ref={emailRef}
              placeholder="name@company.ru"
              onBlur={(event) => {
                if (isInputFinished(event)) {
                  setEmailError(validateEmail(event.target.value));
                }
              }}
            />
          </InputGroup>
          <FieldError>{shownEmailError}</FieldError>
        </TextField>

        <TextField
          isRequired
          name="password"
          type={isPasswordVisible ? 'text' : 'password'}
          autoComplete="new-password"
          value={password}
          onChange={handlePasswordChange}
          isInvalid={Boolean(shownPasswordError)}
        >
          <Label>Пароль</Label>
          <InputGroup className="h-12">
            <InputGroup.Input
              ref={passwordRef}
              placeholder="Придумайте пароль"
              onBlur={(event) => {
                if (isInputFinished(event)) {
                  setPasswordError(validatePassword(event.target.value));
                }
              }}
            />
            <InputGroup.Suffix className="pr-1">
              <Button
                size="sm"
                variant="ghost"
                aria-label={
                  isPasswordVisible ? 'Скрыть пароль' : 'Показать пароль'
                }
                onPress={() => setPasswordVisible((visible) => !visible)}
              >
                {isPasswordVisible ? 'Скрыть' : 'Показать'}
              </Button>
            </InputGroup.Suffix>
          </InputGroup>
          <div
            aria-hidden
            className="mt-1 h-1 overflow-hidden rounded-full bg-default"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${isLongEnough ? 'bg-success' : 'bg-accent'}`}
              style={{
                width: `${Math.min(password.length / PASSWORD_MIN, 1) * 100}%`,
              }}
            />
          </div>
          {/* Ошибка заменяет подсказку, чтобы требование не повторялось. */}
          {shownPasswordError ? (
            <FieldError>{shownPasswordError}</FieldError>
          ) : (
            <Description>
              {isLongEnough
                ? 'Длина пароля подходит'
                : `Не менее ${PASSWORD_MIN} символов`}
            </Description>
          )}
        </TextField>

        <Button type="submit" size="lg" fullWidth isPending={isPending}>
          {isPending ? <Spinner color="current" size="sm" /> : null}
          {isPending ? 'Создаём…' : 'Зарегистрироваться'}
        </Button>
      </Form>

      <p className="text-center text-muted">
        Уже есть аккаунт?{' '}
        <Link
          href="/login"
          className="font-medium text-foreground underline underline-offset-4"
        >
          Войти
        </Link>
      </p>
    </div>
  );
}

function Success({ email }: { email: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Форма исчезла вместе с фокусом: переносим его на результат.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="rise flex flex-col items-start gap-5">
      <span className="flex size-16 items-center justify-center rounded-full bg-success text-success-foreground">
        <svg aria-hidden viewBox="0 0 24 24" className="size-8" fill="none">
          <path
            d="m5 12.5 4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-3xl font-medium tracking-tight outline-none"
      >
        Аккаунт создан
      </h1>
      <p className="text-muted">
        Вы зарегистрированы как
        <strong className="block font-semibold wrap-anywhere text-foreground">
          {email}
        </strong>
      </p>
      <Link href="/" className={buttonVariants({ size: 'lg' })}>
        На главную
      </Link>
    </div>
  );
}
