import React from "react";
import { useNavigate } from "react-router-dom";
import {
  FileCode2,
  History,
  Key,
  LayoutDashboard,
  Mail,
  Send,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { clearStoredAuth, getStoredUser, PortalShell } from "../shared";

const MainLayout = () => {
  const navigate = useNavigate();
  const user = getStoredUser();

  const handleLogout = () => {
    clearStoredAuth();
    navigate("/login");
  };

  const navGroups = [
    {
      label: "Overview",
      items: [{ label: "Dashboard", to: "/dashboard", icon: LayoutDashboard }],
    },
    {
      label: "Operations",
      items: [
        { label: "Templates", to: "/templates", icon: FileCode2 },
        { label: "Send Email", to: "/send", icon: Send },
        { label: "Email Logs", to: "/logs", icon: History },
        { label: "OTP Portal", to: "/otp", icon: ShieldCheck },
      ],
    },
    {
      label: "Platform",
      items: [
        { label: "Apps & API Keys", to: "/apps", icon: Key },
        { label: "Settings", to: "/settings", icon: Settings },
      ],
    },
  ];

  return (
    <PortalShell
      portalName="CENTRAL EMAIL"
      portalSubtitle="MESSAGING & OTP"
      systemTitle="Email Management System"
      portalIcon={Mail}
      navGroups={navGroups}
      user={user}
      onLogout={handleLogout}
      versionLabel="Portal Email v2.0"
    />
  );
};

export default MainLayout;
