import { Button } from '../ui/Button';

/** Cancel / save row for the plan forms, with the failed-save message. */
export function FormActions({ pending, failed, onCancel, extra }: {
  pending: boolean;
  failed: boolean;
  onCancel: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="space-y-2 pt-2">
      {failed && <p role="alert" className="text-label text-danger">Not saved. Check your connection and try again.</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {extra && <div className="me-auto">{extra}</div>}
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending}>Save</Button>
      </div>
    </div>
  );
}
