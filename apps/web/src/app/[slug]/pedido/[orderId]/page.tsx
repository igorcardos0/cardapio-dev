import { OrderTracking } from "@/components/menu/order-tracking";

export const metadata = { title: "Acompanhe seu pedido" };

export default async function PedidoPage({ params }: { params: Promise<{ slug: string; orderId: string }> }) {
  const { slug, orderId } = await params;
  return <OrderTracking slug={decodeURIComponent(slug)} orderId={decodeURIComponent(orderId)} />;
}
