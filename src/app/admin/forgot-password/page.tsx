'use client';

import { useState } from 'react';
import { forgotPasswordAction } from '@/app/actions/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import Image from 'next/image';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(formData: FormData) {
    setError(null);
    const result = await forgotPasswordAction(formData);
    if (result?.error) {
      setError(result.error);
    } else if (result?.success) {
      setSent(true);
    }
  }

  if (sent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F5F5] p-4">
        <Card className="w-full max-w-sm border-0 shadow-card">
          <CardHeader className="items-center pb-2 pt-8">
            <div className="mb-2 flex items-center justify-center">
              <Image
                src="/img/Logo Appetito.png"
                alt="Appetito"
                width={180}
                height={80}
                className="object-contain w-auto h-auto"
                priority
              />
            </div>
            <CardTitle className="text-center text-xl text-[#202020]">Email enviado!</CardTitle>
            <CardDescription className="text-center font-medium text-[#666666]">
              Verifique sua caixa de entrada e siga as instruções para redefinir sua senha.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-8 pb-6">
            <Link href="/admin/login">
              <Button
                variant="primary"
                className="w-full h-11 text-base font-bold bg-[#FFC72E] text-[#202020] hover:bg-[#E5B329]"
              >
                Voltar ao login
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F5F5] p-4">
      <Card className="w-full max-w-sm border-0 shadow-card">
        <CardHeader className="items-center pb-2 pt-8">
          <div className="mb-2 flex items-center justify-center">
            <Image
              src="/img/Logo Appetito.png"
              alt="Appetito"
              width={180}
              height={80}
              className="object-contain w-auto h-auto"
              priority
            />
          </div>
          <CardDescription className="text-center font-medium text-[#666666]">
            Digite seu email para receber o link de recuperação
          </CardDescription>
        </CardHeader>
        <CardContent className="px-8 pb-6">
          <form action={handleSubmit} className="space-y-6">
            {error && (
              <div className="rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-[#202020]" htmlFor="email">
                Email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="border-[#D1D1D1] focus-visible:ring-[#DA291C]/30 focus-visible:border-[#DA291C] h-11"
              />
            </div>
            <Button
              variant="primary"
              type="submit"
              className="w-full h-11 text-base font-bold bg-[#FFC72E] text-[#202020] hover:bg-[#E5B329] active:bg-[#CC9F24] shadow-button-primary"
            >
              Enviar link de recuperação
            </Button>
          </form>
          <div className="mt-4 text-center">
            <Link href="/admin/login" className="text-sm text-[#DA291C] hover:underline font-medium">
              Voltar ao login
            </Link>
          </div>
        </CardContent>
        <CardFooter className="flex justify-center border-t border-[#E8E8E8] pt-6 pb-8">
          <p className="text-xs text-[#999999]">
            &copy; {new Date().getFullYear()} Appetito. Todos os direitos reservados.
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
