import React, { useEffect, useState } from "react";
import {
  Server,
  Plus,
  Trash2,
  Key,
  Copy,
  RefreshCw,
  Edit3
} from "lucide-react";
import { smtpAPI, appsAPI } from "../services/api";

const Settings = () => {
  // SMTP State
  const [smtpConfigs, setSmtpConfigs] = useState([]);
  const [showSmtpModal, setShowSmtpModal] = useState(false);
  const [smtpForm, setSmtpForm] = useState({
    name: "Hostinger Mail",
    host: "smtp.hostinger.com",
    port: 465,
    username: "",
    password: "",
    from_email: "",
    from_name: "Email Portal",
    use_tls: false,
    use_ssl: true,
    is_default: true,
  });

  // Edit SMTP State
  const [editingSmtp, setEditingSmtp] = useState(null);
  const [editSmtpForm, setEditSmtpForm] = useState({
    name: "",
    host: "",
    port: 587,
    username: "",
    password: "",
    from_email: "",
    from_name: "",
    use_tls: true,
    use_ssl: false,
    is_default: false,
  });

  const [testEmail, setTestEmail] = useState("");
  const [testingId, setTestingId] = useState(null);
  const [testResult, setTestResult] = useState(null);

  // App State
  const [apps, setApps] = useState([]);
  const [showAppModal, setShowAppModal] = useState(false);
  const [appName, setAppName] = useState("");
  const [appRateLimit, setAppRateLimit] = useState(50);
  const [appSmtpId, setAppSmtpId] = useState("");
  const [createdSecret, setCreatedSecret] = useState(null);

  // Edit App State
  const [editingApp, setEditingApp] = useState(null);
  const [editAppName, setEditAppName] = useState("");
  const [editAppRateLimit, setEditAppRateLimit] = useState(50);
  const [editAppSmtpId, setEditAppSmtpId] = useState("");
  const [editAppStatus, setEditAppStatus] = useState("active");

  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [smtpRes, appsRes] = await Promise.all([
        smtpAPI.list(),
        appsAPI.list(),
      ]);
      setSmtpConfigs(smtpRes.data);
      setApps(appsRes.data);
    } catch (err) {
      console.error("Failed to load settings data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateSmtp = async (e) => {
    e.preventDefault();
    try {
      await smtpAPI.create(smtpForm);
      setShowSmtpModal(false);
      setSmtpForm({
        name: "Hostinger Mail",
        host: "smtp.hostinger.com",
        port: 465,
        username: "",
        password: "",
        from_email: "",
        from_name: "Email Portal",
        use_tls: false,
        use_ssl: true,
        is_default: true,
      });
      fetchData();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to create SMTP config");
    }
  };

  const openEditSmtpModal = (smtp) => {
    setEditingSmtp(smtp);
    setEditSmtpForm({
      name: smtp.name,
      host: smtp.host,
      port: smtp.port,
      username: smtp.username,
      password: "",
      from_email: smtp.from_email,
      from_name: smtp.from_name,
      use_tls: smtp.use_tls,
      use_ssl: smtp.use_ssl,
      is_default: smtp.is_default,
    });
  };

  const handleUpdateSmtp = async (e) => {
    e.preventDefault();
    if (!editingSmtp) return;

    try {
      const payload = { ...editSmtpForm };
      if (!payload.password.trim()) {
        delete payload.password;
      }
      await smtpAPI.update(editingSmtp.id, payload);
      setEditingSmtp(null);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to update SMTP configuration");
    }
  };

  const handleTestSmtp = async (id) => {
    setTestingId(id);
    setTestResult(null);
    try {
      const res = await smtpAPI.test(id, testEmail.trim() || undefined);
      setTestResult({ id, success: true, message: res.data.message });
      fetchData();
    } catch (err) {
      setTestResult({ id, success: false, message: err.response?.data?.detail || "SMTP test failed" });
    } finally {
      setTestingId(null);
    }
  };

  const handleSetDefaultSmtp = async (id) => {
    try {
      await smtpAPI.setDefault(id);
      fetchData();
    } catch (err) {
      alert("Failed to set default SMTP");
    }
  };

  const handleDeleteSmtp = async (id, name) => {
    if (window.confirm(`Delete SMTP configuration "${name}"?`)) {
      try {
        await smtpAPI.delete(id);
        fetchData();
      } catch (err) {
        alert("Failed to delete SMTP configuration");
      }
    }
  };

  const handleCreateApp = async (e) => {
    e.preventDefault();
    if (!appName.trim()) return;

    try {
      const res = await appsAPI.create({
        name: appName.trim(),
        rate_limit: parseInt(appRateLimit, 10) || 50,
        smtp_config_id: appSmtpId || null,
      });
      setCreatedSecret(res.data);
      setShowAppModal(false);
      setAppName("");
      setAppSmtpId("");
      fetchData();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to register application");
    }
  };

  const openEditAppModal = (app) => {
    setEditingApp(app);
    setEditAppName(app.name);
    setEditAppRateLimit(app.rate_limit || 50);
    setEditAppSmtpId(app.smtp_config_id || "");
    setEditAppStatus(app.status || "active");
  };

  const handleUpdateApp = async (e) => {
    e.preventDefault();
    if (!editingApp || !editAppName.trim()) return;

    try {
      await appsAPI.update(editingApp.id, {
        name: editAppName.trim(),
        rate_limit: parseInt(editAppRateLimit, 10) || 50,
        smtp_config_id: editAppSmtpId || null,
        status: editAppStatus,
      });
      setEditingApp(null);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to update application");
    }
  };

  const handleDeleteApp = async (id, name) => {
    if (window.confirm(`Delete app "${name}"? Inter-app API requests using its key will fail.`)) {
      try {
        await appsAPI.delete(id);
        fetchData();
      } catch (err) {
        alert("Failed to delete application");
      }
    }
  };

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 2000);
  };

  const getSmtpName = (smtpId) => {
    if (!smtpId) return "System Default Gateway";
    const found = smtpConfigs.find((s) => s.id === smtpId);
    return found ? `${found.name} (${found.from_email})` : "Custom Gateway";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="portal-h1">System Settings</h1>
        <p className="portal-subtitle">
          Configure Hostinger mail server credentials, connected apps, assigned mail gateways, and API keys
        </p>
      </div>

      {/* 1. SMTP GATEWAY CONFIGURATION */}
      <div className="bg-white border border-[#EAECEF] p-5 rounded-xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EAECEF] pb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="portal-h2">Hostinger &amp; SMTP Gateways</h2>
              <p className="text-xs text-gray-500 font-medium">
                Credentials are AES-256 encrypted in database and decrypted in-memory during send
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowSmtpModal(true)}
            className="bg-[#141517] hover:bg-zinc-800 text-white px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add SMTP Credentials</span>
          </button>
        </div>

        {/* Test Email Input */}
        <div className="flex items-center space-x-3 bg-gray-50 p-3 rounded-xl border border-[#EAECEF]">
          <span className="text-xs text-gray-700 font-semibold whitespace-nowrap">Test Recipient:</span>
          <input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="your-email@domain.com (optional)"
            className="bg-white border border-[#EAECEF] px-3 py-1.5 rounded-lg text-xs text-gray-900 placeholder-gray-400 w-full md:w-72 focus:outline-none"
          />
          <span className="text-[11px] text-gray-500 hidden md:inline font-medium">Enter email to send live test message during connection check</span>
        </div>

        {/* SMTP Cards List */}
        {smtpConfigs.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-[#EAECEF] rounded-xl text-gray-400 text-xs">
            No SMTP gateways configured. Add your Hostinger mail credentials to enable email dispatching!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {smtpConfigs.map((smtp) => (
              <div
                key={smtp.id}
                className={`p-5 rounded-xl border transition-colors ${
                  smtp.is_default
                    ? "bg-white border-[#141517]"
                    : "bg-[#FAFAFA] border-[#EAECEF]"
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center space-x-2.5 mb-1">
                      <h3 className="font-semibold text-gray-900 text-base">{smtp.name}</h3>
                      {smtp.is_default && (
                        <span className="text-[11px] font-medium uppercase px-2 py-0.5 rounded bg-[#F4F5F6] text-gray-800 border border-[#EAECEF]">
                          Active Default
                        </span>
                      )}
                      <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded border ${
                        smtp.test_status === "success"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : smtp.test_status === "failed"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-gray-100 text-gray-600 border-[#EAECEF]"
                      }`}>
                        {smtp.test_status}
                      </span>
                    </div>

                    <p className="text-xs text-gray-500 font-mono">
                      {smtp.host}:{smtp.port} • User: <span className="text-gray-900 font-semibold">{smtp.username}</span> • From: <span className="text-gray-900 font-semibold">{smtp.from_name} &lt;{smtp.from_email}&gt;</span>
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleTestSmtp(smtp.id)}
                      disabled={testingId === smtp.id}
                      className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold flex items-center space-x-1.5 transition-all"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${testingId === smtp.id ? "animate-spin text-blue-600" : ""}`} />
                      <span>{testingId === smtp.id ? "Testing..." : "Test Connection"}</span>
                    </button>

                    {!smtp.is_default && (
                      <button
                        onClick={() => handleSetDefaultSmtp(smtp.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#F4F5F6] text-gray-800 hover:bg-[#141517] hover:text-white border border-[#EAECEF] text-xs font-medium transition-colors"
                      >
                        Set Default
                      </button>
                    )}

                    <button
                      onClick={() => openEditSmtpModal(smtp)}
                      className="p-1.5 rounded-lg text-gray-600 hover:bg-[#F4F5F6] transition-colors"
                      title="Edit SMTP Credentials"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleDeleteSmtp(smtp.id, smtp.name)}
                      className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 transition-all"
                      title="Delete SMTP Gateway"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {testResult && testResult.id === smtp.id && (
                  <div className={`mt-3 p-3 rounded-xl border text-xs font-semibold ${
                    testResult.success
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}>
                    {testResult.message}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. CONNECTED APPLICATIONS MOVED TO /apps */}
      <div className="portal-card bg-white border border-[#EAECEF] p-5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#F4F5F6] border border-[#EAECEF] text-gray-700 flex items-center justify-center shrink-0">
            <Key className="w-5 h-5" />
          </div>
          <div>
            <h2 className="portal-h2">Applications &amp; API Keys Moved</h2>
            <p className="portal-subtitle">
              Client API keys, secret rotation, and SMTP gateway bindings are now managed under Platform → Apps &amp; API Keys.
            </p>
          </div>
        </div>
        <a
          href="/email/apps"
          className="px-4 py-2 rounded-lg bg-[#141517] text-white text-xs font-medium hover:bg-zinc-800 transition-colors shrink-0 text-center"
        >
          Open Apps &amp; API Keys
        </a>
      </div>

      {/* MODAL: ADD SMTP CONFIG */}
      {showSmtpModal && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#EAECEF] p-6 rounded-xl max-w-md w-full space-y-4 shadow-none">
            <h3 className="font-bold text-gray-900 text-base">Add Hostinger / SMTP Server</h3>

            <form onSubmit={handleCreateSmtp} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Config Name</label>
                <input
                  type="text"
                  value={smtpForm.name}
                  onChange={(e) => setSmtpForm({ ...smtpForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Hostinger/SMTP Host</label>
                  <input
                    type="text"
                    value={smtpForm.host}
                    onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    placeholder="smtp.hostinger.com"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Port</label>
                  <input
                    type="number"
                    value={smtpForm.port}
                    onChange={(e) => setSmtpForm({ ...smtpForm, port: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">SMTP Username</label>
                  <input
                    type="text"
                    value={smtpForm.username}
                    onChange={(e) => setSmtpForm({ ...smtpForm, username: e.target.value, from_email: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    placeholder="noreply@domain.com"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">SMTP Password</label>
                  <input
                    type="password"
                    value={smtpForm.password}
                    onChange={(e) => setSmtpForm({ ...smtpForm, password: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">From Sender Email</label>
                  <input
                    type="email"
                    value={smtpForm.from_email}
                    onChange={(e) => setSmtpForm({ ...smtpForm, from_email: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">From Sender Name</label>
                  <input
                    type="text"
                    value={smtpForm.from_name}
                    onChange={(e) => setSmtpForm({ ...smtpForm, from_name: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center space-x-4 pt-2">
                <label className="flex items-center space-x-2 text-gray-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smtpForm.use_ssl}
                    onChange={(e) => setSmtpForm({ ...smtpForm, use_ssl: e.target.checked, use_tls: !e.target.checked })}
                    className="rounded border-gray-300 text-blue-600"
                  />
                  <span>SSL (Port 465)</span>
                </label>
                <label className="flex items-center space-x-2 text-gray-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smtpForm.is_default}
                    onChange={(e) => setSmtpForm({ ...smtpForm, is_default: e.target.checked })}
                    className="rounded border-gray-300 text-blue-600"
                  />
                  <span>Set Active Default</span>
                </label>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#EAECEF]">
                <button
                  type="button"
                  onClick={() => setShowSmtpModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#141517] hover:bg-zinc-800 text-white font-medium transition-colors"
                >
                  Save Credentials
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT SMTP CONFIG */}
      {editingSmtp && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#EAECEF] p-6 rounded-xl max-w-md w-full space-y-4 shadow-none">
            <div className="flex items-center justify-between border-b border-[#EAECEF] pb-3">
              <h3 className="font-bold text-gray-900 text-base">Edit SMTP Gateway ({editingSmtp.name})</h3>
              <button onClick={() => setEditingSmtp(null)} className="text-gray-400 hover:text-gray-600 text-xs font-semibold">✕</button>
            </div>

            <form onSubmit={handleUpdateSmtp} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Config Name</label>
                <input
                  type="text"
                  value={editSmtpForm.name}
                  onChange={(e) => setEditSmtpForm({ ...editSmtpForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Hostinger/SMTP Host</label>
                  <input
                    type="text"
                    value={editSmtpForm.host}
                    onChange={(e) => setEditSmtpForm({ ...editSmtpForm, host: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    placeholder="smtp.hostinger.com"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Port</label>
                  <input
                    type="number"
                    value={editSmtpForm.port}
                    onChange={(e) => setEditSmtpForm({ ...editSmtpForm, port: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">SMTP Username</label>
                  <input
                    type="text"
                    value={editSmtpForm.username}
                    onChange={(e) => setEditSmtpForm({ ...editSmtpForm, username: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">New Password (Optional)</label>
                  <input
                    type="password"
                    value={editSmtpForm.password}
                    onChange={(e) => setEditSmtpForm({ ...editSmtpForm, password: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    placeholder="Leave blank to keep current"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">From Sender Email</label>
                  <input
                    type="email"
                    value={editSmtpForm.from_email}
                    onChange={(e) => setEditSmtpForm({ ...editSmtpForm, from_email: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">From Sender Name</label>
                  <input
                    type="text"
                    value={editSmtpForm.from_name}
                    onChange={(e) => setEditSmtpForm({ ...editSmtpForm, from_name: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center space-x-4 pt-2">
                <label className="flex items-center space-x-2 text-gray-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editSmtpForm.use_ssl}
                    onChange={(e) => setEditSmtpForm({ ...editSmtpForm, use_ssl: e.target.checked, use_tls: !e.target.checked })}
                    className="rounded border-gray-300 text-blue-600"
                  />
                  <span>SSL (Port 465)</span>
                </label>
                <label className="flex items-center space-x-2 text-gray-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editSmtpForm.is_default}
                    onChange={(e) => setEditSmtpForm({ ...editSmtpForm, is_default: e.target.checked })}
                    className="rounded border-gray-300 text-blue-600"
                  />
                  <span>Set Active Default</span>
                </label>
              </div>

              {/* editSmtp */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#EAECEF]">
                <button
                  type="button"
                  onClick={() => setEditingSmtp(null)}
                  className="px-4 py-2 rounded-lg border border-[#EAECEF] bg-white text-gray-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#141517] hover:bg-zinc-800 text-white font-medium transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REGISTER APP */}
      {showAppModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#EAECEF] p-6 rounded-xl max-w-md w-full space-y-4">
            <h3 className="font-bold text-gray-900 text-base">Register External Application</h3>

            <form onSubmit={handleCreateApp} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Application Name *</label>
                <input
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                  placeholder="e.g. store-app"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Assigned Email Gateway</label>
                <select
                  value={appSmtpId}
                  onChange={(e) => setAppSmtpId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none font-medium"
                >
                  <option value="">System Default Gateway</option>
                  {smtpConfigs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.from_email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Rate Limit (req/min)</label>
                <input
                  type="number"
                  value={appRateLimit}
                  onChange={(e) => setAppRateLimit(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#EAECEF]">
                <button
                  type="button"
                  onClick={() => setShowAppModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#141517] hover:bg-zinc-800 text-white font-medium transition-colors"
                >
                  Generate Credentials
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT APP */}
      {editingApp && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#EAECEF] p-6 rounded-xl max-w-md w-full space-y-4 shadow-none">
            <div className="flex items-center justify-between border-b border-[#EAECEF] pb-3">
              <h3 className="font-bold text-gray-900 text-base">Edit Application & Gateway</h3>
              <button onClick={() => setEditingApp(null)} className="text-gray-400 hover:text-gray-600 text-xs font-semibold">✕</button>
            </div>

            <form onSubmit={handleUpdateApp} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Application Name *</label>
                <input
                  type="text"
                  value={editAppName}
                  onChange={(e) => setEditAppName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Assigned Email Gateway</label>
                <select
                  value={editAppSmtpId}
                  onChange={(e) => setEditAppSmtpId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium"
                >
                  <option value="">System Default Gateway</option>
                  {smtpConfigs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.from_email})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-400 mt-1">Select which email address/Hostinger SMTP account this app uses for emails & OTPs.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Status</label>
                  <select
                    value={editAppStatus}
                    onChange={(e) => setEditAppStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Rate Limit (req/min)</label>
                  <input
                    type="number"
                    value={editAppRateLimit}
                    onChange={(e) => setEditAppRateLimit(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#EAECEF] rounded-xl text-gray-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#EAECEF]">
                <button
                  type="button"
                  onClick={() => setEditingApp(null)}
                  className="px-4 py-2 rounded-lg border border-[#EAECEF] bg-white text-gray-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#141517] hover:bg-zinc-800 text-white font-medium transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
