import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Loader2,
  Send,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { sendAPI } from "../services/api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const parseCsvMatrix = (text) => {
  const cleaned = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      cell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v !== "")) rows.push(row);
  return rows;
};

const escapeCsvValue = (value) => {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const extractPlaceholders = (text) => {
  if (!text) return [];
  const matches = [...text.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map((m) => m[1]);
  return [...new Set(matches)];
};

const findHeaderMatch = (headers, candidates) => {
  const lowerMap = new Map(headers.map((h) => [h.trim().toLowerCase(), h]));
  for (const c of candidates) {
    const found = lowerMap.get(c.toLowerCase());
    if (found) return found;
  }
  return "";
};

const parsePlainEmailsOrCsv = (rawText) => {
  const trimmed = rawText.replace(/^\uFEFF/, "").trim();
  if (!trimmed) return { headers: [], records: [] };

  // Support JSON array upload
  if (trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) throw new Error("JSON must be an array of recipient objects.");
    const headers = [...new Set(parsed.flatMap((item) => (item && typeof item === "object" ? Object.keys(item) : [])))];
    const records = parsed
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        const obj = {};
        headers.forEach((h) => {
          obj[h] = item[h] !== undefined && item[h] !== null ? String(item[h]) : "";
        });
        return obj;
      });
    return { headers, records };
  }

  const matrix = parseCsvMatrix(trimmed);
  if (matrix.length === 0) return { headers: [], records: [] };

  const firstRow = matrix[0];
  const looksLikePlainEmails =
    firstRow.length === 1 && EMAIL_RE.test(firstRow[0].replace(/^.*<([^>]+)>$/, "$1").trim());

  if (looksLikePlainEmails) {
    const records = matrix
      .flat()
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const angleMatch = entry.match(/^(.*?)<([^>]+)>$/);
        if (angleMatch) {
          return {
            to_name: angleMatch[1].replace(/^["']|["']$/g, "").trim(),
            to_email: angleMatch[2].trim(),
          };
        }
        return { to_email: entry, to_name: "" };
      });
    return { headers: ["to_email", "to_name"], records };
  }

  const headers = firstRow.map((h, idx) => h || `column_${idx + 1}`);
  const records = matrix.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? "";
    });
    return obj;
  });
  return { headers, records };
};

