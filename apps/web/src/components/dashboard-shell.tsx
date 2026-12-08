"use client";

import { AppShell } from "~/components/layout/app-shell";

export function DashboardShell({
  children,
  title,
  eyebrow,
  barTitle,
  icon,
  description,
  action,
  width,
  hidePageHeader,
  hidePageTitle,
  hideMobileTopBar,
  isSubPage,
  hideNav,
}: {
  children: React.ReactNode;
  title?: string;
  /** A short line above the title, such as the Sport context's sport. */
  eyebrow?: React.ReactNode;
  /** Drawn in the small layout's top bar in place of the title text. */
  barTitle?: React.ReactNode;
  icon?: React.ReactNode;
  description?: string;
  action?: React.ReactNode;
  width?: "content" | "wide";
  hidePageHeader?: boolean;
  hidePageTitle?: boolean;
  hideMobileTopBar?: boolean;
  isSubPage?: boolean;
  hideNav?: boolean;
}) {
  return (
    <AppShell
      title={title}
      eyebrow={eyebrow}
      barTitle={barTitle}
      icon={icon}
      description={description}
      action={action}
      width={width}
      hidePageHeader={hidePageHeader}
      hideMobileTopBar={hideMobileTopBar}
      isSubPage={isSubPage}
      hideNav={hideNav}
    >
      {children}
    </AppShell>
  );
}
