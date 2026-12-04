import React, { useEffect, useState } from "react";
import {
  History,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  Eye,
  Loader2,
  Key
} from "lucide-react";
import { logsAPI } from "../services/api";
import { PaginationBar, LoadingScreen } from "../shared";

const Logs = () => {
  const [logs, setLogs] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await logsAPI.list({
        status: statusFilter || undefined,
        search: search || undefined,
        limit: 100,
      });
      setLogs(res.data);
    } catch (err) {
      console.error("Failed to fetch email logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchLogs();
  };

  const paginatedLogs = logs.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] lg:h-[calc(100vh-6.5rem)] gap-4 overflow-hidden">
      <div className="shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="portal-h1">Email Audit Logs</h1>
          <p className="portal-subtitle">
            Complete audit trail of all email dispatches, originating API keys, connected apps, and SMTP delivery status
          </p>
        </div>
        <button
          onClick={fetchLogs}
          className="bg-white border border-[#EAECEF] text-gray-700 hover:bg-gray-50 px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-gray-900" : ""}`} />
          <span>Refresh Audit Logs</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="shrink-0 bg-white border border-[#EAECEF] p-3.5 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-1 bg-[#F4F5F6] p-1 rounded-lg">
          {["", "sent", "failed"].map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                statusFilter === st
                  ? "bg-[#141517] text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {st === "" ? "All Logs" : st}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipient, CC, BCC, app..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-[#EAECEF] rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#141517]"
          />
        </form>
      </div>

      {/* Logs Table */}
      <div className="flex-1 min-h-0 flex flex-col bg-white border border-[#EAECEF] rounded-xl overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
          {loading ? (
            <LoadingScreen label="Loading audit logs" />
          ) : paginatedLogs.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <History className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="font-medium text-sm text-gray-700">No logs found</p>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#FAFAFA] text-[11px] uppercase font-medium text-gray-500 border-b border-[#EAECEF]">
                <tr>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Application</th>
                  <th className="px-5 py-3">Recipient</th>
                  <th className="px-5 py-3">Subject</th>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECEF]">
                {paginatedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      {log.status === "sent" ? (
                        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Sent</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Failed</span>
                        </span>
                      )}
                    </td>

                    {/* Application Name Column */}
                    <td className="px-5 py-3.5">
                      <span className="font-bold text-gray-900 text-xs block">{log.app_name || "Dashboard Direct"}</span>
                    </td>

                    <td className="px-5 py-3.5 font-semibold text-gray-900">
                      <div>{log.recipient_email}</div>
                      {log.recipient_name && (
                        <span className="block text-xs text-gray-400 font-normal">
                          {log.recipient_name}
                        </span>
                      )}
                      {(log.cc || log.bcc) && (
                        <div className="flex items-center space-x-1.5 mt-1">
                          {log.cc && (
                            <span className="inline-block text-[11px] bg-blue-50 text-blue-700 border border-blue-100 px-1.5 py-0.2 rounded font-medium" title={`CC: ${log.cc}`}>
                              CC
                            </span>
                          )}
                          {log.bcc && (
                            <span className="inline-block text-[11px] bg-purple-50 text-purple-700 border border-purple-100 px-1.5 py-0.2 rounded font-medium" title={`BCC: ${log.bcc}`}>
                              BCC
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-gray-600 max-w-xs truncate">
                      {log.subject}
                    </td>

                    <td className="px-5 py-3.5 text-xs text-gray-500 font-mono">
                      {new Date(log.created_at).toLocaleString()}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="p-1.5 rounded-lg bg-gray-100 text-gray-600 hover:text-gray-900 hover:bg-gray-200 transition-all"
                        title="View Metadata & Key Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <PaginationBar
          currentPage={currentPage}
          totalItems={logs.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(n) => {
            setItemsPerPage(n);
            setCurrentPage(1);
          }}
          itemLabel="logs"
          pageSizeOptions={[15, 25, 50, 100]}
          loading={loading}
        />
      </div>

      {/* Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#EAECEF] p-6 rounded-xl max-w-lg w-full space-y-4">
            <div className="flex items-center justify-between border-b border-[#EAECEF] pb-3">
              <h3 className="font-semibold text-gray-900 text-base">Email Log &amp; API Key Detail</h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-gray-400 hover:text-gray-700 text-xs font-medium"
              >
                ✕ Close
              </button>
            </div>

            <div className="space-y-3 text-xs text-gray-700">
              <div>
                <span className="text-gray-400 font-medium uppercase block">Log ID:</span>
                <span className="font-mono text-gray-900 font-medium">{selectedLog.id}</span>
              </div>

              {/* Application & API Key Section */}
              <div className="banner-pastel-lavender p-3 rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-gray-900 font-semibold text-xs">
                  <Key className="w-3.5 h-3.5 text-gray-700" />
                  <span>Sender Application: {selectedLog.app_name || "Dashboard Direct"}</span>
                </div>
                <div className="font-mono text-[11px] text-gray-700">
                  <span className="font-semibold">X-API-Key: </span>
                  {selectedLog.api_key ? (
                    <span className="font-semibold bg-white px-1.5 py-0.5 rounded border border-[#EAECEF]">{selectedLog.api_key}</span>
                  ) : (
                    <span className="text-gray-500 font-normal">N/A (Sent via Dashboard UI)</span>
                  )}
                </div>
              </div>

              {/* SMTP Gateway Section */}
              <div className="bg-[#FAFAFA] border border-[#EAECEF] p-3 rounded-xl space-y-1">
                <div className="font-semibold text-gray-900 text-xs">
                  SMTP Gateway: {selectedLog.smtp_name || "Default Gateway"}
                </div>
                <div className="font-mono text-[11px] text-gray-600">
                  From: {selectedLog.smtp_from_email || "System Default"}
                </div>
              </div>

              <div>
                <span className="text-gray-400 font-bold uppercase block">Recipient (To):</span>
                <span className="font-semibold text-gray-900">{selectedLog.recipient_email} {selectedLog.recipient_name ? `(${selectedLog.recipient_name})` : ""}</span>
              </div>

              {selectedLog.cc && (
                <div className="bg-blue-50/50 border border-blue-100 p-2.5 rounded-xl">
                  <span className="text-blue-700 font-bold uppercase text-[11px] block">CC (Carbon Copy):</span>
                  <span className="font-mono text-xs text-blue-900 break-all">{selectedLog.cc}</span>
                </div>
              )}

              {selectedLog.bcc && (
                <div className="bg-purple-50/50 border border-purple-100 p-2.5 rounded-xl">
                  <span className="text-purple-700 font-bold uppercase text-[11px] block">BCC (Blind Carbon Copy):</span>
                  <span className="font-mono text-xs text-purple-900 break-all">{selectedLog.bcc}</span>
                </div>
              )}

              <div>
                <span className="text-gray-400 font-bold uppercase block">Subject:</span>
                <span className="text-gray-900">{selectedLog.subject}</span>
              </div>

              <div>
                <span className="text-gray-400 font-bold uppercase block">Status:</span>
                <span className={selectedLog.status === "sent" ? "text-emerald-600 font-bold" : "text-rose-600 font-bold"}>
                  {selectedLog.status.toUpperCase()}
                </span>
              </div>

              {selectedLog.error_message && (
                <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl text-rose-700 font-mono">
                  <span className="font-bold block mb-1">Error Message:</span>
                  {selectedLog.error_message}
                </div>
              )}

              <div>
                <span className="text-gray-400 font-bold uppercase block">Metadata:</span>
                <pre className="bg-gray-900 p-3 rounded-xl font-mono text-blue-300 overflow-x-auto">
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Logs;