const BulkEmailPanel = ({
  templates,
  selectedSlug,
  onSelectSlug,
  selectedTemplate,
  selectedSmtpId,
  variables,
  onChangeVariable,
  subject,
  onChangeSubject,
  rawHtml,
  onChangeRawHtml,
}) => {
  const [contentType, setContentType] = useState("template");
  const [sourceName, setSourceName] = useState("");
  const [headers, setHeaders] = useState([]);
  const [rawRecords, setRawRecords] = useState([]);
  const [columnMap, setColumnMap] = useState({
    to_email: "",
    to_name: "",
    cc: "",
    bcc: "",
    variables: {},
  });
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [bulkResult, setBulkResult] = useState(null);
  const fileInputRef = useRef(null);
  const streamControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      streamControllerRef.current?.abort();
    };
  }, []);

  const activeVariables = useMemo(() => {
    if (contentType === "template") {
      return selectedTemplate?.variables || [];
    }
    return [...new Set([...extractPlaceholders(subject), ...extractPlaceholders(rawHtml)])];
  }, [contentType, selectedTemplate, subject, rawHtml]);

  const autoMapColumns = (cols, varsList = activeVariables) => {
    const varMap = {};
    varsList.forEach((v) => {
      varMap[v] = findHeaderMatch(cols, [v]);
    });
    return {
      to_email: findHeaderMatch(cols, ["to_email", "email", "recipient_email", "mail", "e-mail"]),
      to_name: findHeaderMatch(cols, ["to_name", "name", "recipient_name", "full_name"]),
      cc: findHeaderMatch(cols, ["cc"]),
      bcc: findHeaderMatch(cols, ["bcc"]),
      variables: varMap,
    };
  };

  const handleTemplateSelect = (slug) => {
    onSelectSlug(slug);
    const tpl = templates.find((t) => t.slug === slug);
    if (headers.length > 0) {
      setColumnMap((prev) => ({
        ...prev,
        variables: autoMapColumns(headers, tpl?.variables || []).variables,
      }));
    }
  };

  const loadParsedData = (text, label) => {
    setError("");
    setBulkResult(null);
    try {
      const { headers: parsedHeaders, records } = parsePlainEmailsOrCsv(text);
      if (records.length === 0) {
        setError("No recipient rows were found in the provided input.");
        return;
      }
      setHeaders(parsedHeaders);
      setRawRecords(records);
      setColumnMap(autoMapColumns(parsedHeaders));
      setSourceName(label);
    } catch (err) {
      setError(err.message || "Failed to parse uploaded file.");
    }
  };

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      loadParsedData(String(evt.target?.result || ""), file.name);
    };
    reader.onerror = () => setError("Failed to read the selected file.");
    reader.readAsText(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleDownloadSampleCsv = () => {
    const varCols = activeVariables;
    const csvHeaders = ["to_email", "to_name", "cc", "bcc", ...varCols];
    const buildSampleRow = (idx) => {
      const base = [
        `recipient${idx}@example.com`,
        `Recipient ${idx}`,
        "",
        "",
      ];
      const varVals = varCols.map((v) => variables[v] || `Sample ${v} ${idx}`);
      return [...base, ...varVals].map(escapeCsvValue).join(",");
    };

    const csvContent = [
      csvHeaders.map(escapeCsvValue).join(","),
      buildSampleRow(1),
      buildSampleRow(2),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${contentType === "template" && selectedSlug ? selectedSlug : "bulk-recipients"}-sample.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const parsedRows = useMemo(() => {
    const seen = new Set();
    return rawRecords.map((row, idx) => {
      const email = (columnMap.to_email ? row[columnMap.to_email] : "").trim();
      const name = (columnMap.to_name ? row[columnMap.to_name] : "").trim();
      const cc = (columnMap.cc ? row[columnMap.cc] : "").trim();
      const bcc = (columnMap.bcc ? row[columnMap.bcc] : "").trim();

      const resolvedVars = {};
      activeVariables.forEach((v) => {
        const mappedCol = columnMap.variables[v] ?? findHeaderMatch(headers, [v]);
        const cellVal = mappedCol ? (row[mappedCol] ?? "").trim() : "";
        resolvedVars[v] = cellVal !== "" ? cellVal : (variables[v] || "");
      });
      // Preserve any extra unmapped CSV columns as optional template context
      headers.forEach((h) => {
        if (
          h !== columnMap.to_email &&
          h !== columnMap.to_name &&
          h !== columnMap.cc &&
          h !== columnMap.bcc &&
          !(h in resolvedVars) &&
          (row[h] ?? "").trim() !== ""
        ) {
          resolvedVars[h] = row[h].trim();
        }
      });

      const isValidEmail = EMAIL_RE.test(email);
      const emailKey = email.toLowerCase();
      const isDuplicate = isValidEmail && seen.has(emailKey);
      if (isValidEmail) seen.add(emailKey);

      let status = "valid";
      if (!isValidEmail) status = "invalid";
      else if (isDuplicate && skipDuplicates) status = "duplicate";

      return {
        idx,
        to_email: email,
        to_name: name || undefined,
        cc: cc || undefined,
        bcc: bcc || undefined,
        variables: resolvedVars,
        status,
      };
    });
  }, [rawRecords, columnMap, activeVariables, headers, variables, skipDuplicates]);

  const validRecipients = useMemo(
    () => parsedRows.filter((r) => r.status === "valid"),
    [parsedRows]
  );
  const invalidCount = useMemo(
    () => parsedRows.filter((r) => r.status === "invalid").length,
    [parsedRows]
  );
  const duplicateCount = useMemo(
    () => parsedRows.filter((r) => r.status === "duplicate").length,
    [parsedRows]
  );

  const handleRemoveRow = (rowIdx) => {
    setRawRecords((prev) => prev.filter((_, i) => i !== rowIdx));
  };

  const handleRemoveInvalid = () => {
    const keepIndices = new Set(parsedRows.filter((r) => r.status === "valid").map((r) => r.idx));
    setRawRecords((prev) => prev.filter((_, i) => keepIndices.has(i)));
  };

  const handleClear = () => {
    setSourceName("");
    setHeaders([]);
    setRawRecords([]);
    setPasteText("");
    setBulkResult(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleStopSending = () => {
    streamControllerRef.current?.abort();
  };

  const handleSendBulk = async () => {
    setError("");
    setBulkResult(null);

    if (validRecipients.length === 0) {
      setError("Upload or paste at least one valid recipient before sending.");
      return;
    }

    if (contentType === "raw" && (!subject.trim() || !rawHtml.trim())) {
      setError("Subject and HTML content are required for raw bulk email.");
      return;
    }

    const payloadRecipients = validRecipients.map(({ to_email, to_name, cc, bcc, variables: vars }) => ({
      to_email,
      to_name,
      cc,
      bcc,
      variables: vars,
    }));

    streamControllerRef.current?.abort();
    const controller = new AbortController();
    streamControllerRef.current = controller;

    const collectedResults = [];
    let completed = false;
    let streamCounts = { total: payloadRecipients.length, sent_count: 0, failed_count: 0 };

    setSending(true);
    setProgress({
      total: payloadRecipients.length,
      processed: 0,
      sent_count: 0,
      failed_count: 0,
      lastResult: null,
    });

    const onEvent = (event) => {
      if (event.type === "start") {
        streamCounts = { total: event.total, sent_count: 0, failed_count: 0 };
        setProgress({
          total: event.total,
          processed: 0,
          sent_count: 0,
          failed_count: 0,
          lastResult: null,
        });
      } else if (event.type === "progress") {
        if (event.result) {
          collectedResults.push(event.result);
        }
        streamCounts = {
          total: event.total,
          sent_count: event.sent_count,
          failed_count: event.failed_count,
        };
        setProgress({
          total: event.total,
          processed: event.processed,
          sent_count: event.sent_count,
          failed_count: event.failed_count,
          lastResult: event.result || null,
        });
      } else if (event.type === "complete") {
        completed = true;
        setBulkResult({
          total: event.total,
          sent_count: event.sent_count,
          failed_count: event.failed_count,
          results: collectedResults,
        });
      } else if (event.type === "error") {
        throw new Error(event.detail || "Bulk dispatch failed.");
      }
    };

    try {
      const streamFn =
        contentType === "template" ? sendAPI.sendBulkStream : sendAPI.sendBulkRawStream;
      const payload =
        contentType === "template"
          ? {
              template_slug: selectedSlug,
              smtp_config_id: selectedSmtpId || undefined,
              recipients: payloadRecipients,
              metadata: { source: sourceName || "dashboard-bulk-upload" },
            }
          : {
              subject: subject.trim(),
              html_body: rawHtml,
              smtp_config_id: selectedSmtpId || undefined,
              recipients: payloadRecipients,
              metadata: { source: sourceName || "dashboard-bulk-upload" },
            };

      await streamFn(payload, { onEvent, signal: controller.signal });

      if (!completed && collectedResults.length > 0) {
        setBulkResult({
          total: streamCounts.total,
          sent_count: streamCounts.sent_count,
          failed_count: streamCounts.failed_count,
          results: collectedResults,
        });
      }
    } catch (err) {
      if (collectedResults.length > 0) {
        setBulkResult({
          total: collectedResults.length,
          sent_count: streamCounts.sent_count,
          failed_count: streamCounts.failed_count,
          results: collectedResults,
        });
      }
      if (err.name === "AbortError") {
        setError(
          `Bulk dispatch stopped (${streamCounts.sent_count} sent, ${streamCounts.failed_count} failed).`
        );
      } else {
        const detail = err.response?.data?.detail;
        setError(
          typeof detail === "string"
            ? detail
            : Array.isArray(detail)
            ? detail.map((d) => d.msg || JSON.stringify(d)).join("; ")
            : err.message || "Bulk dispatch failed."
        );
      }
    } finally {
      if (streamControllerRef.current === controller) {
        streamControllerRef.current = null;
      }
      setSending(false);
      setProgress(null);
    }
  };

  const handleExportResults = () => {
    if (!bulkResult?.results?.length) return;
    const rows = [
      ["recipient", "status", "log_id", "message"].join(","),
      ...bulkResult.results.map((r) =>
        [r.recipient, r.status, r.log_id, r.message].map(escapeCsvValue).join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bulk-email-results-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Content Source Selector */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-[#F4F5F6] p-1 rounded-lg border border-[#EAECEF]">
            <button
              type="button"
              onClick={() => setContentType("template")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                contentType === "template" ? "bg-white text-gray-900 shadow-xs" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Use Template
            </button>
            <button
              type="button"
              onClick={() => setContentType("raw")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                contentType === "raw" ? "bg-white text-gray-900 shadow-xs" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Raw HTML
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#EAECEF] text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-1.5"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>{showPasteBox ? "Hide Paste Box" : "Paste CSV / Emails"}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#EAECEF] text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Sample CSV</span>
            </button>
          </div>
        </div>

        {contentType === "template" ? (
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
              Select Template
            </label>
            <select
              value={selectedSlug}
              onChange={(e) => handleTemplateSelect(e.target.value)}
              className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.name} ({t.slug})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                Subject (supports {"{{variable}}"} placeholders)
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => onChangeSubject(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-[#EAECEF] rounded-xl text-xs text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                placeholder="Hello {{to_name}}, important update"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                HTML Content (supports {"{{variable}}"} placeholders)
              </label>
              <textarea
                value={rawHtml}
                onChange={(e) => onChangeRawHtml(e.target.value)}
                rows={6}
                className="w-full p-4 bg-gray-900 border border-gray-800 rounded-xl text-xs font-mono text-blue-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Default / Fallback Variable Values */}
        {activeVariables.length > 0 && (
          <div className="bg-[#FAFAFA] border border-[#EAECEF] p-4 rounded-xl space-y-3">
            <div>
              <span className="text-xs font-semibold text-gray-800 uppercase tracking-wider block">
                Default / Fallback Variable Values
              </span>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Used automatically when a CSV column is missing or blank for a row.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeVariables.map((v) => (
                <div key={v}>
                  <label className="text-xs font-mono text-gray-600 font-bold block mb-1">{`{{${v}}}`}</label>
                  <input
                    type="text"
                    value={variables[v] || ""}
                    onChange={(e) => onChangeVariable(v, e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-[#EAECEF] rounded-lg text-xs text-gray-900 focus:outline-none"
                    placeholder={`Default ${v}`}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* File Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
          isDragging
            ? "border-blue-500 bg-blue-50/50"
            : "border-[#D9DDE3] bg-[#FAFAFA] hover:bg-gray-50 hover:border-gray-400"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt,.json"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <div className="flex flex-col items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-white border border-[#EAECEF] flex items-center justify-center text-gray-700">
            <Upload className="w-5 h-5" />
          </div>
          <div className="text-xs font-semibold text-gray-900">
            {sourceName ? (
              <span className="inline-flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                Loaded: {sourceName} ({rawRecords.length} rows)
              </span>
            ) : (
              "Click to upload or drag & drop a CSV / TXT / JSON file"
            )}
          </div>
          <p className="text-[11px] text-gray-500">
            Include a <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#EAECEF]">to_email</code> (or <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#EAECEF]">email</code>) column plus optional <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#EAECEF]">to_name</code>, <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#EAECEF]">cc</code>, <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#EAECEF]">bcc</code>, and template variable columns.
          </p>
        </div>
      </div>

      {/* Paste Box */}
      {showPasteBox && (
        <div className="bg-[#FAFAFA] border border-[#EAECEF] p-4 rounded-xl space-y-3">
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
            Paste CSV Data, JSON Array, or Email List (one per line)
          </label>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={5}
            className="w-full p-3 bg-white border border-[#EAECEF] rounded-xl text-xs font-mono text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            placeholder={`to_email,to_name,user_name\nalice@example.com,Alice,Alice\nbob@example.com,Bob,Bob`}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => loadParsedData(pasteText, "pasted-recipients")}
              disabled={!pasteText.trim()}
              className="px-3.5 py-1.5 rounded-lg bg-[#141517] hover:bg-zinc-800 text-white text-xs font-medium disabled:opacity-50"
            >
              Parse Pasted Recipients
            </button>
          </div>
        </div>
      )}

      {/* Column Mapping */}
      {headers.length > 0 && (
        <div className="bg-[#FAFAFA] border border-[#EAECEF] p-4 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-gray-800 uppercase tracking-wider">
              Column Mapping
            </span>
            <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span>Skip duplicate emails</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { key: "to_email", label: "Email Address *" },
              { key: "to_name", label: "Recipient Name" },
              { key: "cc", label: "CC" },
              { key: "bcc", label: "BCC" },
            ].map((field) => (
              <div key={field.key}>
                <label className="text-[11px] font-semibold text-gray-600 block mb-1">{field.label}</label>
                <select
                  value={columnMap[field.key]}
                  onChange={(e) =>
                    setColumnMap((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-[#EAECEF] rounded-lg text-xs text-gray-900"
                >
                  <option value="">-- Not mapped --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            {activeVariables.map((v) => (
              <div key={`var-${v}`}>
                <label className="text-[11px] font-mono font-semibold text-gray-600 block mb-1">{`{{${v}}}`}</label>
                <select
                  value={columnMap.variables[v] ?? findHeaderMatch(headers, [v])}
                  onChange={(e) =>
                    setColumnMap((prev) => ({
                      ...prev,
                      variables: { ...prev.variables, [v]: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-[#EAECEF] rounded-lg text-xs text-gray-900"
                >
                  <option value="">-- Use default --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Preview Table */}
      {parsedRows.length > 0 && (
        <div className="border border-[#EAECEF] rounded-xl overflow-hidden bg-white">
          <div className="px-4 py-3 bg-[#FAFAFA] border-b border-[#EAECEF] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900">
                <Users className="w-4 h-4 text-gray-500" />
                Recipient Preview
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                {validRecipients.length} ready
              </span>
              {invalidCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-medium">
                  {invalidCount} invalid
                </span>
              )}
              {duplicateCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                  {duplicateCount} duplicate
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {(invalidCount > 0 || duplicateCount > 0) && (
                <button
                  type="button"
                  onClick={handleRemoveInvalid}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white border border-[#EAECEF] text-gray-700 hover:bg-gray-50"
                >
                  Keep Only Valid
                </button>
              )}
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white border border-[#EAECEF] text-rose-600 hover:bg-rose-50 flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 sticky top-0 border-b border-[#EAECEF]">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Variables</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECEF]">
                {parsedRows.slice(0, 100).map((row) => (
                  <tr key={row.idx} className="hover:bg-gray-50/70">
                    <td className="px-3 py-2 text-gray-400 font-mono">{row.idx + 1}</td>
                    <td className="px-3 py-2 font-medium text-gray-900">{row.to_email || "—"}</td>
                    <td className="px-3 py-2 text-gray-600">{row.to_name || "—"}</td>
                    <td className="px-3 py-2 text-gray-500 font-mono text-[11px] max-w-xs truncate">
                      {Object.keys(row.variables).length > 0
                        ? Object.entries(row.variables)
                            .map(([k, val]) => `${k}=${val}`)
                            .join(", ")
                        : "—"}
                    </td>
                    <td className="px-3 py-2">
                      {row.status === "valid" && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                          Ready
                        </span>
                      )}
                      {row.status === "invalid" && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-medium">
                          Invalid email
                        </span>
                      )}
                      {row.status === "duplicate" && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-medium">
                          Duplicate
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.idx)}
                        className="text-gray-400 hover:text-rose-600 p-1"
                        title="Remove recipient"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {parsedRows.length > 100 && (
              <div className="px-4 py-2 text-[11px] text-gray-500 bg-gray-50 border-t border-[#EAECEF]">
                Showing first 100 rows of {parsedRows.length}. All {validRecipients.length} ready recipients will be sent.
              </div>
            )}
          </div>
        </div>
      )}

      {sending && progress && (
        <div className="border border-[#EAECEF] rounded-xl p-4 bg-[#FAFAFA] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-900">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>
                Sending Emails: {progress.processed} / {progress.total} (
                {progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0}%)
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium">
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {progress.sent_count} sent
              </span>
              {progress.failed_count > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  {progress.failed_count} failed
                </span>
              )}
              <button
                type="button"
                onClick={handleStopSending}
                className="px-2.5 py-0.5 rounded-md bg-white border border-[#EAECEF] text-rose-600 hover:bg-rose-50"
              >
                Stop
              </button>
            </div>
          </div>

          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#141517] transition-all duration-200"
              style={{
                width: `${
                  progress.total > 0
                    ? Math.min(100, Math.round((progress.processed / progress.total) * 100))
                    : 0
                }%`,
              }}
            />
          </div>

          {progress.lastResult && (
            <div className="text-[11px] text-gray-600 flex items-center justify-between gap-2">
              <span className="truncate">
                Last processed: <strong className="text-gray-900">{progress.lastResult.recipient}</strong>
              </span>
              <span
                className={
                  progress.lastResult.status === "sent"
                    ? "text-emerald-700 font-semibold shrink-0"
                    : "text-rose-700 font-semibold shrink-0"
                }
              >
                {progress.lastResult.status}
              </span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-semibold flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {bulkResult && (
        <div className="border border-[#EAECEF] rounded-xl overflow-hidden bg-white">
          <div className="px-4 py-3 bg-emerald-50/70 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>
                Bulk Dispatch Completed: {bulkResult.sent_count} sent, {bulkResult.failed_count} failed (Total {bulkResult.total})
              </span>
            </div>
            <button
              type="button"
              onClick={handleExportResults}
              className="px-2.5 py-1 rounded-md bg-white border border-emerald-200 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50 flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              <span>Export Results CSV</span>
            </button>
          </div>

          <div className="max-h-60 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 sticky top-0 border-b border-[#EAECEF]">
                <tr>
                  <th className="px-3 py-2">Recipient</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Log ID</th>
                  <th className="px-3 py-2">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECEF]">
                {(bulkResult.results || []).map((item) => (
                  <tr key={item.log_id || item.recipient}>
                    <td className="px-3 py-2 font-medium text-gray-900">{item.recipient}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          item.status === "sent"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-gray-500">{item.log_id}</td>
                    <td className="px-3 py-2 text-gray-600">{item.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleSendBulk}
        disabled={sending || validRecipients.length === 0}
        className="w-full bg-[#141517] hover:bg-zinc-800 text-white py-2.5 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {sending ? (
          <span>
            Dispatching {progress?.processed ?? 0} / {progress?.total ?? validRecipients.length} Emails...
          </span>
        ) : (
          <>
            <span>
              Dispatch Bulk Emails ({validRecipients.length} recipient{validRecipients.length === 1 ? "" : "s"})
            </span>
            <Send className="w-4 h-4" />
          </>
        )}
      </button>
    </div>
  );
};

export default BulkEmailPanel;
