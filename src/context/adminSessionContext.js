import { createContext, useContext } from "react";

export const AdminSessionContext = createContext(null);

export function useAdminSession() {
  const contextValue = useContext(AdminSessionContext);

  if (!contextValue) {
    throw new Error("useAdminSession must be used inside AdminRouteGuard");
  }

  return contextValue;
}
