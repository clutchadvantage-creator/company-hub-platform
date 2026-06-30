import { Outlet } from "react-router-dom";
import { useCompanyProfile } from "../hooks/useCompanyProfile";
import { buildOverlayGradient } from "../utils/companyTheme";
import GlobalInteractionEffects from "./GlobalInteractionEffects";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function AppLayout() {
  const { currentProfile } = useCompanyProfile();
  const hasBackgroundImage = Boolean(currentProfile.backgroundImageUrl);

  return (
    <>
      <GlobalInteractionEffects />

      <div
        style={{
          display: "flex",
          minHeight: "100vh",
          backgroundColor: currentProfile.backgroundColor,
          backgroundImage: hasBackgroundImage
            ? `${buildOverlayGradient(
                currentProfile.backgroundOverlayStartColor,
                currentProfile.backgroundOverlayEndColor,
              )}, url(${currentProfile.backgroundImageUrl})`
            : "none",
          backgroundSize: "cover",
          backgroundPosition: "center",
          color: currentProfile.textColor,
        }}
      >
        <Sidebar />

        <div style={{ flex: 1 }}>
          <Topbar />

          <main style={{ padding: "24px" }}>
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
