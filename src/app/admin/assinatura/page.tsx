import { redirect } from 'next/navigation';

export default function SubscriptionCheckoutReturn({ searchParams }: { searchParams: { checkout?: string } }) {
  const checkout = searchParams.checkout === 'cancelled' ? 'cancelled' : 'success';
  redirect(`/admin/settings/account/plans?checkout=${checkout}`);
}
