import React, { useEffect, useState } from "react";
import { Send, FileCode2, Code2, CheckCircle2, AlertCircle, Plus, X, Server, Users } from "lucide-react";
import { templatesAPI, sendAPI, smtpAPI } from "../services/api";
import BulkEmailPanel from "../components/BulkEmailPanel";

const SendEmail = () => {
  const [mode, setMode] = useState("template");
  const [templates, setTemplates] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState(null);

  const [smtps, setSmtps] = useState([]);
  const [selectedSmtpId, setSelectedSmtpId] = useState("");

  const [toEmail, setToEmail] = useState("");
  const [toName, setToName] = useState("");
  const [ccEmail, setCcEmail] = useState("");
  const [bccEmail, setBccEmail] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);

  const [subject, setSubject] = useState("");
  const [rawHtml, setRawHtml] = useState("<h1>Hello from SVARP Email Portal</h1>");
  const [variables, setVariables] = useState({});

  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadTemplates();
    loadSmtps();
  }, []);

  const loadSmtps = async () => {
    try {
      const res = await smtpAPI.list();
      const activeList = (res.data || []).filter((s) => s.is_active);
      setSmtps(activeList);
      const defaultSmtp = activeList.find((s) => s.is_default) || activeList[0];
      if (defaultSmtp) {
        setSelectedSmtpId(defaultSmtp.id);
      }
    } catch (err) {
      console.error("Failed to fetch SMTP gateways:", err);
    }
  };

  const loadTemplates = async () => {
    try {
      const res = await templatesAPI.list();
      setTemplates(res.data);
      if (res.data.length > 0) {
        handleTemplateChange(res.data[0].slug, res.data);
      }
    } catch (err) {
      console.error("Failed to fetch templates:", err);
    }
  };

  const handleTemplateChange = (slug, tplList = templates) => {
    setSelectedSlug(slug);
    const found = tplList.find((t) => t.slug === slug);
    setSelectedTemplate(found || null);

    if (found) {
      const initVars = {};
      (found.variables || []).forEach((v) => {
        if (v === "otp_code") initVars[v] = "482917";
        else if (v === "expiry_minutes") initVars[v] = "10";
        else if (v === "app_name") initVars[v] = "Example App";
        else initVars[v] = `Test ${v}`;
      });
      setVariables(initVars);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!toEmail.trim()) {
      setError("Recipient email is required.");
      return;
    }

    setSending(true);
    setError("");
    setResult(null);

    try {
      let res;
      if (mode === "template") {
        res = await sendAPI.sendTemplated({
          template_slug: selectedSlug,
          to_email: toEmail.trim(),
          to_name: toName.trim() || undefined,
          cc: ccEmail.trim() || undefined,
          bcc: bccEmail.trim() || undefined,
          smtp_config_id: selectedSmtpId || undefined,
          variables,
        });
      } else {
        res = await sendAPI.sendRaw({
          to_email: toEmail.trim(),
          to_name: toName.trim() || undefined,
          cc: ccEmail.trim() || undefined,
          bcc: bccEmail.trim() || undefined,
          smtp_config_id: selectedSmtpId || undefined,
          subject: subject.trim() || "Test Email",
          html_body: rawHtml,
        });
      }
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to dispatch email.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="portal-h1">Send Email</h1>
        <p className="portal-subtitle">
          Dispatch single or bulk emails via template, raw HTML, or CSV upload with full CC and BCC support
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#F4F5F6] p-1 rounded-lg border border-[#EAECEF] w-fit">
        <button
          type="button"
          onClick={() => setMode("template")}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
            mode === "template"
              ? "bg-[#141517] text-white"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5" />
          <span>Templated Email</span>
        </button>
        <button
          type="button"
          onClick={() => setMode("raw")}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
            mode === "raw"
              ? "bg-[#141517] text-white"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Raw HTML Email</span>
        </button>
        <button
          type="button"
          onClick={() => setMode("bulk")}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
            mode === "bulk"
              ? "bg-[#141517] text-white"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Bulk Upload &amp; Send</span>
        </button>
      </div>

      {/* Form Card */}
      <form onSubmit={handleSend} className="bg-white border border-[#EAECEF] p-6 rounded-xl space-y-6">
        <div className="space-y-4">
          {/* SMTP Gateway Selector */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
              <Server className="w-3.5 h-3.5 text-gray-500" />
              <span>SMTP Gateway</span>
            </label>
            {smtps.length > 0 ? (
              <select
                value={selectedSmtpId}
                onChange={(e) => setSelectedSmtpId(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium"
              >
                {smtps.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.from_name} &lt;{s.from_email}&gt;{s.is_default ? " (Default)" : ""}
                  </option>
                ))}
              </select>
            ) : (
              <div className="px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                No active SMTP gateways configured. Add or activate one in Settings.
              </div>
            )}
          </div>

          {mode !== "bulk" && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Recipient Email Address *
                </label>
                <div className="flex items-center space-x-2">
                  {!showCc && (
                    <button
                      type="button"
                      onClick={() => setShowCc(true)}
                      className="text-[11px] font-medium text-gray-700 hover:text-gray-900 bg-[#F4F5F6] border border-[#EAECEF] px-2 py-0.5 rounded-md transition-colors flex items-center space-x-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>CC</span>
                    </button>
                  )}
                  {!showBcc && (
                    <button
                      type="button"
                      onClick={() => setShowBcc(true)}
                      className="text-[11px] font-medium text-gray-700 hover:text-gray-900 bg-[#F4F5F6] border border-[#EAECEF] px-2 py-0.5 rounded-md transition-colors flex items-center space-x-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>BCC</span>
                    </button>
                  )}
                </div>
              </div>
              <input
                type="email"
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                placeholder="user@example.com"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                Recipient Name (Optional)
              </label>
              <input
                type="text"
                value={toName}
                onChange={(e) => setToName(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                placeholder="John Doe"
              />
            </div>
          </div>

          {/* CC & BCC Fields */}
          {(showCc || showBcc) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
              {showCc && (
                <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      CC (Carbon Copy)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCc(false);
                        setCcEmail("");
                      }}
                      className="text-[11px] text-gray-400 hover:text-rose-600 transition-colors flex items-center space-x-0.5"
                    >
                      <X className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={ccEmail}
                    onChange={(e) => setCcEmail(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="cc1@example.com, cc2@example.com"
                  />
                  <span className="text-[11px] text-gray-400 mt-1 block">
                    Comma-separated email addresses
                  </span>
                </div>
              )}

              {showBcc && (
                <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      BCC (Blind Carbon Copy)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowBcc(false);
                        setBccEmail("");
                      }}
                      className="text-[11px] text-gray-400 hover:text-rose-600 transition-colors flex items-center space-x-0.5"
                    >
                      <X className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={bccEmail}
                    onChange={(e) => setBccEmail(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="bcc1@example.com, bcc2@example.com"
                  />
                  <span className="text-[11px] text-gray-400 mt-1 block">
                    Hidden from other recipients (comma-separated)
                  </span>
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>

        {mode === "bulk" ? (
          <BulkEmailPanel
            templates={templates}
            selectedSlug={selectedSlug}
            onSelectSlug={handleTemplateChange}
            selectedTemplate={selectedTemplate}
            selectedSmtpId={selectedSmtpId}
            variables={variables}
            onChangeVariable={(key, val) => setVariables((prev) => ({ ...prev, [key]: val }))}
            subject={subject}
            onChangeSubject={setSubject}
            rawHtml={rawHtml}
            onChangeRawHtml={setRawHtml}
          />
        ) : (
          <>
            {mode === "template" ? (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                    Select Template
                  </label>
                  <select
                    value={selectedSlug}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.slug}>
                        {t.name} ({t.slug})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedTemplate && selectedTemplate.variables?.length > 0 && (
                  <div className="bg-[#FAFAFA] border border-[#EAECEF] p-4 rounded-xl space-y-3">
                    <span className="text-xs font-semibold text-gray-800 uppercase tracking-wider block">
                      Template Key Values:
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {selectedTemplate.variables.map((v) => (
                        <div key={v}>
                          <label className="text-xs font-mono text-gray-600 font-bold block mb-1">{`{{${v}}}`}</label>
                          <input
                            type="text"
                            value={variables[v] || ""}
                            onChange={(e) => setVariables({ ...variables, [v]: e.target.value })}
                            className="w-full px-3 py-1.5 bg-white border border-[#EAECEF] rounded-lg text-xs text-gray-900 focus:outline-none"
                            required
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="Important Notice"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                    HTML Content
                  </label>
                  <textarea
                    value={rawHtml}
                    onChange={(e) => setRawHtml(e.target.value)}
                    rows={8}
                    className="w-full p-4 bg-gray-900 border border-gray-800 rounded-xl text-xs font-mono text-blue-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-semibold flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {result && (
              <div className={`p-4 rounded-xl border text-xs space-y-1 ${
                result.status === "sent"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}>
                <div className="flex items-center space-x-2 font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{result.message}</span>
                </div>
                <p className="font-mono text-[11px] opacity-80">Log ID: {result.log_id}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={sending}
              className="w-full bg-[#141517] hover:bg-zinc-800 text-white py-2.5 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {sending ? (
                <span>Dispatching Email...</span>
              ) : (
                <>
                  <span>Dispatch Email Now</span>
                  <Send className="w-4 h-4" />
                </>
              )}
            </button>
          </>
        )}
      </form>
    </div>
  );
};

export default SendEmail;
