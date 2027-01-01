"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { RouterOutputs } from "~/trpc/react";

type Admin = RouterOutputs["admin"]["me"];

const AdminContext = createContext<Admin | null>(null);

export function AdminProvider({
  admin,
  children,
}: {
  admin: Admin;
  children: ReactNode;
}) {
  return (
    <AdminContext.Provider value={admin}>{children}</AdminContext.Provider>
  );
}

export function useAdmin() {
  const admin = useContext(AdminContext);
  if (!admin) {
    throw new Error("useAdmin needs an AdminProvider");
  }
  return admin;
}

/** Only hides what Support cannot do. The API is what refuses it. */
export const useCanAct = () => useAdmin().role === "system";
