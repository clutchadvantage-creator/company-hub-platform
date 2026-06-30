import AppearanceProfiles from "./AppearanceProfiles";

export default function AdminSettings() {
  return (
    <AppearanceProfiles
      eyebrow="Admin Settings"
      title="Set company name, colors, logo, and background"
      description="Use saved company profiles to control the live hub branding. Create settings profiles, edit company text and colors, upload logos and background images, and apply the company profile you want the whole app to use."
      backTo="/admin"
      backLabel="Back To Admin Workspace"
      newProfileLabel="New Settings Profile"
      refreshProfilesLabel="Refresh Settings"
    />
  );
}
