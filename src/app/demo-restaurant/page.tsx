import { redirect } from 'next/navigation';

export default function DemoRestaurantPage() {
  const cardapioBaseUrl = process.env.NEXT_PUBLIC_CARDAPIO_FRONTEND_URL || 'http://localhost:3002';
  redirect(`${cardapioBaseUrl.replace(/\/$/, '')}/teste-burger`);
}
