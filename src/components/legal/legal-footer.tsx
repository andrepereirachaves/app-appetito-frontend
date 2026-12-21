import Link from 'next/link';

// OC-19: rodape com links legais, usado nas telas publicas. Alvos de
// toque com altura minima confortavel para celular e totem.
export function LegalFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={`px-4 py-6 text-center text-sm text-gray-500 ${className}`}>
      <nav
        aria-label="Documentos legais"
        className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2"
      >
        <Link href="/termos" className="inline-flex min-h-[44px] items-center hover:underline">
          Termos de Uso
        </Link>
        <Link href="/privacidade" className="inline-flex min-h-[44px] items-center hover:underline">
          Política de Privacidade
        </Link>
      </nav>
      <p className="mt-2">&copy; {new Date().getFullYear()} Appetito. Todos os direitos reservados.</p>
    </footer>
  );
}
