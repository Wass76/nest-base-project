export function i18n(
  key: string,
  args?: Record<string, any>,
): { message: string; i18nArgs?: Record<string, any> } {
  return args ? { message: key, i18nArgs: args } : { message: key };
}
