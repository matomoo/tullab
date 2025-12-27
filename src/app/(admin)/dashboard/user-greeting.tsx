"use client";

import { useAuthStore } from "@/stores/authStore";
import { TwH3 } from "@components/ui2/typography/typography";

export default function UserGreeting() {
  const { currentUpdatedUser } = useAuthStore();

  return (
    <TwH3 text={`Ahlan Wa Sahlan, ${currentUpdatedUser?.full_name || "Mr Agen"}`} />
  );
}
