'use client';

import { useState, useCallback } from 'react';
import { registerAction } from '@/app/actions/register';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import Image from 'next/image';
import Link from 'next/link';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/legal';
import { documentError, isValidEmail, passwordError, phoneError } from '@/lib/validation';

function EyeIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
    </svg>
  );
}

interface AddressData {
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  complemento?: string;
  erro?: string;
}

export default function RegisterPage() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Step 1 — Credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Step 2 — Address
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [noNumber, setNoNumber] = useState(false);
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [showManualCep, setShowManualCep] = useState(false);

  // Step 3 — Store
  const [storeName, setStoreName] = useState('');
  const [documentType, setDocumentType] = useState<'cnpj' | 'cpf'>('cnpj');
  const [document, setDocument] = useState('');
  const [phone, setPhone] = useState('');
  // OC-19: aceite obrigatorio dos termos e da privacidade.
  const [termsAccepted, setTermsAccepted] = useState(false);

  const lookupCep = useCallback(async (cepValue: string) => {
    const digits = cepValue.replace(/\D/g, '');
    if (digits.length !== 8) return;
    setCepLoading(true);
    setCepError(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data: AddressData = await res.json();
      if (data.erro) {
        setCepError('CEP não encontrado');
      } else {
        setStreet(data.logradouro || '');
        setNeighborhood(data.bairro || '');
        setCity(data.localidade || '');
        setState(data.uf || '');
        setComplement(data.complemento || '');
      }
    } catch {
      setCepError('Erro ao buscar CEP');
    } finally {
      setCepLoading(false);
    }
  }, []);

  function validateStep1(): boolean {
    setError(null);
    if (!email) { setError('Informe seu email'); return false; }
    if (!isValidEmail(email)) { setError('Informe um e-mail válido (ex.: voce@empresa.com.br)'); return false; }
    const weak = passwordError(password);
    if (weak) { setError(weak); return false; }
    if (password !== confirmPassword) { setError('As senhas não conferem'); return false; }
    return true;
  }

  function validateStep2(): boolean {
    setError(null);
    if (!street) { setError('Informe o logradouro'); return false; }
    if (!number && !noNumber) { setError('Informe o número'); return false; }
    if (!neighborhood) { setError('Informe o bairro'); return false; }
    if (!city) { setError('Informe a cidade'); return false; }
    if (!state) { setError('Informe o estado'); return false; }
    return true;
  }

  function validateStep3(): boolean {
    setError(null);
    if (!storeName) { setError('Informe o nome da loja'); return false; }
    const docError = documentError(document);
    if (docError) { setError(docError); return false; }
    const telError = phoneError(phone);
    if (telError) { setError(telError); return false; }
    if (!termsAccepted) {
      setError('Para concluir, aceite os Termos de Uso e a Política de Privacidade');
      return false;
    }
    return true;
  }

  async function handleSubmit() {
    setError(null);
    setLoading(true);
    const result = await registerAction({
      email,
      password,
      name: storeName,
      document,
      phone,
      cep: cep.replace(/\D/g, ''),
      street,
      number: noNumber ? 'S/N' : number,
      complement,
      neighborhood,
      city,
      state,
      termsAccepted,
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
    });
    if (result?.error) {
      setError(result.error);
      setLoading(false);
      return;
    }
    setSuccess(true);
    setLoading(false);
  }

  function formatCep(value: string) {
    const digits = value.replace(/\D/g, '').substring(0, 8);
    if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    return digits;
  }

  function formatDocument(value: string) {
    const digits = value.replace(/\D/g, '');
    if (documentType === 'cnpj') {
      const d = digits.substring(0, 14);
      return d.replace(/^(\d{2})(\d)/, '$1.$2')
        .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d)/, '.$1/$2')
        .replace(/(\d{4})(\d)/, '$1-$2');
    }
    return digits.substring(0, 11).replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }

  function formatPhone(value: string) {
    const digits = value.replace(/\D/g, '').substring(0, 11);
    if (digits.length > 7) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    if (digits.length > 2) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return digits;
  }

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F5F5] p-4">
        <Card className="w-full max-w-sm border-0 shadow-card">
          <CardHeader className="items-center pt-8">
            <div className="mb-2 flex items-center justify-center">
              <Image src="/img/Logo Appetito.png" alt="Appetito" width={180} height={80} className="object-contain w-auto h-auto" priority />
            </div>
            <div className="mt-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-600">
              <CheckIcon />
            </div>
            <h2 className="mt-4 text-xl font-bold text-text-primary">Confirme seu e-mail</h2>
            <p className="text-sm text-text-secondary text-center">Enviamos um link de confirmação para {email}. Depois de confirmar, entre com seu e-mail e senha para concluir a criação do restaurante.</p>
            <Link href="/admin/login" className="mt-4 text-sm font-bold text-[#DA291C]">Ir para o login</Link>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F5F5] p-4">
      <Card className="w-full max-w-md border-0 shadow-card">
        <CardHeader className="items-center pb-0 pt-8">
          <div className="mb-2 flex items-center justify-center">
            <Image
              src="/img/Logo Appetito.png"
              alt="Appetito"
              width={160}
              height={70}
              className="object-contain w-auto h-auto"
              priority
            />
          </div>

          {/* Step indicator */}
          <div className="mt-4 flex items-center gap-2">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-colors ${step === s ? 'bg-[#FFC72E] text-[#202020]' : step > s ? 'bg-green-500 text-white' : 'bg-[#E0E0E0] text-[#999999]'}`}>
                  {step > s ? <CheckIcon /> : s}
                </div>
                {s < 3 && <div className={`h-0.5 w-8 transition-colors ${step > s ? 'bg-green-500' : 'bg-[#E0E0E0]'}`} />}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm font-medium text-[#999999]">
            {step === 1 ? 'Passo 1 de 3 — Criação de senha' : step === 2 ? 'Passo 2 de 3 — Endereço da loja' : 'Passo 3 de 3 — Dados da loja'}
          </p>
        </CardHeader>

        <CardContent className="px-8 pb-4 pt-6">
          {error && (
            <div className="mb-4 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Step 1 — Credentials */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="email">Email</label>
                <Input id="email" type="email" autoComplete="email" placeholder="seu@email.com" required
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="password">Senha</label>
                <div className="relative">
                  <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    className="pr-10 border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" placeholder="Mínimo 8 caracteres, com letras e números" />
                  <button type="button" onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#999999] hover:text-[#202020] transition-colors"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="confirmPassword">Confirme sua senha</label>
                <div className="relative">
                  <Input id="confirmPassword" type={showConfirm ? 'text' : 'password'} autoComplete="new-password" required
                    value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pr-10 border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" placeholder="Repita a senha" />
                  <button type="button" onClick={() => setShowConfirm((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#999999] hover:text-[#202020] transition-colors"
                    aria-label={showConfirm ? 'Ocultar senha' : 'Mostrar senha'}>
                    {showConfirm ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
              </div>
              <Button variant="primary" type="button" className="w-full h-11 text-base font-bold bg-[#FFC72E] text-[#202020] hover:bg-[#E5B329] active:bg-[#CC9F24] shadow-button-primary"
                onClick={() => { if (validateStep1()) setStep(2); }}>
                Continuar
              </Button>
            </div>
          )}

          {/* Step 2 — Address */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="cep">CEP</label>
                <div className="relative">
                  <Input id="cep" type="text" required
                    value={formatCep(cep)} onChange={(e) => {
                      const val = e.target.value;
                      setCep(val);
                      if (val.replace(/\D/g, '').length === 8) lookupCep(val);
                    }}
                    className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11"
                    placeholder="00000-000" maxLength={9} />
                  {cepLoading && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#FFC72E] border-t-transparent" />
                    </div>
                  )}
                </div>
                {cepError && <p className="text-xs text-red-600 font-medium">{cepError}</p>}
                <button type="button" onClick={() => setShowManualCep((p) => !p)}
                  className="text-xs text-[#DA291C] hover:underline font-medium">
                  {showManualCep ? 'Buscar por CEP' : 'Não sei meu CEP'}
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="street">Logradouro</label>
                <Input id="street" type="text" required value={street} onChange={(e) => setStreet(e.target.value)}
                  className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" />
              </div>

              <div className="flex gap-3">
                <div className="flex-1 space-y-2">
                  <label className="text-sm font-semibold text-[#202020]" htmlFor="number">Número</label>
                  <Input id="number" type="text" value={number} onChange={(e) => setNumber(e.target.value)}
                    disabled={noNumber}
                    className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-[#202020]">Sem nº</label>
                  <div className="flex h-11 items-center">
                    <input type="checkbox" id="noNumber" checked={noNumber} onChange={(e) => setNoNumber(e.target.checked)}
                      className="h-5 w-5 rounded border-[#D1D1D1] text-[#DA291C] focus:ring-[#DA291C]/30" />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="complement">Complemento</label>
                <Input id="complement" type="text" value={complement} onChange={(e) => setComplement(e.target.value)}
                  className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="neighborhood">Bairro</label>
                <Input id="neighborhood" type="text" required value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)}
                  className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" />
              </div>

              <div className="flex gap-3">
                <div className="flex-[2] space-y-2">
                  <label className="text-sm font-semibold text-[#202020]" htmlFor="city">Cidade</label>
                  <Input id="city" type="text" required value={city} onChange={(e) => setCity(e.target.value)}
                    className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" />
                </div>
                <div className="flex-1 space-y-2">
                  <label className="text-sm font-semibold text-[#202020]" htmlFor="state">Estado</label>
                  <Input id="state" type="text" required value={state} onChange={(e) => setState(e.target.value)}
                    className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11" maxLength={2} />
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="secondary" type="button" className="flex-1 h-11"
                  onClick={() => setStep(1)}>
                  Voltar
                </Button>
                <Button variant="primary" type="button" className="flex-1 h-11 text-base font-bold bg-[#FFC72E] text-[#202020] hover:bg-[#E5B329]"
                  onClick={() => { if (validateStep2()) setStep(3); }}>
                  Continuar
                </Button>
              </div>
            </div>
          )}

          {/* Step 3 — Store */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="storeName">Nome da Loja</label>
                <Input id="storeName" type="text" required value={storeName} onChange={(e) => setStoreName(e.target.value)}
                  className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11"
                  placeholder="Ex: Burguer da Praça" />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]">Tipo de documento</label>
                <div className="flex gap-2">
                  <button type="button"
                    onClick={() => setDocumentType('cnpj')}
                    className={`flex-1 rounded-radius-sm border py-2.5 text-sm font-semibold transition-all ${documentType === 'cnpj' ? 'bg-[#FFC72E] text-[#202020] border-[#FFC72E]' : 'bg-white text-[#666666] border-[#D1D1D1] hover:border-[#FFC72E]'}`}>
                    CNPJ
                  </button>
                  <button type="button"
                    onClick={() => setDocumentType('cpf')}
                    className={`flex-1 rounded-radius-sm border py-2.5 text-sm font-semibold transition-all ${documentType === 'cpf' ? 'bg-[#FFC72E] text-[#202020] border-[#FFC72E]' : 'bg-white text-[#666666] border-[#D1D1D1] hover:border-[#FFC72E]'}`}>
                    CPF
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="document">
                  {documentType === 'cnpj' ? 'CNPJ' : 'CPF'}
                </label>
                <Input id="document" type="text" value={formatDocument(document)} onChange={(e) => setDocument(e.target.value)}
                  className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11"
                  placeholder={documentType === 'cnpj' ? '00.000.000/0000-00' : '000.000.000-00'} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-[#202020]" htmlFor="phone">WhatsApp</label>
                <Input id="phone" type="tel" value={formatPhone(phone)} onChange={(e) => setPhone(e.target.value)}
                  className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11"
                  placeholder="(11) 99999-9999" />
              </div>

              {/* OC-19: aceite obrigatorio; links em nova aba para nao
                  perder o formulario preenchido. */}
              <div className="flex items-start gap-3 rounded-md border border-[#E8E8E8] bg-[#FAFAFA] px-4 py-3">
                <input
                  type="checkbox"
                  id="termsAccepted"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#D1D1D1] text-[#DA291C] focus:ring-[#DA291C]/30"
                />
                <label htmlFor="termsAccepted" className="text-sm leading-relaxed text-[#202020]">
                  Li e aceito os{' '}
                  <Link href="/termos" target="_blank" rel="noopener noreferrer"
                    className="font-semibold text-[#DA291C] hover:underline">
                    Termos de Uso
                  </Link>{' '}
                  (versão {TERMS_VERSION}) e a{' '}
                  <Link href="/privacidade" target="_blank" rel="noopener noreferrer"
                    className="font-semibold text-[#DA291C] hover:underline">
                    Política de Privacidade
                  </Link>{' '}
                  (versão {PRIVACY_VERSION}) do Appetito.
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="secondary" type="button" className="flex-1 h-11"
                  onClick={() => setStep(2)}>
                  Voltar
                </Button>
                <Button variant="primary" type="button"
                  isLoading={loading}
                  className="flex-1 h-11 text-base font-bold bg-[#FFC72E] text-[#202020] hover:bg-[#E5B329]"
                  onClick={() => { if (validateStep3()) handleSubmit(); }}>
                  Criar Conta Grátis
                </Button>
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex justify-center border-t border-[#E8E8E8] pt-6 pb-8">
          {step === 1 ? (
            <p className="text-xs text-[#999999]">
              Já tem conta?{' '}
              <Link href="/admin/login" className="text-[#DA291C] hover:underline font-medium">Faça login</Link>
            </p>
          ) : (
            <p className="text-xs text-[#999999]">
              &copy; {new Date().getFullYear()} Appetito. Todos os direitos reservados.
            </p>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
