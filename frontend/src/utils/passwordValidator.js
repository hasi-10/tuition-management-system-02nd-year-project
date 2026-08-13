export const validatePassword = (password) => {
  const rules = {
    length: password.length >= 8 && password.length <= 20,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  };

  const isValid =
    rules.length &&
    rules.upper &&
    rules.lower &&
    rules.number &&
    rules.symbol;

  return { isValid, rules };
};