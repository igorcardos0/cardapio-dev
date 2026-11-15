"use client";

import { useParams } from "next/navigation";
import { RestaurantDetail } from "@/components/admin/restaurant-detail";

export default function AdminRestaurantPage() {
  const params = useParams<{ id: string }>();
  return <RestaurantDetail id={params.id} />;
}
