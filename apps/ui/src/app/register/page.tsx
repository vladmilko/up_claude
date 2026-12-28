import type { Metadata } from 'next';
import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Регистрация',
  description: 'Создание аккаунта по email и паролю',
};

// Декоративное расписание: это не данные из API.
const AGENDA = [
  {
    time: '09:30',
    title: 'Планёрка команды',
    length: '15 мин',
    offset: 'ml-0',
  },
  {
    time: '11:00',
    title: 'Демо для клиента',
    length: '45 мин',
    offset: 'ml-10',
  },
  { time: '14:30', title: 'Разбор макетов', length: '30 мин', offset: 'ml-4' },
];

export default function RegisterPage() {
  return (
    <main className="grid flex-1 lg:grid-cols-[1.1fr_1fr]">
      <aside
        aria-hidden
        className="agenda-panel relative hidden flex-col justify-between gap-12 overflow-hidden p-12 lg:flex xl:p-16"
      >
        <p className="font-display text-sm tracking-[0.3em] uppercase opacity-70">
          Встречи
        </p>

        <p className="font-display max-w-lg text-4xl leading-tight font-light xl:text-5xl">
          Весь день —<br />
          <span className="font-medium text-[var(--agenda-mark)]">
            перед глазами
          </span>
        </p>

        <ol className="flex max-w-md flex-col gap-3">
          {AGENDA.map((item, index) => (
            <li
              key={item.time}
              className={`rise flex items-center gap-5 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 backdrop-blur-sm ${item.offset}`}
              style={{ animationDelay: `${200 + index * 140}ms` }}
            >
              <span className="font-display text-lg text-[var(--agenda-mark)] tabular-nums">
                {item.time}
              </span>
              <span className="flex-1">{item.title}</span>
              <span className="text-sm opacity-60">{item.length}</span>
            </li>
          ))}
        </ol>
      </aside>

      <section className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <RegisterForm />
        </div>
      </section>
    </main>
  );
}
