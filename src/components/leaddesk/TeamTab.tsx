import { CRM, Lead } from "@/types/crm";
import { Pencil, Trash2, Mail, Phone, Plus } from "lucide-react";

interface TeamTabProps {
  crms: CRM[];
  leads: Lead[];
  setEditingCrm: (crm: CRM | null) => void;
  setShowCrmModal: (show: boolean) => void;
  deleteCrm: (id: string, name: string) => void;
}

export default function TeamTab({
  crms,
  leads,
  setEditingCrm,
  setShowCrmModal,
  deleteCrm,
}: TeamTabProps) {
  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            Team Accounts &amp; Logins
          </h2>
          <p className="text-sm text-gray-500">
            Manage team credentials and system access.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingCrm(null);
            setShowCrmModal(true);
          }}
          className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Team Member
        </button>
      </div>

      {crms.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-sm text-gray-500">
          No team members added yet. Click &ldquo;Add Team Member&rdquo; above
          to create an account.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {crms.map((crm) => {
            const assignedCount = leads.filter(
              (l) => l.assigned_to === crm.id
            ).length;

            return (
              <div
                key={crm.id}
                className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex items-start gap-4 hover:border-indigo-200 transition-colors"
              >
                <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xl shrink-0">
                  {(crm.name || "?").charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-bold text-lg text-slate-800 truncate">
                      {crm.name}
                    </h3>
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCrm(crm);
                          setShowCrmModal(true);
                        }}
                        aria-label={`Edit ${crm.name}`}
                        className="text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 p-1.5 rounded-lg transition-colors cursor-pointer"
                        title="Edit Team Member"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {crm.email !== "admin@clearby.com" && (
                        <button
                          type="button"
                          onClick={() => deleteCrm(crm.id, crm.name)}
                          aria-label={`Delete ${crm.name}`}
                          className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-colors cursor-pointer"
                          title="Delete Team Member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-indigo-600 font-medium mb-2.5">
                    {crm.role}
                  </p>

                  <div className="space-y-1 text-xs text-gray-600">
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{crm.email}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{crm.phone}</span>
                    </p>
                  </div>

                  <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
                    <span className="text-xs font-medium text-gray-500">
                      Active Leads Assigned
                    </span>
                    <span className="bg-indigo-50 text-indigo-700 py-1 px-3 rounded-full text-xs font-bold tabular-nums">
                      {assignedCount} {assignedCount === 1 ? "Lead" : "Leads"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}