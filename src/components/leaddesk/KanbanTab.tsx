"use client";

import { useState } from "react";
import { CRM, Lead, STATUSES } from "@/types/crm";

interface KanbanTabProps {
  filteredLeads: Lead[];
  crms: CRM[];
  updateLeadStatus: (
    id: string,
    status: string,
    tableName?: "leads" | "google_ads_leads"
  ) => void;
}

export default function KanbanTab({
  filteredLeads,
  crms,
  updateLeadStatus,
}: KanbanTabProps) {
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  return (
    <div className="flex gap-5 overflow-x-auto h-full pb-4">
      {STATUSES.map((status) => {
        const columnLeads = filteredLeads.filter(
          (l) => (l.status || "Fresh") === status
        );
        const isOver = dragOverStatus === status;

        return (
          <div
            key={status}
            className={`rounded-xl p-4 w-80 shrink-0 flex flex-col border transition-colors ${
              isOver
                ? "bg-indigo-50/70 border-indigo-400"
                : "bg-gray-100 border-gray-200/70"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverStatus !== status) setDragOverStatus(status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setDragOverStatus(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverStatus(null);
              setDraggingId(null);
              const id = e.dataTransfer.getData("id");
              const targetLead = filteredLeads.find((l) => l.id === id);
              if (
                id &&
                targetLead &&
                (targetLead.status || "Fresh") !== status
              ) {
                updateLeadStatus(id, status, targetLead.table_name);
              }
            }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-700 uppercase tracking-wider text-xs">
                {status}
              </h3>
              <span className="bg-white shadow-sm text-slate-600 text-xs py-1 px-2.5 rounded-full font-bold tabular-nums">
                {columnLeads.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 pb-10">
              {columnLeads.length === 0 ? (
                <div
                  className={`border-2 border-dashed rounded-lg p-6 text-center text-xs font-medium transition-colors ${
                    isOver
                      ? "border-indigo-300 text-indigo-600 bg-white/60"
                      : "border-gray-200 text-gray-400"
                  }`}
                >
                  Drop leads here
                </div>
              ) : (
                columnLeads.map((lead) => (
                  <div
                    key={lead.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("id", lead.id);
                      setDraggingId(lead.id);
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverStatus(null);
                    }}
                    className={`bg-white p-4 rounded-lg shadow-sm border cursor-grab active:cursor-grabbing transition-all ${
                      draggingId === lead.id
                        ? "opacity-50 border-indigo-400"
                        : "border-gray-200 hover:border-indigo-400"
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[10px] text-gray-500 font-medium">
                        {new Date(lead.created_at).toLocaleDateString()}
                      </span>
                      {lead.priority === "High" && (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-red-500"
                          title="High Priority"
                        />
                      )}
                    </div>
                    <p className="font-bold text-slate-800 text-sm">
                      {lead.name}
                    </p>
                    <p className="text-xs text-gray-600 mt-1 truncate">
                      {lead.service}
                    </p>
                    <div className="mt-3 pt-3 border-t border-gray-100 flex justify-between items-center gap-2">
                      <span className="text-[11px] font-medium text-gray-500 truncate">
                        {crms.find((c) => c.id === lead.assigned_to)?.name ||
                          "Unassigned"}
                      </span>
                      <span className="text-[10px] uppercase font-bold bg-gray-100 px-2 py-1 rounded text-gray-600 shrink-0">
                        {lead.source || "Website"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}