import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import { PortalProviders, LoadingScreen } from "./shared";

const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Templates = lazy(() => import("./pages/Templates"));
const TemplateEditor = lazy(() => import("./pages/TemplateEditor"));
const SendEmail = lazy(() => import("./pages/SendEmail"));
const Logs = lazy(() => import("./pages/Logs"));
const OTPPortal = lazy(() => import("./pages/OTPPortal"));
const Apps = lazy(() => import("./pages/Apps"));
const Settings = lazy(() => import("./pages/Settings"));

function App() {
  return (
    <PortalProviders>
      <BrowserRouter basename="/email">
        <Suspense fallback={<LoadingScreen fullScreen label="Loading Email Portal" />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <Routes>
                    <Route element={<MainLayout />}>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/templates" element={<Templates />} />
                      <Route path="/templates/:id" element={<TemplateEditor />} />
                      <Route path="/send" element={<SendEmail />} />
                      <Route path="/logs" element={<Logs />} />
                      <Route path="/otp" element={<OTPPortal />} />
                      <Route path="/apps" element={<Apps />} />
                      <Route path="/settings" element={<Settings />} />
                      <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    </Route>
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </ProtectedRoute>
              }
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </PortalProviders>
  );
}

export default App;
