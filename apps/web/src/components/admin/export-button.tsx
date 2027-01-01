"use client";

import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { formatNumber } from "~/lib/admin/format";
import { api, type RouterInputs } from "~/trpc/react";

/** Downloads the table as filtered and sorted on screen, without phone numbers. */
export function ExportButton({
  input,
}: {
  input: RouterInputs["admin"]["exportCsv"];
}) {
  const exportCsv = api.admin.exportCsv.useMutation({
    onSuccess: ({ csv, rows, total }) => {
      // The byte order mark makes Excel read Arabic names as UTF-8.
      const url = URL.createObjectURL(
        new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `temba-${input.table}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      if (total > rows) {
        toast(
          `The file holds the first ${formatNumber(rows)} rows. Filter the table to export the rest.`,
        );
      }
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <Button
      variant="outline"
      size="sm"
      className="text-meta shadow-none"
      pending={exportCsv.isPending}
      pendingLabel="Exporting…"
      onClick={() => exportCsv.mutate(input)}
    >
      Export CSV
    </Button>
  );
}
