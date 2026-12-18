import { redirect } from 'next/navigation';

export default async function SubscriptionCheckoutReturn({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const { checkout: checkoutStatus } = await searchParams;
  const checkout = checkoutStatus === 'cancelled' ? 'cancelled' : 'success';
  redirect(`/admin/settings/account/plans?checkout=${checkout}`);
}
