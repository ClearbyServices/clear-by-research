"use client";

import { CRM, Lead, STATUSES } from "../../types/crm";
import { Flame, MessageCircle, Mail, SlidersHorizontal } from "lucide-react";

interface LeadListTabProps {
  filteredLeads: Lead[];
  crms: CRM[];
  isAdmin: boolean;
  updateLeadStatus: (
    id: string,
    status: string,
    tableName?: "leads" | "google_ads_leads"
  ) => void;
  reassignLead: (
    id: string,
    newCrmId: string,
    tableName?: "leads" | "google_ads_leads"
  ) => void;
  setActionModal: (
    modal: { type: "whatsapp" | "email"; lead: Lead } | null
  ) => void;
  onSelectLead?: (lead: Lead) => void;
  selectedIds?: string[];
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: () => void;
}

const getStatusBadgeClass = (status: string) => {
  switch (status) {
    case "Converted":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Quoted":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "Contacted":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "Follow-up":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Not Interested":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-gray-100 text-slate-700 border-gray-200";
  }
};

export default function LeadListTab({
  filteredLeads,
  crms,
  isAdmin,
  updateLeadStatus,
  reassignLead,
  setActionModal,
  onSelectLead,
  selectedIds = [],
  onToggleSelect,
  onToggleSelectAll,
}: LeadListTabProps) {
  const showBulk = Boolean(onToggleSelect && onToggleSelectAll);
  const allSelected =
    filteredLeads.length > 0 &&
    filteredLeads.every((lead) => selectedIds.includes(lead.id));

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
      <table className="w-full text-left border-collapse min-w-[820px]">
        <thead>
          <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider border-b border-gray-200">
            {showBulk && (
              <th scope="col" className="p-4 w-10">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  aria-label="Select all visible leads"
                  className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                />
              </th>
            )}
            <th scope="col" className="p-4 font-semibold">
              Date
            </th>
            <th scope="col" className="p-4 font-semibold">
              Client Info
            </th>
            <th scope="col" className="p-4 font-semibold">
              Service &amp; Source
            </th>
            <th scope="col" className="p-4 font-semibold">
              Status
            </th>
            <th scope="col" className="p-4 font-semibold">
              Assigned To
            </th>
            <th scope="col" className="p-4 font-semibold">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {filteredLeads.length === 0 && (
            <tr>
              <td
                colSpan={showBulk ? 7 : 6}
                className="p-8 text-center text-gray-400 text-sm"
              >
                No leads found.
              </td>
            </tr>
          )}
          {filteredLeads.map((lead) => {
            const currentStatus = lead.status || "Fresh";
            const previewNote = (lead.notes || lead.message || "").trim();
            const isAdsLead = lead.table_name === "google_ads_leads";

            return (
              <tr
                key={lead.id}
                className="hover:bg-gray-50/80 transition-colors align-top"
              >
                {showBulk && (
                  <td className="p-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(lead.id)}
                      onChange={() => onToggleSelect?.(lead.id)}
                      aria-label={`Select ${lead.name}`}
                      className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                    />
                  </td>
                )}
                <td className="p-4 whitespace-nowrap">
                  <span className="text-xs font-bold text-gray-600">
                    {new Date(lead.created_at).toLocaleDateString()}
                  </span>
                </td>
                <td className="p-4">
                  <button
                    type="button"
                    onClick={() => onSelectLead?.(lead)}
                    className="font-bold text-slate-800 hover:text-indigo-600 text-sm text-left cursor-pointer transition-colors"
                  >
                    {lead.name}
                  </button>
                  <p className="text-xs text-gray-600 mt-0.5">{lead.phone}</p>
                  {lead.email && (
                    <p className="text-xs text-gray-500 mt-0.5">{lead.email}</p>
                  )}
                  {previewNote && (
                    <p
                      className="text-xs text-slate-500 mt-1.5 max-w-xs line-clamp-2 italic"
                      title={previewNote}
                    >
                      &ldquo;{previewNote}&rdquo;
                    </p>
                  )}
                </td>
                <td className="p-4">
                  <p className="font-medium text-slate-800 text-sm">
                    {lead.service}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="text-xs text-gray-500">
                      {lead.source || "Website"}
                    </span>
                    {isAdsLead && (
                      <span className="text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">
                        Ads Table
                      </span>
                    )}
                  </div>
                  {lead.priority === "High" && (
                    <span className="text-[10px] text-red-600 font-bold mt-1 inline-flex items-center gap-1 uppercase tracking-wider">
                      <Flame className="w-3 h-3" /> High
                    </span>
                  )}
                </td>
                <td className="p-4">
                  <select
                    aria-label={`Change status for ${lead.name}`}
                    value={currentStatus}
                    onChange={(e) =>
                      updateLeadStatus(lead.id, e.target.value, lead.table_name)
                    }
                    className={`border text-xs font-semibold rounded-md py-1.5 px-2.5 outline-none cursor-pointer transition-colors ${getStatusBadgeClass(
                      currentStatus
                    )}`}
                  >
                    {STATUSES.map((s: string) => (
                      <option
                        key={s}
                        value={s}
                        className="bg-white text-slate-800"
                      >
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-4">
                  {isAdmin ? (
                    <select
                      aria-label={`Assign ${lead.name} to team member`}
                      value={lead.assigned_to || ""}
                      onChange={(e) =>
                        reassignLead(lead.id, e.target.value, lead.table_name)
                      }
                      className="bg-gray-100 border border-gray-200 text-xs font-medium rounded-md py-1.5 px-2.5 outline-none cursor-pointer text-slate-700"
                    >
                      <option value="">Unassigned</option>
                      {crms.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs font-medium text-slate-700">
                      {crms.find((c) => c.id === lead.assigned_to)?.name ||
                        "Unassigned"}
                    </span>
                  )}
                </td>
                <td className="p-4">
                  <div className="flex gap-1.5">
                    {onSelectLead && (
                      <button
                        type="button"
                        onClick={() => onSelectLead(lead)}
                        aria-label={`Open details for ${lead.name}`}
                        className="p-2 rounded-full bg-gray-100 hover:bg-indigo-600 hover:text-white text-gray-500 transition-colors cursor-pointer"
                        title="Edit Details & Notes"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setActionModal({ type: "whatsapp", lead })
                      }
                      aria-label={`WhatsApp ${lead.name}`}
                      className={`p-2 rounded-full transition-colors cursor-pointer ${
                        lead.whatsapp_contacted
                          ? "bg-green-100 text-green-600"
                          : "bg-gray-100 hover:bg-green-600 hover:text-white text-gray-500"
                      }`}
                      title="WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionModal({ type: "email", lead })}
                      aria-label={`Email ${lead.name}`}
                      className={`p-2 rounded-full transition-colors cursor-pointer ${
                        lead.email_sent
                          ? "bg-blue-100 text-blue-600"
                          : "bg-gray-100 hover:bg-blue-600 hover:text-white text-gray-500"
                      }`}
                      title="Email"
                    >
                      <Mail className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}