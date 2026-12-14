import { type Metadata } from "next";
import type { ReactNode } from "react";

import { OperatorGate } from "~/components/operator-gate";
import { getRequestMessages } from "~/lib/request-locale";

export async function generateMetadata(): Promise<Metadata> {
  const m = await getRequestMessages();
  return { title: m.challengeRequest.operator.title };
}

export default async function OperatorRequestsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const m = await getRequestMessages();
  return (
    <OperatorGate title={m.challengeRequest.operator.title}>
      {children}
    </OperatorGate>
  );
}
