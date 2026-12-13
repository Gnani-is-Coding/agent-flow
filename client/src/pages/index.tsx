import { useEffect } from "react";
import Router from "next/router";
import { ROUTES } from "@/lib/routes";
import { useAuth } from "@/store/authStore";
import { Spinner } from "@/components/Spinner";

export default function Home() {
  const user = useAuth((s) => s.user);
  const hydrated = useAuth((s) => s.hydrated);

  useEffect(() => {
    if (hydrated && user) void Router.replace(ROUTES.dashboard);
  }, [hydrated, user]);

  return <Spinner />;
}
