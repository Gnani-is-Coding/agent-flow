import { Button } from "./Button";
import { FormError } from "./FormError";

interface NewWorkflowButtonProps {
  loading: boolean;
  error: string | null;
  onClick: () => void;
}

export function NewWorkflowButton({ loading, error, onClick }: NewWorkflowButtonProps) {
  return (
    <div className="inline-flex flex-col gap-2">
      <Button type="button" loading={loading} onClick={onClick}>
        {loading ? "Creating…" : "New workflow"}
      </Button>
      <FormError message={error} />
    </div>
  );
}
