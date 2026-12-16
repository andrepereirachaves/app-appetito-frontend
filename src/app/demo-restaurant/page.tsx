import { redirect } from 'next/navigation';

export default function DemoRestaurantPage() {
  const cardapioBaseUrl = (process.env.NEXT_PUBLIC_CARDAPIO_FRONTEND_URL || '').trim();
  if (!cardapioBaseUrl) {
    redirect('/');
  }
  redirect(`${cardapioBaseUrl.replace(/\/$/, '')}/teste-burger`);
}
