const field = (error: unknown, name: string): string => {
  const value: unknown =
    typeof error === 'object' && error !== null
      ? Reflect.get(error, name)
      : undefined;
  return typeof value === 'string' ? value : '';
};

/** Código e mensagem de uma falha de plugin. */
export const pluginError = (error: unknown) => ({
  code: field(error, 'code'),
  message: field(error, 'message'),
});

export const ignore = () => {};
