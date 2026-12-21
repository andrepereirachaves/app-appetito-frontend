import Link from 'next/link';
import { LEGAL_UPDATED_AT, type LegalDocument } from '@/lib/legal';

// OC-19: pagina publica (sem login) de termos/privacidade, legivel em
// celular e em tela de totem: coluna unica, fonte grande o bastante e
// alvos de toque confortaveis nos links do rodape.
export function LegalDocumentPage({
  document,
  otherHref,
  otherLabel,
}: {
  document: LegalDocument;
  otherHref: string;
  otherLabel: string;
}) {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 sm:px-6">
      <article className="mx-auto w-full max-w-3xl rounded-2xl bg-white p-6 shadow-sm sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">Appetito</p>
        <h1 className="mt-2 text-3xl font-extrabold text-gray-900">{document.title}</h1>
        <p className="mt-2 text-sm text-gray-500">
          Versão {document.version} · Atualizado em {LEGAL_UPDATED_AT}
        </p>
        <p className="mt-6 leading-relaxed text-gray-700">{document.intro}</p>

        {document.sections.map((section) => (
          <section key={section.heading} className="mt-8">
            <h2 className="text-lg font-bold text-gray-900">{section.heading}</h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={index} className="mt-3 leading-relaxed text-gray-700">
                {paragraph}
              </p>
            ))}
          </section>
        ))}

        <nav
          aria-label="Documentos legais"
          className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-gray-200 pt-6 text-sm font-semibold"
        >
          <Link href="/termos" className="py-2 text-red-700 hover:underline">
            Termos de Uso
          </Link>
          <Link href="/privacidade" className="py-2 text-red-700 hover:underline">
            Política de Privacidade
          </Link>
          <Link href={otherHref} className="py-2 text-gray-600 hover:underline">
            {otherLabel}
          </Link>
        </nav>
      </article>
    </main>
  );
}
