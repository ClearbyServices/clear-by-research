"use client";

import { useState, useEffect } from "react";
import {
  X,
  MessageCircle,
  Mail,
  Phone,
  Calendar,
  Save,
  Flame,
  Database,
} from "lucide-react";
import { CRM, Lead, STATUSES, PRIORITIES } from "@/types/crm";

interface LeadDetailDrawerProps {
  lead: Lead | null;
  crms: CRM[];
  isAdmin: boolean;
  onClose: () => void;
  onSave: (
    lead: Lead,
    updates: {
      status: string;
      priority: string;
      service: string;
      assigned_to: string;
      notes: string;
    }
  ) => Promise<void>;
  onOpenAction: (type: "whatsapp" | "email", lead: Lead) => void;
}

export default function LeadDetailDrawer({
  lead,
  crms,
  isAdmin,
  onClose,
  onSave,
  onOpenAction,
}: LeadDetailDrawerProps) {
  const [status, setStatus] = useState("Fresh");
  const [priority, setPriority] = useState("Medium");
  const [service, setService] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!lead) return;
    setStatus(lead.status || "Fresh");
    setPriority(lead.priority || "Medium");
    setService(lead.service || "");
    setAssignedTo(lead.assigned_to || "");
    setNotes(lead.notes || lead.message || "");
  }, [lead]);

  if (!lead) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(lead, {
        status,
        priority,
        service: service.trim(),
        assigned_to: assignedTo,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  const tableLabel =
    lead.table_name === "google_ads_leads" ? "google_ads_leads" : "leads";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-lead-title"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/60">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="drawer-lead-title"
                className="text-xl font-extrabold text-slate-900 truncate"
              >
                {lead.name}
              </h2>
              {priority === "High" && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-50 text-red-700 border border-red-200">
                  <Flame className="w-3 h-3" /> High
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {new Date(lead.created_at).toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1 font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                <Database className="w-3 h-3" />
                {tableLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close lead drawer"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Contact Snapshot & Quick Actions */}
          <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Phone className="w-3.5 h-3.5 text-indigo-600" />
                {lead.phone || "No phone"}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium truncate">
                <Mail className="w-3.5 h-3.5 text-indigo-600" />
                {lead.email || "No email"}
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onOpenAction("whatsapp", lead)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  lead.whatsapp_contacted
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white"
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {lead.whatsapp_contacted ? "WhatsApp Logged" : "Send WhatsApp"}
              </button>
              <button
                type="button"
                onClick={() => onOpenAction("email", lead)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  lead.email_sent
                    ? "bg-blue-100 text-blue-800 border border-blue-200"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                {lead.email_sent ? "Email Logged" : "Send Email"}
              </button>
            </div>
          </div>

          {/* Editable Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="drawer-status"
                className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
              >
                Status
              </label>
              <select
                id="drawer-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 text-sm bg-white outline-none focus:border-indigo-600"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="drawer-priority"
                className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
              >
                Priority
              </label>
              <select
                id="drawer-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 text-sm bg-white outline-none focus:border-indigo-600"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="drawer-service"
              className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
            >
              Service / Requirement
            </label>
            <input
              id="drawer-service"
              type="text"
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="w-full border border-slate-200 rounded-xl p-2.5 text-sm outline-none focus:border-indigo-600"
            />
          </div>

          {isAdmin && (
            <div>
              <label
                htmlFor="drawer-assign"
                className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
              >
                Assigned Team Member
              </label>
              <select
                id="drawer-assign"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 text-sm bg-white outline-none focus:border-indigo-600"
              >
                <option value="">Unassigned</option>
                {crms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="drawer-notes"
              className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
            >
              Internal Notes &amp; Research Brief
            </label>
            <textarea
              id="drawer-notes"
              rows={6}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add call outcomes, follow-up dates, quote details..."
              className="w-full border border-slate-200 rounded-xl p-3 text-sm outline-none focus:border-indigo-600"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}