import { CheckoutView } from "@/components/menu/checkout/checkout-view";

export const metadata = { title: "Finalizar pedido" };

export default async function CheckoutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <CheckoutView slug={decodeURIComponent(slug)} />;
}
