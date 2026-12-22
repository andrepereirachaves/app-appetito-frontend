/**
 * Validações compartilhadas entre tela e servidor do painel.
 *
 * BDD 22/12/2026: e-mail inválido avançava no cadastro, senha fraca
 * (12345678/password) era aceita e documento/WhatsApp "123" passavam.
 * As mesmas regras rodam na tela (feedback imediato) e nas server
 * actions (não confiar só no navegador). O núcleo continua sendo a
 * autoridade final; aqui é a primeira barreira honesta.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string): boolean {
  const email = (value || '').trim();
  return email.length <= 254 && EMAIL_RE.test(email);
}

/** Senhas comuns recusadas mesmo com 8+ caracteres. */
const COMMON_PASSWORDS = new Set([
  '12345678', '123456789', '1234567890', 'password', 'password1',
  'senha123', 'qwerty123', 'abc12345', '11111111', '00000000',
  '87654321', 'iloveyou', 'admin123', 'appetito', 'restaurante',
  '12341234', 'abcd1234', 'mudar123', 'trocar123',
]);

/**
 * Regra de senha do cadastro/redefinição: mínimo 8 caracteres, com
 * letra e número, sem ser senha comum nem sequência/repetição óbvia.
 * Retorna a mensagem de erro em pt-BR ou null se estiver válida.
 */
export function passwordError(password: string): string | null {
  const value = password || '';
  if (value.length < 8) return 'A senha deve ter no mínimo 8 caracteres';
  if (COMMON_PASSWORDS.has(value.toLowerCase())) {
    return 'Essa senha é muito comum. Escolha uma senha menos previsível, com letras e números.';
  }
  if (!/[a-zA-ZÀ-ÿ]/.test(value) || !/\d/.test(value)) {
    return 'A senha deve misturar letras e números (mínimo 8 caracteres).';
  }
  if (/^(.)\1+$/.test(value)) {
    return 'A senha não pode ser o mesmo caractere repetido.';
  }
  return null;
}

function digitsOnly(value: string): string {
  return (value || '').replace(/\D/g, '');
}

export function isValidCpf(value: string): boolean {
  const cpf = digitsOnly(value);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const check = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(cpf[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return (rest === 10 ? 0 : rest) === Number(cpf[length]);
  };
  return check(9) && check(10);
}

export function isValidCnpj(value: string): boolean {
  const cnpj = digitsOnly(value);
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;
  const check = (length: number) => {
    const weights = length === 12
      ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
      : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((acc, w, i) => acc + Number(cnpj[i]) * w, 0);
    const rest = sum % 11;
    return (rest < 2 ? 0 : 11 - rest) === Number(cnpj[length]);
  };
  return check(12) && check(13);
}

/** Documento da loja: CPF (11 dígitos) ou CNPJ (14), com dígito verificador. */
export function documentError(value: string): string | null {
  const digits = digitsOnly(value);
  if (!digits) return 'Informe o CNPJ ou CPF da loja';
  if (digits.length === 11) return isValidCpf(digits) ? null : 'CPF inválido. Confira os números digitados.';
  if (digits.length === 14) return isValidCnpj(digits) ? null : 'CNPJ inválido. Confira os números digitados.';
  return 'Documento inválido: informe um CPF (11 dígitos) ou CNPJ (14 dígitos) completo.';
}

/** Telefone/WhatsApp brasileiro: DDD válido + 8 ou 9 dígitos (celular começa com 9). */
export function phoneError(value: string): string | null {
  let digits = digitsOnly(value);
  if (digits.startsWith('55') && digits.length > 11) digits = digits.slice(2);
  if (!digits) return 'Informe o WhatsApp da loja';
  if (digits.length !== 10 && digits.length !== 11) {
    return 'Telefone inválido: informe DDD + número (ex.: (98) 99999-9999).';
  }
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99 || ddd % 10 === 0) return 'DDD inválido. Confira o telefone digitado.';
  if (digits.length === 11 && digits[2] !== '9') {
    return 'Celular inválido: o número de 9 dígitos deve começar com 9.';
  }
  return null;
}

export function isValidPhone(value: string): boolean {
  return phoneError(value) === null;
}
