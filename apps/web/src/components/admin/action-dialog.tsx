"use client";

import { useId, useState, type ReactNode } from "react";

import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "~/components/common/responsive-dialog";
import { Button } from "~/components/ui/button";

const REASON_MIN = 5;
const REASON_MAX = 500;

/**
 * The one way an admin action starts: what will happen, a written reason, and
 * a button that names the action. A refusal from the server shows in place,
 * with the reason kept.
 */
export function ActionDialog({
  trigger,
  title,
  description,
  confirmLabel,
  ready = true,
  children,
  onOpen,
  onConfirm,
}: {
  trigger: { label: string; variant?: "outline" | "ghost" };
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** False while a field of the action's own is not filled in. */
  ready?: boolean;
  children?: ReactNode;
  onOpen?: () => void;
  onConfirm: (reason: string) => Promise<unknown>;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const written = reason.trim().length >= REASON_MIN;

  function change(next: boolean) {
    if (pending) {
      return;
    }
    if (next) {
      setReason("");
      setError(null);
      onOpen?.();
    }
    setOpen(next);
  }

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      setOpen(false);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "That did not go through",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        variant={trigger.variant ?? "outline"}
        size="sm"
        className="text-meta shadow-none"
        onClick={() => change(true)}
      >
        {trigger.label}
      </Button>
      <ResponsiveDialog open={open} onOpenChange={change}>
        <ResponsiveDialogContent
          showCloseButton={false}
          className="shadow-none"
        >
          <form
            className="contents"
            onSubmit={(event) => {
              event.preventDefault();
              if (written && ready && !pending) {
                void confirm();
              }
            }}
          >
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                {description}
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            {children}
            <div>
              <label htmlFor={id} className="text-meta font-semibold">
                Reason
              </label>
              <textarea
                id={id}
                value={reason}
                maxLength={REASON_MAX}
                rows={3}
                required
                aria-describedby={`${id}-hint`}
                onChange={(event) => setReason(event.target.value)}
                className="border-input text-body focus-visible:border-ring focus-visible:ring-ring/50 mt-1.5 block w-full resize-y rounded-md border bg-transparent px-3 py-2 outline-none focus-visible:ring-[3px]"
              />
              <p
                id={`${id}-hint`}
                className="text-eyebrow text-muted-foreground mt-1"
              >
                Kept in the audit log with your name. At least {REASON_MIN}{" "}
                characters.
              </p>
            </div>
            {error ? (
              <p role="alert" className="text-meta font-semibold">
                {error}
              </p>
            ) : null}
            <ResponsiveDialogFooter>
              <Button
                type="button"
                variant="outline"
                className="shadow-none"
                disabled={pending}
                onClick={() => change(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!written || !ready}
                pending={pending}
                pendingLabel={confirmLabel}
              >
                {confirmLabel}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
