import React from "react";
import { appsAPI, smtpAPI } from "../services/api";
import { ApiKeysManager, invalidatePortalQueries, usePortalQuery } from "../shared";

const Apps = () => {
  const { data: apps = [], loading } = usePortalQuery(
    "email-apps",
    async () => (await appsAPI.list()).data,
    { staleTime: 30000 }
  );

  const { data: smtps = [] } = usePortalQuery(
    "email-smtps",
    async () => (await smtpAPI.list()).data,
    { staleTime: 60000 }
  );

  const handleCreateApp = async (form) => {
    const domains = (form.allowed_domains || "*")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await appsAPI.create({
      name: form.name,
      allowed_domains: domains.length ? domains : ["*"],
      rate_limit: Number(form.rate_limit || 50),
      smtp_config_id: form.smtp_config_id || null,
    });
    invalidatePortalQueries("email-apps");
    return res.data;
  };

  const handleUpdateApp = async (app, form) => {
    const domains = (form.allowed_domains || "*")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await appsAPI.update(app.id, {
      name: form.name,
      allowed_domains: domains.length ? domains : ["*"],
      rate_limit: Number(form.rate_limit || app.rate_limit || 50),
      smtp_config_id: form.smtp_config_id || null,
    });
    invalidatePortalQueries("email-apps");
  };

  const handleToggleStatus = async (app) => {
    const nextStatus = app.status === "active" ? "disabled" : "active";
    await appsAPI.update(app.id, { status: nextStatus });
    invalidatePortalQueries("email-apps");
  };

  const handleRotateSecret = async (app) => {
    const res = await appsAPI.regenerateSecret(app.id);
    invalidatePortalQueries("email-apps");
    return res.data;
  };

  const handleDeleteApp = async (app) => {
    await appsAPI.delete(app.id);
    invalidatePortalQueries("email-apps");
  };

  const normalizedApps = apps.map((a) => ({
    ...a,
    is_active: a.status === "active",
    allowed_domains: Array.isArray(a.allowed_domains)
      ? a.allowed_domains.join(", ")
      : a.allowed_domains || "*",
  }));

  return (
    <ApiKeysManager
      title="Apps & API Keys"
      subtitle="Register client applications, bind dedicated SMTP gateways, and rotate M2M credentials."
      apps={normalizedApps}
      loading={loading}
      apiBaseUrl={import.meta.env.VITE_API_URL || "http://localhost:5006/api/v1"}
      sampleEndpoint="/send"
      supportsMode={false}
      supportsDomains={true}
      supportsWebhook={false}
      supportsRotate={true}
      supportsEdit={true}
      extraFields={[
        {
          key: "smtp_config_id",
          label: "Assigned SMTP Gateway",
          type: "select",
          options: smtps.map((s) => ({ value: s.id, label: `${s.name} (${s.from_email})` })),
        },
        {
          key: "rate_limit",
          label: "Rate Limit (req/min)",
          type: "number",
          defaultValue: 50,
        },
      ]}
      onCreateApp={handleCreateApp}
      onUpdateApp={handleUpdateApp}
      onToggleStatus={handleToggleStatus}
      onRotateSecret={handleRotateSecret}
      onDeleteApp={handleDeleteApp}
    />
  );
};

export default Apps;

