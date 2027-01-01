"use client";

import { useClerk } from "@clerk/nextjs";
import { useState } from "react";

import { AuthScreen } from "~/components/auth/auth-screen";
import { useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";

/** What a Suspended player meets in place of the web App (ADR-0130). */
export function SuspendedScreen() {
  const m = useMessages();
  const { signOut } = useClerk();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <AuthScreen brand title={m.auth.suspended.title}>
      <div className="space-y-6">
        <p className="text-body text-muted-foreground">
          {m.auth.suspended.body}
        </p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          pending={signingOut}
          onClick={() => {
            setSigningOut(true);
            signOut({ redirectUrl: "/login" }).catch(() =>
              setSigningOut(false),
            );
          }}
        >
          {m.common.signOut}
        </Button>
      </div>
    </AuthScreen>
  );
}
