import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  CheckCircle2,
  XCircle,
  FileCode2,
  Server,
  AppWindow,
  Send,
  Plus,
  RefreshCw,
  TrendingUp,
  ArrowRight,
  Key,
} from "lucide-react";
import { logsAPI } from "../services/api";
import { StatCard } from "../shared";

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [templateCount, setTemplateCount] = useState(0);
  const [appCount, setAppCount] = useState(0);
  const [activeSMTP, setActiveSMTP] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const res = await logsAPI.summary();
      const d = res.data || {};
      setStats({
        total_emails: d.total_emails ?? 0,
        total_sent: d.total_sent ?? 0,
        total_failed: d.total_failed ?? 0,
        sent_today: d.sent_today ?? 0,
        success_rate: d.success_rate ?? 100,
      });
      setRecentLogs(d.recent_logs || []);
      setTemplateCount(d.template_count ?? 0);
      setAppCount(d.app_count ?? 0);
      setActiveSMTP(d.active_smtp || null);
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 h-36 rounded-xl bg-gray-100 animate-pulse" />
          <div className="lg:col-span-7 h-36 rounded-xl bg-gray-100 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <StatCard key={i} title="" value="" loading />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="portal-h1">Email Overview</h1>
        <p className="portal-subtitle">
          Delivery throughput, connected mail apps, and SMTP gateway activity
        </p>
      </div>

      {/* Top Quick-Action Pastel Strip */}
      <section className="space-y-3">
        <h2 className="portal-h2 text-gray-500">Messaging Hub</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Link
            to="/send"
            className="lg:col-span-5 banner-pastel-lavender rounded-xl p-5 flex flex-col justify-between min-h-[144px] hover:border-gray-300 transition-colors group"
          >
            <div className="w-8 h-8 rounded-lg bg-white/80 border border-[#EAECEF] flex items-center justify-center text-gray-700">
              <Send className="w-4 h-4" />
            </div>
            <div className="pt-4 flex items-end justify-between gap-3">
              <p className="text-sm font-medium text-gray-900 leading-snug">
                Compose Templated &amp; Raw HTML Email Dispatches
              </p>
              <ArrowRight className="w-4 h-4 text-gray-500 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>
          </Link>

          <Link
            to="/apps"
            className="lg:col-span-7 banner-pastel-sand rounded-xl p-5 flex flex-col justify-between min-h-[144px] hover:border-gray-300 transition-colors group"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900">
                  Connect Client Apps &amp; OTP Delivery
                </h2>
                <p className="text-xs text-gray-600 mt-1 max-w-md">
                  Issue scoped API credentials to trigger transactional emails and 6-digit OTP verification codes.
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/75 border border-[#E6D7B7] flex items-center justify-center text-gray-800 shrink-0">
                <Key className="w-4 h-4" />
              </div>
            </div>
            <div className="pt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900">
              <span>Manage API Keys</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Link>
        </div>
      </section>

      {/* Editorial Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            Email Delivery &amp; Gateway Telemetry
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Real-time mail dispatch metrics, delivery rates, and SMTP gateway health.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={loadDashboardData}
            className="p-2 rounded-lg bg-white border border-[#EAECEF] text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <Link
            to="/templates/new"
            className="bg-white border border-[#EAECEF] hover:bg-gray-50 text-gray-800 px-3.5 py-2 rounded-lg font-medium text-xs flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Template</span>
          </Link>
          <Link
            to="/send"
            className="bg-[#141517] hover:bg-zinc-800 text-white px-3.5 py-2 rounded-lg font-medium text-xs flex items-center gap-1.5 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Email</span>
          </Link>
        </div>
      </div>

      {/* Active Gateway Status Banner */}
      {activeSMTP ? (
        <div className="bg-white border border-[#EAECEF] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F4F5F6] border border-[#EAECEF] text-gray-700 flex items-center justify-center shrink-0">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-gray-900 text-sm">{activeSMTP.name}</h3>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {activeSMTP.test_status || "Active Gateway"}
                </span>
                {activeSMTP.is_default && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F4F5F6] text-gray-700 border border-[#EAECEF]">
                    Default
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 font-mono mt-0.5">
                {activeSMTP.host}:{activeSMTP.port} · From:{" "}
                <span className="text-gray-800 font-medium">
                  {activeSMTP.from_name} &lt;{activeSMTP.from_email}&gt;
                </span>
              </p>
            </div>
          </div>
          <Link
            to="/settings"
            className="bg-white hover:bg-gray-50 text-gray-700 border border-[#EAECEF] font-medium px-3.5 py-1.5 rounded-lg text-xs transition-colors self-start md:self-auto"
          >
            Manage Gateway Settings →
          </Link>
        </div>
      ) : (
        <div className="banner-pastel-sand rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Server className="w-4 h-4 text-gray-800 shrink-0" />
            <div>
              <p className="font-semibold text-sm text-gray-900">No Active SMTP Gateway Configured</p>
              <p className="text-xs text-gray-600">
                Configure Hostinger or custom mail credentials in Settings to start dispatching emails.
              </p>
            </div>
          </div>
          <Link
            to="/settings"
            className="bg-[#141517] text-white font-medium px-3.5 py-2 rounded-lg text-xs hover:bg-zinc-800 transition-colors shrink-0"
          >
            Configure Gateway
          </Link>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Dispatched"
          value={(stats?.total_sent ?? 0).toLocaleString()}
          icon={Mail}
          subtitle={`${stats?.sent_today || 0} sent today`}
        />
        <StatCard
          title="Delivery Success Rate"
          value={`${stats?.success_rate ?? 100}%`}
          icon={TrendingUp}
          subtitle={`${stats?.total_failed || 0} failed deliveries`}
        />
        <StatCard
          title="Active Templates"
          value={(templateCount ?? 0).toLocaleString()}
          icon={FileCode2}
          subtitle="HTML dispatch blueprints"
        />
        <StatCard
          title="Connected Apps"
          value={(appCount ?? 0).toLocaleString()}
          icon={AppWindow}
          subtitle="Integrated via API keys"
        />
      </div>

      {/* Recent Dispatches Table */}
      <div className="bg-white border border-[#EAECEF] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAECEF]">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Recent Email Deliveries</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Latest dispatched messages across connected applications
            </p>
          </div>
          <Link to="/logs" className="text-xs font-medium text-gray-600 hover:text-gray-900">
            View Full Audit Logs →
          </Link>
        </div>

        {recentLogs.length === 0 ? (
          <div className="text-center py-12 text-gray-400 text-sm">
            No email dispatches recorded yet. Use <strong className="text-gray-700">Send Email</strong> to send a test message.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAFAFA] text-[11px] uppercase font-medium text-gray-500 border-b border-[#EAECEF]">
                <tr>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Application</th>
                  <th className="px-5 py-3">Recipient</th>
                  <th className="px-5 py-3">Subject</th>
                  <th className="px-5 py-3">Dispatched At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECEF]">
                {recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      {log.status === "sent" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Sent</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3" />
                          <span>Failed</span>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-gray-900 text-xs">
                      {log.app_name || "Dashboard Direct"}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-gray-900">
                      {log.recipient_email}
                    </td>
                    <td className="px-5 py-3.5 text-gray-600 truncate max-w-xs">
                      {log.subject}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-gray-500 tabular-nums">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
