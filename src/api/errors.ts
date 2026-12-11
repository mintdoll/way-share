export async function getApiErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  let serverMessage: string | undefined;

  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "message" in body) {
      const message = body.message;
      if (Array.isArray(message)) {
        serverMessage = message
          .filter((item): item is string => typeof item === "string")
          .join(", ");
      } else if (typeof message === "string") {
        serverMessage = message;
      }
    }
  } catch {
    serverMessage = undefined;
  }

  if (response.status === 401) {
    if (serverMessage && !/token|jwt|авторизац|сессия/i.test(serverMessage)) {
      return serverMessage;
    }
    return "Сессия завершилась. Войдите в аккаунт и повторите действие.";
  }
  if (response.status === 403) {
    if (
      serverMessage &&
      !/csrf|origin|token|токен|недопустим|forbidden/i.test(serverMessage)
    ) {
      return serverMessage;
    }
    return "Нет доступа к этому действию или сессия устарела. Войдите снова.";
  }
  if (response.status === 404) {
    return "Не удалось найти запрошенные данные. Возможно, они были удалены.";
  }
  if (response.status === 409) {
    return (
      serverMessage ??
      "Такие данные уже используются. Проверьте введённую информацию."
    );
  }
  if (response.status === 413) {
    return "Файл слишком большой. Выберите файл меньшего размера.";
  }
  if (response.status === 429) {
    return "Слишком много запросов. Подождите немного и попробуйте снова.";
  }
  if (response.status >= 500) {
    return "На сервере произошла ошибка. Попробуйте ещё раз позже.";
  }
  if (serverMessage) {
    return serverMessage;
  }

  return fallback;
}

export function getUserErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) {
    return "Не удаётся связаться с сервером. Проверьте подключение и попробуйте снова.";
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
