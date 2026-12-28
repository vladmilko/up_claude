'use client';

import {
  Alert,
  Button,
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
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import { login, type LoginState } from './actions';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INITIAL_STATE: LoginState = {};

function validateEmail(value: string) {
  return EMAIL_PATTERN.test(value.trim()) ? null : 'Введите корректный email';
}

// Правила регистрации при входе не проверяются: они могут меняться.
function validatePassword(value: string) {
  return value ? null : 'Введите пароль';
}

export function LoginForm() {
  // Next.js не размонтирует скрытые страницы: после выхода форма должна быть пустой.
  const { bfcacheId } = useRouter();
  return <LoginFields key={bfcacheId} />;
}

function LoginFields() {
  const [state, formAction, isPending] = useActionState(login, INITIAL_STATE);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  function handleEmailChange(value: string) {
    setEmail(value);
    setEmailError((error) => (error ? validateEmail(value) : null));
  }

  function handlePasswordChange(value: string) {
    setPassword(value);
    setPasswordError((error) => (error ? validatePassword(value) : null));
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

  return (
    <div className="rise flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Вход
        </h1>
        <p className="text-muted">Введите email и пароль от аккаунта.</p>
      </header>

      <Form
        // method: отправка до гидратации не должна класть пароль в адресную строку.
        method="post"
        className="flex flex-col gap-5"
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

        <TextField
          isRequired
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={handleEmailChange}
          isInvalid={Boolean(emailError)}
        >
          <Label>Email</Label>
          <InputGroup className="h-12">
            <InputGroup.Input ref={emailRef} placeholder="name@company.ru" />
          </InputGroup>
          <FieldError>{emailError}</FieldError>
        </TextField>

        <TextField
          isRequired
          name="password"
          type={isPasswordVisible ? 'text' : 'password'}
          autoComplete="current-password"
          value={password}
          onChange={handlePasswordChange}
          isInvalid={Boolean(passwordError)}
        >
          <Label>Пароль</Label>
          <InputGroup className="h-12">
            <InputGroup.Input ref={passwordRef} placeholder="Ваш пароль" />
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
          <FieldError>{passwordError}</FieldError>
        </TextField>

        <Button type="submit" size="lg" fullWidth isPending={isPending}>
          {isPending ? <Spinner color="current" size="sm" /> : null}
          {isPending ? 'Входим…' : 'Войти'}
        </Button>
      </Form>

      <p className="text-center text-muted">
        Нет аккаунта?{' '}
        <Link
          href="/register"
          className="font-medium text-foreground underline underline-offset-4"
        >
          Зарегистрироваться
        </Link>
      </p>
    </div>
  );
}
