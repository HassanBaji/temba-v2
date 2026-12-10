"use client";

import type { MaidanHubAction } from "@repo/domain/maidan";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogTitle,
} from "~/components/common/responsive-dialog";
import { useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { CloseButton } from "~/components/ui/nav-icon-button";
import { pageGutterX } from "~/lib/page-layout";
import { cn } from "~/lib/utils";

import { MaidanActionList } from "./maidan-action-list";

/**
 * Where the bottom nav shows, the hub's actions wait behind one button pinned
 * over it (design 2b), and open in a sheet. The marked Maidan block stands
 * `--bottom-nav-mark-rise` over the nav's top edge, so the bar keeps that much
 * and 8 px more under the button, and sits under the nav so the block is drawn
 * over it.
 */
export function MaidanActionsBar({
  actions,
}: {
  actions: readonly MaidanHubAction[];
}) {
  const m = useMessages();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div
        data-slot="maidan-actions-bar"
        className="border-rule bg-paper fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] z-40 border-t pb-[calc(var(--bottom-nav-mark-rise)+8px)] pt-2.5 lg:hidden"
      >
        <div className={cn("max-w-content mx-auto w-full", pageGutterX)}>
          <Button
            type="button"
            size="lg"
            aria-haspopup="dialog"
            className="rounded-card text-body w-full gap-[9px] font-semibold"
            onClick={() => setOpen(true)}
          >
            <PlusIcon aria-hidden="true" className="size-[17px]" />
            {m.maidan.hub.actionsTitle}
          </Button>
        </div>
      </div>
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent
          aria-describedby={undefined}
          showCloseButton={false}
          className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[460px]"
        >
          <div className="flex items-center justify-between gap-3 px-[22px] pt-3">
            <ResponsiveDialogTitle className="font-expanded text-h2 min-w-0 text-start leading-[1.05] tracking-[-0.03em]">
              {m.maidan.hub.sheetTitle}
            </ResponsiveDialogTitle>
            <CloseButton variant="boxed" onClick={() => setOpen(false)} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[22px] pb-5 pt-4">
            <MaidanActionList
              actions={actions}
              onNavigate={() => setOpen(false)}
            />
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
