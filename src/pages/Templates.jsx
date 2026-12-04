import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FileCode2,
  Plus,
  Search,
  Copy,
  Trash2,
  Edit3,
  Tag,
  Loader2,
  Info
} from "lucide-react";
import { templatesAPI } from "../services/api";
import TemplateGuideModal from "../components/TemplateGuideModal";
import { LoadingScreen } from "../shared";

const Templates = () => {
  const [templates, setTemplates] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const navigate = useNavigate();

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const res = await templatesAPI.list(category, search);
      setTemplates(res.data);
    } catch (err) {
      console.error("Failed to load templates:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, [category]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchTemplates();
  };

  const handleDuplicate = async (id) => {
    try {
      const res = await templatesAPI.duplicate(id);
      navigate(`/templates/${res.data.id}`);
    } catch (err) {
      alert("Failed to duplicate template: " + (err.response?.data?.detail || err.message));
    }
  };

  const handleDelete = async (id, name, isBuiltin) => {
    if (isBuiltin) {
      alert("System built-in templates cannot be deleted.");
      return;
    }

    if (window.confirm(`Are you sure you want to delete template "${name}"?`)) {
      try {
        await templatesAPI.delete(id);
        fetchTemplates();
      } catch (err) {
        alert(err.response?.data?.detail || "Failed to delete template");
      }
    }
  };

  const categories = [
    { label: "All Categories", value: "" },
    { label: "OTP", value: "otp" },
    { label: "Transactional", value: "transactional" },
    { label: "Notification", value: "notification" },
    { label: "Marketing", value: "marketing" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="portal-h1">Email Templates</h1>
          <p className="portal-subtitle">
            Manage HTML email templates with dynamic <code className="text-gray-800 font-mono text-xs bg-[#F4F5F6] px-1.5 py-0.5 rounded border border-[#EAECEF]">{"{{key_name}}"}</code> placeholders
          </p>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={() => setShowGuide(true)}
            className="px-3 py-2 rounded-lg bg-white border border-[#EAECEF] text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-1.5 text-xs font-medium"
            title="Template Generation Guide"
          >
            <Info className="w-4 h-4" />
            <span>Guide</span>
          </button>
          <Link
            to="/templates/new"
            className="bg-[#141517] hover:bg-zinc-800 text-white px-4 py-2 rounded-lg font-medium text-sm flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create Template</span>
          </Link>
        </div>
      </div>

      <TemplateGuideModal isOpen={showGuide} onClose={() => setShowGuide(false)} />

      {/* Filter and Search Bar */}
      <div className="bg-white border border-[#EAECEF] p-4 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#F4F5F6] p-1 rounded-lg w-full md:w-auto">
          {categories.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setCategory(cat.value)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                category === cat.value
                  ? "bg-[#141517] text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-[#EAECEF] rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#141517]"
          />
        </form>
      </div>

      {/* Grid of Templates */}
      {loading ? (
        <LoadingScreen label="Loading templates" />
      ) : templates.length === 0 ? (
        <div className="text-center py-16 bg-white border border-dashed border-[#EAECEF] rounded-xl text-gray-400">
          <FileCode2 className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="font-medium text-sm text-gray-700">No templates found</p>
          <p className="text-xs text-gray-400 mt-1">Try adjusting your filters or create a new template.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-white border border-[#EAECEF] rounded-xl p-5 flex flex-col justify-between hover:border-gray-300 transition-colors group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase px-2 py-0.5 rounded-md bg-[#F4F5F6] text-gray-700 border border-[#EAECEF]">
                    <Tag className="w-3 h-3 text-gray-500" />
                    <span>{tpl.category}</span>
                  </span>

                  {tpl.is_builtin && (
                    <span className="text-[11px] font-medium uppercase px-2 py-0.5 rounded-md bg-[#FAFAFA] text-gray-600 border border-[#EAECEF]">
                      Built-In
                    </span>
                  )}
                </div>

                <h3 className="font-semibold text-base text-gray-900">
                  {tpl.name}
                </h3>
                <p className="text-xs font-mono text-gray-400 mb-3 truncate">
                  slug: <span className="text-gray-700 font-medium">{tpl.slug}</span>
                </p>

                <p className="text-xs text-gray-600 bg-[#FAFAFA] p-3 rounded-lg border border-[#EAECEF] mb-4 line-clamp-2">
                  <span className="text-gray-400 font-medium">Subject: </span>
                  {tpl.subject}
                </p>

                <div className="mb-4">
                  <span className="text-[11px] font-medium text-gray-400 block mb-1.5">
                    Dynamic Keys ({tpl.variables.length}):
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {tpl.variables.map((v) => (
                      <span
                        key={v}
                        className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F4F5F6] border border-[#EAECEF] text-gray-800"
                      >
                        {`{{${v}}}`}
                      </span>
                    ))}
                    {tpl.variables.length === 0 && (
                      <span className="text-[11px] text-gray-400">None</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EAECEF] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/templates/${tpl.id}`}
                    className="px-3 py-1.5 rounded-lg bg-[#141517] text-white hover:bg-zinc-800 transition-colors text-xs font-medium flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Link>

                  <button
                    onClick={() => handleDuplicate(tpl.id)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#EAECEF] text-gray-700 hover:bg-gray-50 transition-colors text-xs font-medium flex items-center gap-1"
                    title="Duplicate Template"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                </div>

                {!tpl.is_builtin && (
                  <button
                    onClick={() => handleDelete(tpl.id, tpl.name, tpl.is_builtin)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-all text-xs"
                    title="Delete Template"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Templates;
