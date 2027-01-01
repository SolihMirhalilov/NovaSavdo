/** Readable text (Russian source, passed through tr) for errors of db/seller-signup.sql. */
export function applicationError(message: string): string {
  if (message.includes("not_signed_in")) return "Сначала войдите в аккаунт.";
  if (message.includes("already_seller")) return "Этот аккаунт уже привязан к магазину.";
  if (message.includes("invalid_shop_name")) return "Название магазина: от 2 до 60 символов.";
  if (message.includes("invalid_contact_name")) return "Имя: от 2 до 60 символов.";
  if (message.includes("invalid_phone")) return "Проверьте номер телефона.";
  if (message.includes("invalid_instagram")) return "Проверьте Instagram: только латиница, цифры, точка и _.";
  if (message.includes("invalid_telegram")) return "Проверьте Telegram: от 3 до 32 латинских букв, цифр или _.";
  if (message.includes("need_social")) return "Укажите Instagram или Telegram магазина.";
  if (message.includes("invalid_description")) return "Описание: не больше 1000 символов.";
  if (message.includes("invalid_comment")) return "Комментарий: не больше 500 символов.";
  if (message.includes("too_many")) return "Слишком много заявок за день. Попробуйте завтра.";
  if (message.includes("busy")) return "Сейчас открывается много магазинов. Попробуйте через час.";
  if (message.includes("invalid_commission")) return "Комиссия должна быть от 0 до 100%.";
  if (message.includes("not_found")) return "Заявка не найдена или уже одобрена.";
  if (message.includes("forbidden")) return "Нет доступа.";
  return message;
}

/** What a shop still needs on its profile before buyers see a full shop page. */
export function missingProfile(s: { logo: string | null; description: string | null; instagram: string | null; tg_channel: string | null }): string[] {
  const out: string[] = [];
  if (!s.logo) out.push("логотип");
  if (!s.description) out.push("описание");
  if (!s.instagram && !s.tg_channel) out.push("Instagram или Telegram-канал");
  return out;
}
