import { useEffect, useState } from "react";

import {
  ADMIN_SESSION_INVALID_EVENT,
  getStoredAdminSession,
} from "../services/adminSession";

export default function useOptionalAdminSession() {
  const [session, setSession] = useState(() => getStoredAdminSession());

  useEffect(() => {
    function syncSession() {
      setSession(getStoredAdminSession());
    }

    window.addEventListener(ADMIN_SESSION_INVALID_EVENT, syncSession);
    window.addEventListener("focus", syncSession);
    window.addEventListener("storage", syncSession);

    return () => {
      window.removeEventListener(ADMIN_SESSION_INVALID_EVENT, syncSession);
      window.removeEventListener("focus", syncSession);
      window.removeEventListener("storage", syncSession);
    };
  }, []);

  return {
    session,
    isAdmin: Boolean(session?.token),
    adminName: session?.adminName || "",
  };
}
