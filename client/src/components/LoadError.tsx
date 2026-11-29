import { Button } from "./Button";
import { MessageScreen } from "./MessageScreen";

interface LoadErrorProps {
  message: string;
  retrying?: boolean;
  onRetry: () => void;
}

export function LoadError({ message, retrying = false, onRetry }: LoadErrorProps) {
  return (
    <MessageScreen title="Couldn't load this workflow" message={message}>
      <Button type="button" loading={retrying} onClick={onRetry}>
        Try again
      </Button>
    </MessageScreen>
  );
}
