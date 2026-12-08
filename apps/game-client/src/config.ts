/** URL do servidor Colyseus/API. Em produção é a própria origem. */
export const SERVER_URL: string =
  (import.meta.env.VITE_SERVER_URL as string | undefined) ||
  (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:2567` : location.origin);

export const IS_DEV = import.meta.env.DEV;
