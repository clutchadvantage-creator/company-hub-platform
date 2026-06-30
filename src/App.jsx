import { Routes, Route, Navigate } from "react-router-dom";

import AdminRouteGuard from "./components/AdminRouteGuard";
import AppLayout from "./components/AppLayout";
import { CompanyProfileProvider } from "./context/CompanyProfileContext";

import Dashboard from "./pages/Dashboard";
import Documents from "./pages/Documents";
import Tools from "./pages/Tools";
import AdminSettings from "./pages/AdminSettings";
import CompanyDirectory from "./pages/tools/CompanyDirectory";
import EmergencyContacts from "./pages/tools/EmergencyContacts";
import HolidayCalendar from "./pages/tools/HolidayCalendar";
import MaterialReferenceGuide from "./pages/tools/MaterialReferenceGuide";
import PpeMatrix from "./pages/tools/PpeMatrix";
import SdsLibrary from "./pages/tools/SdsLibrary";
import UnitConverter from "./pages/tools/UnitConverter";
import Admin from "./pages/Admin";
import AdminInbox from "./pages/AdminInbox";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <CompanyProfileProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/tools" element={<Tools />} />
          <Route
            path="/appearance-profiles"
            element={
              <AdminRouteGuard>
                <Navigate to="/admin/settings" replace />
              </AdminRouteGuard>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <AdminRouteGuard>
                <AdminSettings />
              </AdminRouteGuard>
            }
          />
          <Route path="/tools/sds-library" element={<SdsLibrary />} />
          <Route path="/tools/company-directory" element={<CompanyDirectory />} />
          <Route path="/tools/holiday-calendar" element={<HolidayCalendar />} />
          <Route path="/tools/emergency-contacts" element={<EmergencyContacts />} />
          <Route path="/tools/ppe-matrix" element={<PpeMatrix />} />
          <Route
            path="/tools/material-reference-guide"
            element={<MaterialReferenceGuide />}
          />
          <Route path="/tools/unit-converter" element={<UnitConverter />} />
          <Route
            path="/admin"
            element={
              <AdminRouteGuard>
                <Admin />
              </AdminRouteGuard>
            }
          />
          <Route
            path="/admin/inbox"
            element={
              <AdminRouteGuard>
                <AdminInbox />
              </AdminRouteGuard>
            }
          />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </CompanyProfileProvider>
  );
}
