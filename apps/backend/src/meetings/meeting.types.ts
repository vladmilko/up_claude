/** Встреча в том виде, в каком её отдают команды и запросы: без владельца. */
export interface Meeting {
  id: string;
  title: string;
  description: string | null;
  startsAt: Date;
  endsAt: Date;
}
