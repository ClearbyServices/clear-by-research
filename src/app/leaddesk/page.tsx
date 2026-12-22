"use client";

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useSyncExternalStore,
} from "react";
import {
  LayoutDashboard,
  List as ListIcon,
  Kanban,
  Users,
  Layers,
  FileText,
  Download,
  X,
  MessageCircle,
  Mail,
  RefreshCcw,
  LogOut,
  Lock,
  Mail as MailIcon,
  AlertTriangle,
  MessageSquare,
  ExternalLink,
  Award,
  Home,
  Search,
  CheckCircle2,
  AlertCircle,
  Info,
  Menu,
  Star,
} from "lucide-react";

// Types & Config
import { CRM, Lead, SOURCES, STATUSES, PRIORITIES } from "../../types/crm";

// UI Components
import AnalyticsTab from "@/components/leaddesk/AnalyticsTab";
import KanbanTab from "@/components/leaddesk/KanbanTab";
import TeamTab from "@/components/leaddesk/TeamTab";
import LeadListTab from "@/components/leaddesk/LeadListTab";
import ServicesTab from "@/components/leaddesk/ServicesTab";
import BlogTab from "@/components/leaddesk/BlogTab";
import AboutTab from "@/components/leaddesk/AboutTab";
import HomeTab from "@/components/leaddesk/HomeTab";
import ReviewsTab from "@/components/leaddesk/reviews";
import LeadDetailDrawer from "@/components/leaddesk/LeadDetailDrawer";

import { supabase } from "@/lib/supabaseClient";

type ToastType = "success" | "error" | "info";
interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

const LEAD_TABS = new Set(["dashboard", "list", "kanban"]);

