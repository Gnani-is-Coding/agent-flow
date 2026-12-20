import { useEffect, type ReactNode } from "react";
import type { ApiSuccess, User } from "@agentflow/shared";
import { Button } from "@/components/Button";
import { FormError } from "@/components/FormError";
import { useApi } from "@/hooks/useApi";
import { SettingsSection, SkeletonLines } from "./SettingsSection";


function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="w-32 shrink-0 text-sm text-neutral-500 dark:text-neutral-400">{label}</dt>
      <dd className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{value}</dd>
    </div>
  );
}

export function ProfileSection() {
  const { data, error, request } = useApi<ApiSuccess<{ user: User }>>("/auth/me", "get");

  useEffect(() => {
    void request();
  }, [request]);

  let body: ReactNode;
  if (error) {
    body = (
      <div className="inline-flex flex-col gap-3">
        <FormError message={error} />
        <Button type="button" onClick={() => void request()}>
          Try again
        </Button>
      </div>
    );
  } else if (!data) {
    body = <SkeletonLines count={3} />;
  } else {
    const { user } = data.data;
    body = (
      <dl className="flex flex-col gap-3">
        <Field label="Name" value={user.name} />
        <Field label="Email" value={user.email} />
        <Field label="Role" value={user.role.toLowerCase()} />
        <Field label="Member since" value={new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })} />
      </dl>
    );
  }

  return <SettingsSection title="Profile">{body}</SettingsSection>;
}
