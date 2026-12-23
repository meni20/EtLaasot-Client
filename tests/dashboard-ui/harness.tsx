import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Box, CssBaseline, ThemeProvider } from "@mui/material";
import { theme } from "../../src/theme/them";
import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import { prefixer } from "stylis";
import rtlPlugin from "stylis-plugin-rtl";
import "virtual:brand.css";
import { AuthContext } from "../../src/contexts/useAuth";
import { BranchContext } from "../../src/contexts/useBranch";
import { AppShell } from "../../src/components/Shell/AppShell";
import { SuperAdminDashboardPage } from "../../src/pages/DesktopPages/SuperAdminDashboardPage/SuperAdminDashboard";
import "../../src/index.css";
import { AdministrativeDocuments } from "../../src/components/DocumentManager/AdministrativeDocuments";
import { ManagersPage } from "../../src/pages/DesktopPages/ManagersPage/ManagersPage";
import { ApprovedMedicalSync } from "../../src/components/VolunteerDetails/ApprovedMedicalSync";

export function Harness() {
  const view = new URLSearchParams(window.location.search).get("view");
  const [medicalUpdates, setMedicalUpdates] = useState(0);
  const [branch, setBranch] = useState("branch-a");
  const location = useLocation();
  const roleId = new URLSearchParams(window.location.search).has("branchAdmin")
    ? 10000
    : 10001;
  return (
    <AuthContext.Provider
      value={{
        sessionId: 1,
        token: "synthetic",
        loading: false,
        isAuthenticated: true,
        mustChangePassword: false,
        isSuperAdmin: roleId === 10001,
        user: {
          userId: "synthetic",
          name: "בדיקה",
          activeBranch: branch,
          roles: [
            {
              role: roleId === 10001 ? "SUPER_ADMIN" : "BRANCH_ADMIN",
              roleId,
              branchId: branch,
              branchName: "בדיקה",
            },
          ],
        },
        login: async () => {},
        loginWithPasskey: async () => {},
        changePassword: async () => {},
        logout: () => {},
      }}
    >
      <BranchContext.Provider
        value={{
          activeBranch: branch,
          switchBranch: setBranch,
          isSuperAdmin: roleId === 10001,
          availableBranches: [
            { id: "branch-a", name: "סניף א" },
            { id: "branch-b", name: "סניף ב" },
          ],
        }}
      >
        <AppShell>
          <output aria-label="מסלול נוכחי">{location.pathname}</output>
          <output aria-label="סניף נוכחי">{branch}</output>
          {view === "documents" ? (
            <Box sx={{ pt: 12, px: 3 }}>
              <AdministrativeDocuments category="forms-and-procedures" />
            </Box>
          ) : view === "medical-sync" ? (
            <Box sx={{ pt: 12, px: 3 }}>
              <ApprovedMedicalSync
                traineeId="11111111-1111-4111-8111-111111111111"
                onUpdated={async () => {
                  setMedicalUpdates((n) => n + 1);
                }}
              />
              <output aria-label="medical updates">{medicalUpdates}</output>
            </Box>
          ) : view === "managers" ? (
            <ManagersPage />
          ) : (
            roleId === 10001 && <SuperAdminDashboardPage />
          )}
        </AppShell>
      </BranchContext.Provider>
    </AuthContext.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <CacheProvider
    value={createCache({
      key: "dashboard-rtl",
      stylisPlugins: [prefixer, rtlPlugin],
    })}
  >
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <BrowserRouter>
          <Harness />
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  </CacheProvider>,
);
