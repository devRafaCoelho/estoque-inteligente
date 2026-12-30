/** Erro de negócio das notificações. A mensagem é exibida ao usuário. */
export abstract class NotificationsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotificationNotFoundError extends NotificationsError {
  constructor() {
    super('Notificação não encontrada');
  }
}

export class RecipientNotFoundError extends NotificationsError {
  constructor() {
    super('Preferências não encontradas');
  }
}

export class InvalidNotificationCursorError extends NotificationsError {
  constructor() {
    super('Cursor inválido');
  }
}
