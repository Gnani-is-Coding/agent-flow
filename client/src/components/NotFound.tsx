import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import { MessageScreen } from "./MessageScreen";

interface NotFoundProps {
  title?: string;
  message?: string;
}

export function NotFound({
  title = "Page not found",
  message = "This page doesn't exist or may have been moved.",
}: NotFoundProps) {
  return (
    <MessageScreen eyebrow="404" title={title} message={message}>
      <Link
        href={ROUTES.dashboard}
        className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Back to dashboard
      </Link>
    </MessageScreen>
  );
}
