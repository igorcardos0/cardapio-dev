import { LandingView } from "@/components/menu/landing-view";

export default async function LandingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <LandingView slug={decodeURIComponent(slug)} />;
}
