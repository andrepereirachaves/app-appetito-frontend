import type { Metadata } from 'next';
import { LegalDocumentPage } from '@/components/legal/legal-document';
import { TERMS_DOCUMENT } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Termos de Uso | Appetito',
  description: 'Termos de uso da plataforma Appetito para restaurantes.',
};

export default function TermosPage() {
  return (
    <LegalDocumentPage document={TERMS_DOCUMENT} otherHref="/" otherLabel="Voltar ao início" />
  );
}
