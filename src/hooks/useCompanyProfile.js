import { useContext } from "react";

import { CompanyProfileContext } from "../context/companyProfileStore";

export function useCompanyProfile() {
  const contextValue = useContext(CompanyProfileContext);

  if (!contextValue) {
    throw new Error(
      "useCompanyProfile must be used within CompanyProfileProvider",
    );
  }

  return contextValue;
}