export default function LeadDesk() {
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Auth State
  const [currentUser, setCurrentUser] = useState<CRM | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const savedUser = sessionStorage.getItem("ld_current_user");
      return savedUser ? (JSON.parse(savedUser) as CRM) : null;
    } catch {
      return null;
    }
  });
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // App Data
  const [leads, setLeads] = useState<Lead[]>([]);
  const [crms, setCrms] = useState<CRM[]>([]);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");

  // Modals, Drawer & Notifications
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [showCrmModal, setShowCrmModal] = useState(false);
  const [editingCrm, setEditingCrm] = useState<CRM | null>(null);
  const [actionModal, setActionModal] = useState<{
    type: "whatsapp" | "email";
    lead: Lead;
  } | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastType = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const requestConfirm = useCallback((state: ConfirmState) => {
    setConfirmState(state);
  }, []);

  // Hydrate server-verified session cookie on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/leaddesk/auth", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: CRM;
        };
        if (active && data.authenticated && data.user) {
          setCurrentUser(data.user);
          sessionStorage.setItem("ld_current_user", JSON.stringify(data.user));
        }
      } catch {
        // Keep sessionStorage fallback if offline/dev
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // --- SECURITY FEATURE 1: AUTO LOGOUT ---
  const performLogout = useCallback(async () => {
    try {
      await fetch("/api/leaddesk/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
    } catch {
      // Ignore network errors on logout
    }
    setCurrentUser(null);
    setSelectedLead(null);
    setMobileNavOpen(false);
    sessionStorage.removeItem("ld_current_user");
    showToast("Signed out of LeadDesk.", "info");
  }, [showToast]);

  const handleLogoutClick = useCallback(() => {
    requestConfirm({
      title: "Sign Out",
      message: "Are you sure you want to sign out of LeadDesk?",
      confirmLabel: "Sign Out",
      danger: true,
      onConfirm: performLogout,
    });
  }, [requestConfirm, performLogout]);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (currentUser) {
          void performLogout();
          showToast(
            "Session expired due to inactivity. Please sign in again.",
            "info"
          );
        }
      }, 15 * 60 * 1000);
    };
    if (currentUser) {
      window.addEventListener("mousemove", resetTimer);
      window.addEventListener("keypress", resetTimer);
      window.addEventListener("scroll", resetTimer);
      resetTimer();
    }
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("mousemove", resetTimer);
      window.removeEventListener("keypress", resetTimer);
      window.removeEventListener("scroll", resetTimer);
    };
  }, [currentUser, performLogout, showToast]);

  // --- SECURITY FEATURE 2: PREVENT ACCIDENTAL EXIT ---
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (showLeadModal || showCrmModal) {
        e.preventDefault();
        e.returnValue =
          "You have unsaved changes. Are you sure you want to leave?";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [showLeadModal, showCrmModal]);

  // Escape key closes top modal/drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmState) {
        setConfirmState(null);
      } else if (actionModal) {
        setActionModal(null);
      } else if (selectedLead) {
        setSelectedLead(null);
      } else if (showLeadModal) {
        setShowLeadModal(false);
      } else if (showCrmModal) {
        setShowCrmModal(false);
        setEditingCrm(null);
      } else if (mobileNavOpen) {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    confirmState,
    actionModal,
    selectedLead,
    showLeadModal,
    showCrmModal,
    mobileNavOpen,
  ]);

  const fetchData = useCallback(
    async (notify = false) => {
      setLoading(true);
      try {
        const [{ data: leadData, error: leadErr }, { data: adsData, error: adsErr }] =
          await Promise.all([
            supabase.from("leads").select("*"),
            supabase.from("google_ads_leads").select("*"),
          ]);

        if (leadErr || adsErr) {
          throw new Error(leadErr?.message || adsErr?.message || "Fetch error");
        }

        const combinedLeads = [
          ...(leadData || []).map((l) => ({ ...l, table_name: "leads" as const })),
          ...(adsData || []).map((l) => ({
            ...l,
            table_name: "google_ads_leads" as const,
          })),
        ];
        combinedLeads.sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        setLeads(combinedLeads);

        const { data: crmData } = await supabase.from("crms").select("*");
        if (crmData && crmData.length > 0) {
          setCrms(crmData);
        } else {
          setCrms([
            {
              id: "CRM-ADMIN",
              name: "Admin User",
              email: "admin@clearby.com",
              password: "admin123",
              phone: "9999999999",
              role: "Administrator",
            },
          ]);
        }

        if (notify) showToast("Live data refreshed.", "success");
      } catch (error) {
        console.error("Error fetching LeadDesk data:", error);
        showToast("Failed to sync data from Supabase.", "error");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchData(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    try {
      const res = await fetch("/api/leaddesk/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          email: loginEmail,
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as { user?: CRM; error?: string };

      if (res.ok && data.user) {
        setCurrentUser(data.user);
        sessionStorage.setItem("ld_current_user", JSON.stringify(data.user));
        showToast(`Welcome back, ${data.user.name}!`, "success");
        return;
      }

      setLoginError(data.error || "Invalid email or password. Please try again.");
    } catch {
      setLoginError("Unable to reach authentication service.");
    }
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (value.trim() && activeTab === "dashboard") {
      setActiveTab("list");
    }
  };

  const addLead = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData(e.currentTarget);
      const newLeadData = Object.fromEntries(fd.entries());
      const targetTable =
        newLeadData.source === "Google Ads" ? "google_ads_leads" : "leads";
      const { data, error } = await supabase
        .from(targetTable)
        .insert([newLeadData])
        .select();

      if (error || !data) {
        showToast(
          `Failed to add lead: ${error?.message || "Unknown error"}`,
          "error"
        );
      } else {
        setLeads([{ ...data[0], table_name: targetTable }, ...leads]);
        setShowLeadModal(false);
        showToast("New lead saved successfully!", "success");
      }
    } finally {
      setSaving(false);
    }
  };

  const updateLeadStatus = async (
    id: string,
    newStatus: string,
    tableName: "leads" | "google_ads_leads" = "leads"
  ) => {
    const commitUpdate = async () => {
      const prevLeads = leads;
      setLeads(
        leads.map((l) => (l.id === id ? { ...l, status: newStatus } : l))
      );
      const { error } = await supabase
        .from(tableName)
        .update({ status: newStatus })
        .eq("id", id);

      if (error) {
        setLeads(prevLeads);
        showToast(`Failed to update status: ${error.message}`, "error");
      } else {
        setSelectedLead((curr) =>
          curr && curr.id === id ? { ...curr, status: newStatus } : curr
        );
        showToast(`Lead marked as ${newStatus}.`, "success");
      }
    };

    if (newStatus === "Converted" || newStatus === "Not Interested") {
      requestConfirm({
        title: `Mark as ${newStatus}?`,
        message: `Are you sure you want to change this lead's status to "${newStatus}"?`,
        confirmLabel: `Mark ${newStatus}`,
        danger: newStatus === "Not Interested",
        onConfirm: commitUpdate,
      });
      return;
    }

    await commitUpdate();
  };

  const reassignLead = async (
    id: string,
    newCrmId: string,
    tableName: "leads" | "google_ads_leads" = "leads"
  ) => {
    const repName = crms.find((c) => c.id === newCrmId)?.name || "Unassigned";
    requestConfirm({
      title: "Reassign Lead",
      message: `Assign this lead to ${repName}?`,
      confirmLabel: "Reassign",
      onConfirm: async () => {
        const prevLeads = leads;
        setLeads(
          leads.map((l) => (l.id === id ? { ...l, assigned_to: newCrmId } : l))
        );
        const { error } = await supabase
          .from(tableName)
          .update({ assigned_to: newCrmId })
          .eq("id", id);

        if (error) {
          setLeads(prevLeads);
          showToast(`Failed to reassign lead: ${error.message}`, "error");
        } else {
          setSelectedLead((curr) =>
            curr && curr.id === id ? { ...curr, assigned_to: newCrmId } : curr
          );
          showToast(`Lead assigned to ${repName}.`, "success");
        }
      },
    });
  };

  const handleSaveLeadDetails = async (
    lead: Lead,
    updates: {
      status: string;
      priority: string;
      service: string;
      assigned_to: string;
      notes: string;
    }
  ) => {
    const prevLeads = leads;
    const tableName = lead.table_name || "leads";

    setLeads((curr) =>
      curr.map((l) => (l.id === lead.id ? { ...l, ...updates } : l))
    );

    const { error } = await supabase
      .from(tableName)
      .update(updates)
      .eq("id", lead.id);

    if (error) {
      setLeads(prevLeads);
      showToast(`Failed to save lead: ${error.message}`, "error");
      return;
    }

    setSelectedLead((curr) =>
      curr && curr.id === lead.id ? { ...curr, ...updates } : curr
    );
    showToast("Lead details saved.", "success");
  };

  const performAction = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!actionModal) return;
    const fd = new FormData(e.currentTarget);
    const message = fd.get("message") as string;
    const subject = fd.get("subject") as string;
    const { type, lead } = actionModal;
    const newStatus = lead.status === "Fresh" ? "Contacted" : lead.status;
    const updatePayload =
      type === "whatsapp"
        ? { whatsapp_contacted: true, status: newStatus }
        : { email_sent: true, status: newStatus };

    const prevLeads = leads;
    setLeads(
      leads.map((l) => (l.id === lead.id ? { ...l, ...updatePayload } : l))
    );

    if (type === "whatsapp") {
      window.open(
        `https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
          message
        )}`,
        "_blank"
      );
    } else {
      window.open(
        `mailto:${lead.email}?subject=${encodeURIComponent(
          subject
        )}&body=${encodeURIComponent(message)}`,
        "_blank"
      );
    }
    setActionModal(null);

    const { error } = await supabase
      .from(lead.table_name || "leads")
      .update(updatePayload)
      .eq("id", lead.id);

    if (error) {
      setLeads(prevLeads);
      showToast(`Failed to log contact: ${error.message}`, "error");
    } else {
      setSelectedLead((curr) =>
        curr && curr.id === lead.id ? { ...curr, ...updatePayload } : curr
      );
      showToast(
        type === "whatsapp"
          ? "WhatsApp opened and lead updated."
          : "Email client opened and lead updated.",
        "success"
      );
    }
  };

  const saveCrm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const crmData = Object.fromEntries(fd.entries()) as unknown as CRM;

    requestConfirm({
      title: editingCrm ? "Save Team Member Changes" : "Add Team Member",
      message: editingCrm
        ? `Save updates for ${crmData.name}?`
        : `Add ${crmData.name} to LeadDesk?`,
      confirmLabel: editingCrm ? "Save Changes" : "Add Member",
      onConfirm: async () => {
        setSaving(true);
        try {
          if (editingCrm) {
            const updated = { ...editingCrm, ...crmData };
            const { error } = await supabase
              .from("crms")
              .update(updated)
              .eq("id", editingCrm.id);
            if (error) {
              showToast(`Failed to update member: ${error.message}`, "error");
              return;
            }
            setCrms(crms.map((c) => (c.id === editingCrm.id ? updated : c)));
            showToast(`${updated.name} updated successfully.`, "success");
          } else {
            const newCrm = {
              ...crmData,
              id: `CRM-${Math.floor(1000 + Math.random() * 9000)}`,
            };
            const { error } = await supabase.from("crms").insert([newCrm]);
            if (error) {
              showToast(`Failed to add member: ${error.message}`, "error");
              return;
            }
            setCrms([...crms, newCrm]);
            showToast(`${newCrm.name} added to team.`, "success");
          }
          setEditingCrm(null);
          setShowCrmModal(false);
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const deleteCrm = async (id: string) => {
    const member = crms.find((c) => c.id === id);
    requestConfirm({
      title: "Delete Team Member",
      message: `Are you sure you want to remove ${member?.name || "this member"} from LeadDesk?`,
      confirmLabel: "Delete",
      danger: true,
      onConfirm: async () => {
        const prevCrms = crms;
        setCrms(crms.filter((crm) => crm.id !== id));
        const { error } = await supabase.from("crms").delete().eq("id", id);
        if (error) {
          setCrms(prevCrms);
          showToast(`Failed to delete member: ${error.message}`, "error");
        } else {
          showToast("Team member removed.", "success");
        }
      },
    });
  };

  const isAdmin =
    currentUser?.role?.toLowerCase().includes("admin") ||
    currentUser?.email === "admin@clearby.com";

  const accessibleLeads = useMemo(() => {
    if (isAdmin) return leads;
    return leads.filter((l) => l.assigned_to === currentUser?.id);
  }, [leads, currentUser, isAdmin]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleLeads.filter((l) => {
      const matchesSearch =
        q === "" ||
        (l.name ?? "").toLowerCase().includes(q) ||
        (l.phone ?? "").toLowerCase().includes(q) ||
        (l.email ?? "").toLowerCase().includes(q) ||
        (l.service ?? "").toLowerCase().includes(q) ||
        (l.source ?? "").toLowerCase().includes(q) ||
        (l.notes ?? "").toLowerCase().includes(q) ||
        (l.message ?? "").toLowerCase().includes(q) ||
        String(l.id ?? "").toLowerCase().includes(q);
      const matchesStatus =
        filterStatus === "All" || (l.status || "Fresh") === filterStatus;
      return matchesSearch && matchesStatus;
    });
  }, [accessibleLeads, search, filterStatus]);

  const hasActiveFilter = search.trim() !== "" || filterStatus !== "All";
  const exportSource = hasActiveFilter ? filteredLeads : accessibleLeads;

  const exportCSV = () => {
    requestConfirm({
      title: "Export Leads CSV",
      message: `Export ${exportSource.length} ${
        hasActiveFilter ? "filtered " : ""
      }lead records to CSV? Keep this file secure.`,
      confirmLabel: "Export CSV",
      onConfirm: () => {
        const headers = [
          "Ticket ID",
          "Client Name",
          "Phone",
          "Email",
          "Service",
          "Source",
          "Priority",
          "Status",
          "Assigned CRM",
          "Notes",
          "Created At",
        ];
        const rows = exportSource.map((l) => [
          l.id,
          l.name,
          l.phone,
          l.email,
          l.service,
          l.source || "Website",
          l.priority || "Medium",
          l.status || "Fresh",
          crms.find((c) => c.id === l.assigned_to)?.name || "Unassigned",
          `"${(l.notes || l.message || "").replace(/"/g, '""')}"`,
          new Date(l.created_at).toLocaleDateString(),
        ]);
        const csvContent =
          "data:text/csv;charset=utf-8," +
          [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
        const link = document.createElement("a");
        link.href = encodeURI(csvContent);
        link.download = `LeadDesk_Export_${new Date().toLocaleDateString()}.csv`;
        link.click();
        showToast(`Exported ${exportSource.length} leads to CSV.`, "success");
      },
    });
  };

  const totalLeads = accessibleLeads.length;
  const quotedLeads = accessibleLeads.filter((l) => l.status === "Quoted").length;
  const convertedLeads = accessibleLeads.filter(
    (l) => l.status === "Converted"
  ).length;
  const conversionRate =
    totalLeads === 0 ? 0 : ((convertedLeads / totalLeads) * 100).toFixed(1);

  const leadsBySource = SOURCES.reduce((acc, source) => {
    acc[source] = accessibleLeads.filter(
      (l) => (l.source || "Website") === source
    ).length;
    return acc;
  }, {} as Record<string, number>);

  const showLeadToolbar = LEAD_TABS.has(activeTab);

  if (!isMounted) return null;

  if (!currentUser) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gray-50 px-4 z-50 animate-fadeIn">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              LeadDesk Portal
            </h1>
            <p className="text-sm text-gray-600 mt-2">
              Sign in to access your dashboard and tasks
            </p>
          </div>
          {loginError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {loginError}
            </div>
          )}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
              >
                Email Address
              </label>
              <div className="relative">
                <MailIcon className="w-5 h-5 text-gray-400 absolute left-3 top-3" />
                <input
                  id="login-email"
                  required
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@clearby.com"
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-indigo-600 outline-none transition"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-3" />
                <input
                  id="login-password"
                  required
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-indigo-600 outline-none transition"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-sm transition-all shadow-sm cursor-pointer"
            >
              Sign In
            </button>
          </form>
        </div>
      </div>
    );
  }

  const selectTab = (tabId: string) => {
    setActiveTab(tabId);
    setMobileNavOpen(false);
  };

  return (
    <div className="fixed inset-0 flex bg-gray-50 text-slate-800 font-sans overflow-hidden z-50">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-slate-950/40 z-40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 flex flex-col shrink-0 transition-transform duration-200 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-6 text-2xl font-bold tracking-wider flex items-center justify-between text-indigo-600 border-b border-gray-100">
          <span>LeadDesk</span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 mx-4 mt-4 bg-indigo-50/60 rounded-xl border border-indigo-100/50">
          <p className="text-xs text-indigo-600 font-bold uppercase tracking-wider">
            Signed in as
          </p>
          <p className="font-bold text-slate-800 text-sm truncate mt-0.5">
            {currentUser.name}
          </p>
          <p className="text-[11px] text-gray-600 capitalize">
            {currentUser.role}
          </p>
        </div>
        <nav className="flex-1 px-4 space-y-1.5 mt-4 overflow-y-auto">
          {[
            {
              id: "dashboard",
              label: "Analytics",
              icon: <LayoutDashboard className="w-5 h-5" />,
            },
            {
              id: "list",
              label: "Lead Tickets",
              icon: <ListIcon className="w-5 h-5" />,
            },
            {
              id: "kanban",
              label: "Pipeline",
              icon: <Kanban className="w-5 h-5" />,
            },
            {
              id: "chat",
              label: "Live Chat Inbox",
              icon: <MessageSquare className="w-5 h-5" />,
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                activeTab === item.id
                  ? "bg-indigo-600 text-white shadow-sm scale-[1.02]"
                  : "text-slate-600 hover:bg-gray-100 hover:text-slate-900"
              }`}
            >
              {item.icon} {item.label}
            </button>
          ))}

          {isAdmin && (
            <>
              <div className="my-3 border-t border-gray-200" />
              <div className="px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Content Management
              </div>
              {[
                {
                  id: "home_page",
                  label: "Manage Home",
                  icon: <Home className="w-5 h-5" />,
                },
                {
                  id: "crm",
                  label: "Team & CRMs",
                  icon: <Users className="w-5 h-5" />,
                },
                {
                  id: "services",
                  label: "Manage Services",
                  icon: <Layers className="w-5 h-5" />,
                },
                {
                  id: "blog",
                  label: "Manage Blog",
                  icon: <FileText className="w-5 h-5" />,
                },
                {
                  id: "about",
                  label: "Manage About Faculty",
                  icon: <Award className="w-5 h-5" />,
                },
                {
                  id: "reviews",
                  label: "Google Reviews",
                  icon: <Star className="w-5 h-5" />,
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                    activeTab === item.id
                      ? "bg-indigo-600 text-white shadow-sm scale-[1.02]"
                      : "text-slate-600 hover:bg-gray-100 hover:text-slate-900"
                  }`}
                >
                  {item.icon} {item.label}
                </button>
              ))}
            </>
          )}
        </nav>
        <div className="p-4 border-t border-gray-100 space-y-2">
          {isAdmin && (
            <button
              type="button"
              onClick={exportCSV}
              className="w-full flex items-center justify-center gap-2 py-2 bg-gray-100 hover:bg-gray-200 text-xs rounded-lg text-slate-700 font-semibold transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export CSV
              {hasActiveFilter ? ` (${exportSource.length})` : ""}
            </button>
          )}
          <button
            type="button"
            onClick={handleLogoutClick}
            className="w-full flex items-center justify-center gap-2 py-2 bg-red-50 hover:bg-red-100 text-xs rounded-lg text-red-600 font-semibold transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 sm:px-8 shrink-0 gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open sidebar"
              className="lg:hidden p-2 text-slate-600 hover:bg-gray-100 rounded-lg cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {showLeadToolbar ? (
              <div className="flex items-center gap-3 w-full max-w-md">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search leads by name, phone, email, service..."
                    value={search}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    aria-label="Search leads"
                    className="w-full bg-gray-100 border-transparent pl-9 pr-8 py-2 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none text-sm transition"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {hasActiveFilter && (
                  <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full whitespace-nowrap">
                    {filteredLeads.length}{" "}
                    {filteredLeads.length === 1 ? "match" : "matches"}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-sm font-semibold text-slate-600 truncate">
                {activeTab === "home_page" && "Manage Home Page"}
                {activeTab === "crm" && "Team & CRMs"}
                {activeTab === "services" && "Manage Services"}
                {activeTab === "blog" && "Manage Blog"}
                {activeTab === "about" && "Manage About Faculty"}
                {activeTab === "reviews" && "Google Reviews"}
                {activeTab === "chat" && "Live Chat & Visitor Inbox"}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void fetchData(true)}
              aria-label="Refresh live data"
              className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
              title="Refresh Live Data"
            >
              <RefreshCcw
                className={`w-5 h-5 ${loading ? "animate-spin text-indigo-600" : ""}`}
              />
            </button>
            {showLeadToolbar && (
              <select
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  if (activeTab === "dashboard" && e.target.value !== "All") {
                    setActiveTab("list");
                  }
                }}
                aria-label="Filter leads by status"
                className="bg-gray-100 border-transparent px-3 sm:px-4 py-2 rounded-lg outline-none text-sm cursor-pointer"
              >
                <option value="All">All Statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
            {isAdmin &&
              !["services", "blog", "about", "reviews", "home_page", "chat"].includes(
                activeTab
              ) && (
                <button
                  type="button"
                  onClick={() => setShowLeadModal(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 sm:px-5 py-2 rounded-lg text-sm font-medium shadow-sm transition-all cursor-pointer whitespace-nowrap"
                >
                  + New Lead
                </button>
              )}
          </div>
        </header>

        <div className="flex-1 overflow-auto p-4 sm:p-8 animate-fadeIn">
          {loading && leads.length === 0 ? (
            <div className="flex justify-center items-center h-full text-gray-600 font-medium">
              <RefreshCcw className="w-6 h-6 animate-spin mr-2 text-indigo-600" />{" "}
              Syncing with Supabase...
            </div>
          ) : (
            <>
              {activeTab === "dashboard" && (
                <AnalyticsTab
                  totalLeads={totalLeads}
                  quotedLeads={quotedLeads}
                  convertedLeads={convertedLeads}
                  conversionRate={conversionRate}
                  leadsBySource={leadsBySource}
                  isAdmin={isAdmin}
                  crms={crms}
                  leads={leads}
                />
              )}
              {activeTab === "list" &&
                (filteredLeads.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                    <Search className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <h3 className="text-lg font-bold text-slate-800">
                      No matching leads found
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      {search
                        ? `No leads matched "${search}".`
                        : "Try changing your status filter."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setFilterStatus("All");
                      }}
                      className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <LeadListTab
                    filteredLeads={filteredLeads}
                    crms={crms}
                    isAdmin={isAdmin}
                    updateLeadStatus={updateLeadStatus}
                    reassignLead={reassignLead}
                    setActionModal={setActionModal}
                    onSelectLead={(lead) => setSelectedLead(lead)}
                  />
                ))}
              {activeTab === "kanban" && (
                <KanbanTab
                  filteredLeads={filteredLeads}
                  crms={crms}
                  updateLeadStatus={updateLeadStatus}
                />
              )}
              {activeTab === "home_page" && isAdmin && <HomeTab />}
              {activeTab === "chat" && (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-white rounded-2xl border border-slate-200 shadow-sm text-center">
                  <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4">
                    <MessageSquare className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 mb-2">
                    Live Chat &amp; Visitor Inbox
                  </h2>
                  <p className="text-sm text-gray-600 max-w-md mb-6">
                    Manage real-time scholar conversations, monitor active
                    website visitors, and reply instantly from your dedicated
                    Crisp support dashboard.
                  </p>
                  <a
                    href="https://app.crisp.chat/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-sm shadow-md transition"
                  >
                    Launch Crisp Agent Dashboard{" "}
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <p className="text-xs text-gray-500 mt-4">
                    Tip: You can also download the Crisp mobile app on your
                    office phone for instant push notifications!
                  </p>
                </div>
              )}
              {activeTab === "crm" && isAdmin && (
                <TeamTab
                  crms={crms}
                  leads={leads}
                  setEditingCrm={setEditingCrm}
                  setShowCrmModal={setShowCrmModal}
                  deleteCrm={deleteCrm}
                />
              )}
              {activeTab === "services" && isAdmin && <ServicesTab />}
              {activeTab === "blog" && isAdmin && <BlogTab />}
              {activeTab === "about" && isAdmin && <AboutTab />}
              {activeTab === "reviews" && isAdmin && <ReviewsTab />}
            </>
          )}
        </div>
      </main>

      {/* LEAD DETAIL DRAWER */}
      <LeadDetailDrawer
        lead={selectedLead}
        crms={crms}
        isAdmin={isAdmin}
        onClose={() => setSelectedLead(null)}
        onSave={handleSaveLeadDetails}
        onOpenAction={(type, lead) => setActionModal({ type, lead })}
      />

      {/* ADD LEAD MODAL */}
      {showLeadModal && isAdmin && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form
            onSubmit={addLead}
            className="bg-white rounded-xl shadow-2xl w-full max-w-xl flex flex-col max-h-[90vh]"
          >
            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-xl font-bold">Add New Lead</h2>
              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: "Discard Changes?",
                    message: "Discard unsaved lead data and close this form?",
                    confirmLabel: "Discard",
                    danger: true,
                    onConfirm: () => setShowLeadModal(false),
                  })
                }
                aria-label="Close lead modal"
                className="text-gray-400 hover:text-gray-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="lead-name"
                    className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                  >
                    Client Name *
                  </label>
                  <input
                    id="lead-name"
                    required
                    name="name"
                    type="text"
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lead-phone"
                    className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                  >
                    Phone / WhatsApp *
                  </label>
                  <input
                    id="lead-phone"
                    required
                    name="phone"
                    type="tel"
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="lead-email"
                    className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="lead-email"
                    name="email"
                    type="email"
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lead-service"
                    className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                  >
                    Service / Requirement *
                  </label>
                  <input
                    id="lead-service"
                    required
                    name="service"
                    type="text"
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="lead-source"
                    className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                  >
                    Source
                  </label>
                  <select
                    id="lead-source"
                    name="source"
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 bg-white cursor-pointer"
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="lead-priority"
                    className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                  >
                    Priority
                  </label>
                  <select
                    id="lead-priority"
                    name="priority"
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 bg-white cursor-pointer"
                  >
                    {PRIORITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="lead-assign"
                    className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                  >
                    Assign Team Member
                  </label>
                  <select
                    id="lead-assign"
                    name="assigned_to"
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 bg-white cursor-pointer"
                  >
                    <option value="">Unassigned</option>
                    {crms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <input type="hidden" name="status" value="Fresh" />
              <div>
                <label
                  htmlFor="lead-notes"
                  className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                >
                  Notes / Message
                </label>
                <textarea
                  id="lead-notes"
                  name="notes"
                  rows={3}
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                ></textarea>
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3 rounded-b-xl">
              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: "Discard Changes?",
                    message: "Discard unsaved lead data and close this form?",
                    confirmLabel: "Discard",
                    danger: true,
                    onConfirm: () => setShowLeadModal(false),
                  })
                }
                className="px-5 py-2.5 text-sm text-gray-700 hover:bg-gray-200 rounded-lg font-semibold cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 text-sm bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 cursor-pointer transition disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Lead"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TEAM MEMBER MODAL */}
      {showCrmModal && isAdmin && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form
            onSubmit={saveCrm}
            className="bg-white rounded-xl shadow-2xl w-full max-w-md flex flex-col"
          >
            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-xl font-bold">
                {editingCrm ? "Edit Team Member" : "Add Team Member"}
              </h2>
              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: "Discard Changes?",
                    message: "Discard unsaved team member changes?",
                    confirmLabel: "Discard",
                    danger: true,
                    onConfirm: () => {
                      setShowCrmModal(false);
                      setEditingCrm(null);
                    },
                  })
                }
                aria-label="Close team member modal"
                className="text-gray-400 hover:text-gray-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label
                  htmlFor="crm-name"
                  className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                >
                  Full Name *
                </label>
                <input
                  id="crm-name"
                  required
                  name="name"
                  defaultValue={editingCrm?.name || ""}
                  type="text"
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                />
              </div>
              <div>
                <label
                  htmlFor="crm-email"
                  className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                >
                  Login Email (ID) *
                </label>
                <input
                  id="crm-email"
                  required
                  name="email"
                  defaultValue={editingCrm?.email || ""}
                  type="email"
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                />
              </div>
              <div>
                <label
                  htmlFor="crm-pass"
                  className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                >
                  Login Password *
                </label>
                <input
                  id="crm-pass"
                  required
                  name="password"
                  defaultValue={editingCrm?.password || ""}
                  type="text"
                  placeholder="e.g. secret123"
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                />
              </div>
              <div>
                <label
                  htmlFor="crm-phone"
                  className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                >
                  Phone *
                </label>
                <input
                  id="crm-phone"
                  required
                  name="phone"
                  defaultValue={editingCrm?.phone || ""}
                  type="tel"
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                />
              </div>
              <div>
                <label
                  htmlFor="crm-role"
                  className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                >
                  Role *
                </label>
                <input
                  id="crm-role"
                  required
                  name="role"
                  defaultValue={editingCrm?.role || "Sales Rep"}
                  type="text"
                  placeholder="e.g. Sales Rep, Support"
                  className="w-full border border-gray-200 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-600 transition"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3 rounded-b-xl">
              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: "Discard Changes?",
                    message: "Discard unsaved team member changes?",
                    confirmLabel: "Discard",
                    danger: true,
                    onConfirm: () => {
                      setShowCrmModal(false);
                      setEditingCrm(null);
                    },
                  })
                }
                className="px-5 py-2.5 text-sm text-gray-700 hover:bg-gray-200 rounded-lg font-semibold cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 text-sm bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 cursor-pointer transition disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingCrm
                  ? "Update Member"
                  : "Add Member"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* WHATSAPP / EMAIL ACTION MODAL */}
      {actionModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form
            onSubmit={performAction}
            className="bg-white rounded-xl shadow-2xl w-full max-w-lg flex flex-col"
          >
            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-xl font-bold flex items-center gap-2">
                {actionModal.type === "whatsapp" ? (
                  <span className="text-green-600 flex items-center gap-2">
                    <MessageCircle /> Send WhatsApp
                  </span>
                ) : (
                  <span className="text-blue-600 flex items-center gap-2">
                    <Mail /> Send Email
                  </span>
                )}
              </h2>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                aria-label="Close action modal"
                className="text-gray-400 hover:text-gray-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm font-medium">
                To: {actionModal.lead.name} (
                {actionModal.type === "whatsapp"
                  ? actionModal.lead.phone
                  : actionModal.lead.email}
                )
              </p>
              {actionModal.type === "email" && (
                <div>
                  <label
                    htmlFor="email-subject"
                    className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                  >
                    Subject
                  </label>
                  <input
                    id="email-subject"
                    required
                    name="subject"
                    type="text"
                    defaultValue={`Regarding your inquiry for ${actionModal.lead.service}`}
                    className="w-full border border-gray-200 rounded-lg p-2.5 text-sm font-medium outline-none focus:border-indigo-600 transition"
                  />
                </div>
              )}
              <div>
                <label
                  htmlFor="email-body"
                  className="block text-xs font-bold uppercase text-gray-600 tracking-wider mb-1"
                >
                  Message Body
                </label>
                <textarea
                  id="email-body"
                  required
                  name="message"
                  rows={6}
                  className="w-full border border-gray-200 rounded-lg p-3 text-sm outline-none focus:border-indigo-600 transition"
                  defaultValue={`Hi ${actionModal.lead.name},\n\nThank you for your interest in ${actionModal.lead.service}. I would love to connect and discuss how we can help you.\n\nBest regards,\n${currentUser.name}`}
                ></textarea>
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3 rounded-b-xl">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-5 py-2.5 text-sm text-gray-700 hover:bg-gray-200 rounded-lg font-semibold cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-5 py-2.5 text-sm text-white rounded-lg font-semibold cursor-pointer transition ${
                  actionModal.type === "whatsapp"
                    ? "bg-green-600 hover:bg-green-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                Open &amp; Send
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CUSTOM CONFIRMATION POPUP */}
      {confirmState && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">
              {confirmState.title}
            </h3>
            <p className="text-sm text-slate-600 mt-2">{confirmState.message}</p>
            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  await fn();
                }}
                className={`px-4 py-2 text-sm font-semibold text-white rounded-lg cursor-pointer ${
                  confirmState.danger
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-indigo-600 hover:bg-indigo-700"
                }`}
              >
                {confirmState.confirmLabel || "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATIONS */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium bg-white ${
              toast.type === "success"
                ? "border-emerald-200 text-emerald-800"
                : toast.type === "error"
                ? "border-red-200 text-red-800"
                : "border-indigo-200 text-indigo-800"
            }`}
          >
            {toast.type === "success" && (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            {toast.type === "error" && (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            {toast.type === "info" && (
              <Info className="w-4 h-4 text-indigo-600 shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((t) => t.id !== toast.id))
              }
              className="text-gray-400 hover:text-gray-700 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}