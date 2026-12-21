import type { Metadata } from 'next';
import { LegalDocumentPage } from '@/components/legal/legal-document';
import { PRIVACY_DOCUMENT } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Política de Privacidade | Appetito',
  description: 'Como o Appetito trata dados pessoais de restaurantes e clientes.',
};

export default function PrivacidadePage() {
  return (
    <LegalDocumentPage document={PRIVACY_DOCUMENT} otherHref="/" otherLabel="Voltar ao início" />
  );
}
