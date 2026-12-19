"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Pencil,
  Trash2,
  X,
  Plus,
  Sliders,
  HelpCircle,
  BookOpen,
  Layers,
  Columns,
  Info,
  Search,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import RichTextEditor from "@/components/leaddesk/RichTextEditor";
import { Service } from "@/types/crm";
import { supabase } from "@/lib/supabaseClient";

type ComparisonRow = {
  feature: string;
  generic: string;
  clearby: string;
  values?: string[];
};

type ServiceWithContent = Omit<Service, "comparison_section"> & {
  content?: string;
  city?: string | null;
  group_key?: string | null;
  show_in_nav?: boolean;
  show_in_services_page?: boolean;
  show_in_footer?: boolean;
  comparison_section?: {
    title: string;
    columns?: string[];
    data: ComparisonRow[];
  };
};

type ModalTabId = "seo-hero" | "features" | "comparison" | "article" | "faqs";

interface ToastItem {
  id: number;
  type: "success" | "error";
  message: string;
}

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
}

function buildContentFromLegacy(service: ServiceWithContent): string {
  if (service.content && service.content.trim().length > 0) {
    return service.content;
  }

  const parts: string[] = [];

  if (service.features_section?.list?.length) {
    parts.push(`<h2>${service.features_section.title || "Key Features"}</h2>`);
    if (service.features_section.intro) {
      parts.push(`<p>${service.features_section.intro}</p>`);
    }
    for (const feat of service.features_section.list) {
      parts.push(`<h3>${feat.title}</h3>`);
      if (feat.desc) parts.push(feat.desc);
    }
    if (service.features_section.outro) {
      parts.push(`<p>${service.features_section.outro}</p>`);
    }
  }

  if (service.sub_services?.length) {
    parts.push(`<h2>Sub-Services</h2>`);
    for (const sub of service.sub_services) {
      parts.push(`<h3>${sub.title}</h3>`);
      if (sub.desc) parts.push(sub.desc);
    }
  }

  if (service.comparison_section?.data?.length) {
    const cols = service.comparison_section.columns?.length
      ? service.comparison_section.columns
      : ["Feature", "Generic Online Services", "E-Clearby Research Consulting"];

    parts.push(`<h2>${service.comparison_section.title || "Comparison"}</h2>`);

    const headerCells = cols.map((c) => `<th>${c}</th>`).join("");
    const rows = service.comparison_section.data
      .map((row) => {
        const vals = row.values?.length
          ? row.values
          : [row.feature, row.generic, row.clearby];
        const cells = cols
          .map((_, i) =>
            i === 0
              ? `<td><strong>${vals[i] || ""}</strong></td>`
              : `<td>${vals[i] || ""}</td>`
          )
          .join("");
        return `<tr>${cells}</tr>`;
      })
      .join("");

    parts.push(
      `<table><thead><tr>${headerCells}</tr></thead><tbody>${rows}</tbody></table>`
    );
  }

  return parts.join("\n");
}

function HelperBanner({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 bg-indigo-50 border border-indigo-200 rounded-2xl p-4 text-xs text-indigo-950 leading-relaxed"
    >
      <Info
        className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5"
        aria-hidden="true"
      />
      <div>
        <p className="font-bold text-indigo-950 mb-0.5">{title}</p>
        <p>{children}</p>
      </div>
    </div>
  );
}

export default function ServicesTab() {
  const [services, setServices] = useState<ServiceWithContent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingService, setEditingService] =
    useState<ServiceWithContent | null>(null);
  const [modalTab, setModalTab] = useState<ModalTabId>("seo-hero");

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Notifications & Confirm Modal
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  // Page Header State & Modal
  const [showPageHeaderModal, setShowPageHeaderModal] = useState(false);
  const [pageHeader, setPageHeader] = useState({
    badge: "",
    title: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState<ServiceWithContent>({
    title: "",
    slug: "",
    category: "PhD Services",
    sub_menu: "",
    h1: "",
    menu_order: 0,
    meta_description: "",
    intro_paragraphs: [""],
    content: "",
    city: "",
    group_key: "",
    show_in_nav: true,
    show_in_services_page: true,
    show_in_footer: true,
    features_section: { title: "Key Features", intro: "", list: [], outro: "" },
    sub_services: [],
    comparison_section: { title: "Why Choose Us", data: [] },
    faqs: [],
    cta_section: {
      title: "Ready to Begin?",
      text: "Connect with our experts today.",
      buttonText: "Get Started",
    },
    internal_links: [],
  });

  const showToast = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    []
  );

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      setLoading(true);
      const { data: servicesData, error: servicesError } = await supabase
        .from("services")
        .select("*")
        .order("menu_order", { ascending: true });

      if (!isMounted) return;

      if (servicesError) {
        console.error("Error fetching services:", servicesError.message);
        showToast(`Failed to load services: ${servicesError.message}`, "error");
      } else if (servicesData) {
        setServices(servicesData);
      }
      setLoading(false);
    };

    void fetchData();

    return () => {
      isMounted = false;
    };
  }, [showToast]);

  // Close open modals with Escape key (WCAG keyboard support)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmState) setConfirmState(null);
      else if (showPageHeaderModal) setShowPageHeaderModal(false);
      else if (showModal) setShowModal(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmState, showPageHeaderModal, showModal]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    services.forEach((s) => {
      if (s.category?.trim()) set.add(s.category.trim());
    });
    return Array.from(set);
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      const matchesSearch =
        q === "" ||
        (s.title ?? "").toLowerCase().includes(q) ||
        (s.slug ?? "").toLowerCase().includes(q) ||
        (s.category ?? "").toLowerCase().includes(q) ||
        (s.sub_menu ?? "").toLowerCase().includes(q) ||
        (s.city ?? "").toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === "All" || s.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [services, searchQuery, categoryFilter]);

  const openHeaderModal = async () => {
    const { data, error } = await supabase
      .from("page_settings")
      .select("*")
      .eq("page_key", "services_page")
      .maybeSingle();

    if (error) {
      console.error("Error fetching page header:", error.message);
      showToast(`Error loading header: ${error.message}`, "error");
    }

    if (data) {
      setPageHeader({
        badge: data.badge || data.h1 || "",
        title: data.title || "",
        description: data.description || data.meta_description || "",
      });
    } else {
      setPageHeader({
        badge: "Academic Advisory Suite",
        title: "Our Services",
        description:
          "Comprehensive academic support, tailored to every milestone of your scholarly journey.",
      });
    }

    setShowPageHeaderModal(true);
  };

  const handleSaveHeader = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabase.from("page_settings").upsert(
        {
          page_key: "services_page",
          badge: pageHeader.badge,
          title: pageHeader.title,
          description: pageHeader.description,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "page_key" }
      );

      if (!error) {
        showToast("Services page header updated!", "success");
        setShowPageHeaderModal(false);
      } else {
        console.error("Header Update Error:", error);
        showToast(`Error updating header: ${error.message}`, "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const openModal = async (service?: ServiceWithContent) => {
    setModalTab("seo-hero");
    if (service) {
      let resolvedService = service;

      if (service.id) {
        const { data: freshRow } = await supabase
          .from("services")
          .select("*")
          .eq("id", service.id)
          .maybeSingle();
        if (freshRow) {
          resolvedService = freshRow as ServiceWithContent;
        }
      }

      setEditingService(resolvedService);
      setFormData({
        title: resolvedService.title || "",
        slug: resolvedService.slug || "",
        category: resolvedService.category || "PhD Services",
        sub_menu: resolvedService.sub_menu || "",
        h1: resolvedService.h1 || "",
        menu_order: resolvedService.menu_order || 0,
        meta_description: resolvedService.meta_description || "",
        intro_paragraphs: resolvedService.intro_paragraphs?.length
          ? resolvedService.intro_paragraphs
          : [""],
        content: buildContentFromLegacy(resolvedService),
        city: resolvedService.city || "",
        group_key: resolvedService.group_key || "",
        show_in_nav: resolvedService.show_in_nav ?? true,
        show_in_services_page: resolvedService.show_in_services_page ?? true,
        show_in_footer: resolvedService.show_in_footer ?? true,
        features_section: resolvedService.features_section || {
          title: "Key Features",
          intro: "",
          list: [],
          outro: "",
        },
        sub_services: resolvedService.sub_services || [],
        comparison_section: resolvedService.comparison_section || {
          title: "Why Choose Us",
          data: [],
        },
        faqs: resolvedService.faqs || [],
        cta_section: resolvedService.cta_section || {
          title: "Ready to Begin?",
          text: "Connect with our experts today.",
          buttonText: "Get Started",
        },
        internal_links: resolvedService.internal_links || [],
      });
    } else {
      setEditingService(null);
      setFormData({
        title: "",
        slug: "",
        category: "PhD Services",
        sub_menu: "",
        h1: "",
        menu_order: services.length + 1,
        meta_description: "",
        intro_paragraphs: [""],
        content: "",
        city: "",
        group_key: "",
        show_in_nav: true,
        show_in_services_page: true,
        show_in_footer: true,
        features_section: {
          title: "Key Features",
          intro: "",
          list: [],
          outro: "",
        },
        sub_services: [],
        comparison_section: { title: "Why Choose Us", data: [] },
        faqs: [],
        cta_section: {
          title: "Ready to Begin?",
          text: "Connect with our experts today.",
          buttonText: "Get Started",
        },
        internal_links: [],
      });
    }
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { id, ...rest } = formData;
      const payload = {
        ...rest,
        city: rest.city?.trim() || null,
        group_key: rest.group_key?.trim() || null,
        show_in_nav: rest.show_in_nav ?? true,
        show_in_services_page: rest.show_in_services_page ?? true,
        show_in_footer: rest.show_in_footer ?? true,
        updated_at: new Date().toISOString(),
      };

      if (editingService && editingService.id) {
        const { error } = await supabase
          .from("services")
          .update(payload)
          .eq("id", editingService.id);
        if (!error) {
          setServices(
            services.map((s) =>
              s.id === editingService.id
                ? ({ ...payload, id: editingService.id } as ServiceWithContent)
                : s
            )
          );
          setShowModal(false);
          showToast("Service page updated successfully!", "success");
        } else {
          console.error("Supabase Update Error:", error);
          showToast(`Error updating service: ${error.message}`, "error");
        }
      } else {
        const { data, error } = await supabase
          .from("services")
          .insert([payload])
          .select();
        if (!error && data) {
          setServices([...services, data[0] as ServiceWithContent]);
          setShowModal(false);
          showToast("New service page created!", "success");
        } else {
          console.error("Supabase Insert Error:", error);
          showToast(
            `Error creating service: ${error?.message || "Unknown error"}`,
            "error"
          );
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id?: string, title?: string) => {
    if (!id) return;
    setConfirmState({
      title: "Delete Service Page",
      message: `Are you sure you want to delete "${title}"? This cannot be undone.`,
      confirmLabel: "Delete",
      onConfirm: async () => {
        const { error } = await supabase.from("services").delete().eq("id", id);
        if (!error) {
          setServices((prev) => prev.filter((s) => s.id !== id));
          showToast("Service deleted.", "success");
        } else {
          console.error("Supabase Delete Error:", error);
          showToast(`Error deleting service: ${error.message}`, "error");
        }
      },
    });
  };

  const existingGroupKeys = Array.from(
    new Set(
      services
        .map((s) => s.group_key?.trim())
        .filter((k): k is string => Boolean(k))
    )
  );

  // Sequence: Service Detailed Content placed right after Comparison Table
  const tabs: {
    id: ModalTabId;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "seo-hero",
      label: "SEO & Hero Section",
      icon: <Sliders className="w-4 h-4" aria-hidden="true" />,
    },
    {
      id: "features",
      label: "Features & Sub-services",
      icon: <Layers className="w-4 h-4" aria-hidden="true" />,
    },
    {
      id: "comparison",
      label: "Comparison Table",
      icon: <Columns className="w-4 h-4" aria-hidden="true" />,
    },
    {
      id: "article",
      label: "Service Detailed Content",
      icon: <BookOpen className="w-4 h-4" aria-hidden="true" />,
    },
    {
      id: "faqs",
      label: "FAQs & CTA",
      icon: <HelpCircle className="w-4 h-4" aria-hidden="true" />,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Manage Services &amp; Landing Pages
          </h2>
          <p className="text-sm text-slate-700 mt-1">
            Manage SEO metadata, hero content, city variants, features,
            comparisons, articles, FAQs, and CTAs.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={openHeaderModal}
            className="bg-slate-100 hover:bg-slate-200 text-slate-800 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
          >
            Edit Page Header
          </button>
          <button
            type="button"
            onClick={() => openModal()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Add Service
          </button>
        </div>
      </div>

      {/* SEARCH & CATEGORY FILTER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search services by title, slug, category, city..."
            aria-label="Search services"
            className="w-full bg-slate-50 border border-slate-200 pl-9 pr-8 py-2 rounded-xl text-sm outline-none focus:border-indigo-600 focus:bg-white transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear service search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter services by category"
            className="bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-sm outline-none focus:border-indigo-600 cursor-pointer"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
            {filteredServices.length} of {services.length}
          </span>
        </div>
      </div>

      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="p-12 text-center text-slate-700 font-medium bg-white rounded-2xl border border-slate-200"
        >
          Syncing services...
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <Search className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-800">No services found</p>
          <p className="text-xs text-slate-500 mt-1">
            {searchQuery || categoryFilter !== "All"
              ? "Try adjusting your search or category filter."
              : 'Click "Add Service" above to create your first service page.'}
          </p>
          {(searchQuery || categoryFilter !== "All") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setCategoryFilter("All");
              }}
              className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <caption className="sr-only">
              List of managed services and landing pages
            </caption>
            <thead>
              <tr className="bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                <th scope="col" className="p-5 w-20 text-center">
                  Order
                </th>
                <th scope="col" className="p-5">
                  Service Info
                </th>
                <th scope="col" className="p-5">
                  Form Dropdown Name
                </th>
                <th scope="col" className="p-5 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredServices.map((service) => (
                <tr
                  key={service.id}
                  className="hover:bg-slate-50/80 transition-colors"
                >
                  <td className="p-5 text-center font-bold text-slate-700">
                    {service.menu_order}
                  </td>
                  <td className="p-5">
                    <p className="font-bold text-slate-900 text-sm">
                      {service.title}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      /{service.slug}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <span className="inline-block bg-indigo-50 text-indigo-800 font-semibold px-3 py-1 rounded-full text-xs">
                        {service.category}
                      </span>
                      {service.city && (
                        <span className="inline-block bg-amber-50 text-amber-800 border border-amber-200 font-semibold px-3 py-1 rounded-full text-xs">
                          {service.city}
                        </span>
                      )}
                      {service.show_in_nav === false && (
                        <span className="inline-block bg-slate-100 text-slate-700 font-semibold px-3 py-1 rounded-full text-xs">
                          Hidden in Nav
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-5 text-sm text-slate-800 font-medium">
                    {service.sub_menu || "—"}
                  </td>
                  <td className="p-5 flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => openModal(service)}
                      aria-label={`Edit ${service.title}`}
                      className="p-2.5 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-xl transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(service.id, service.title)}
                      aria-label={`Delete ${service.title}`}
                      className="p-2.5 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 rounded-xl transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* PAGE HEADER EDIT MODAL */}
      {showPageHeaderModal && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-md flex items-center justify-center z-50 p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="page-header-modal-title"
        >
          <form
            onSubmit={handleSaveHeader}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-xl p-8 space-y-6"
          >
            <div className="flex justify-between items-center border-b border-slate-200 pb-4">
              <h2
                id="page-header-modal-title"
                className="text-xl font-bold text-slate-900"
              >
                Edit Services Page Header
              </h2>
              <button
                type="button"
                onClick={() => setShowPageHeaderModal(false)}
                aria-label="Close header modal"
                className="p-1.5 rounded-full text-slate-600 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <HelperBanner title="Where this appears">
              Updates the top banner badge, heading, and intro paragraph on the
              main <code className="font-mono font-semibold">/services</code>{" "}
              directory page.
            </HelperBanner>

            <div>
              <label
                htmlFor="header-badge"
                className="block text-xs font-bold uppercase text-slate-700 mb-1.5"
              >
                Badge Text (e.g. Academic Advisory Suite)
              </label>
              <input
                id="header-badge"
                value={pageHeader.badge}
                onChange={(e) =>
                  setPageHeader({ ...pageHeader, badge: e.target.value })
                }
                className="w-full border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              />
            </div>
            <div>
              <label
                htmlFor="header-title"
                className="block text-xs font-bold uppercase text-slate-700 mb-1.5"
              >
                Main H1 Title (e.g. Our Services)
              </label>
              <input
                id="header-title"
                value={pageHeader.title}
                onChange={(e) =>
                  setPageHeader({ ...pageHeader, title: e.target.value })
                }
                className="w-full border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              />
            </div>
            <div>
              <label
                htmlFor="header-desc"
                className="block text-xs font-bold uppercase text-slate-700 mb-1.5"
              >
                Introductory Description
              </label>
              <textarea
                id="header-desc"
                rows={4}
                value={pageHeader.description}
                onChange={(e) =>
                  setPageHeader({ ...pageHeader, description: e.target.value })
                }
                className="w-full border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              />
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowPageHeaderModal(false)}
                className="px-5 py-2.5 text-sm text-slate-700 hover:bg-slate-100 rounded-xl font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-sm disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SERVICE EDIT/CREATE MODAL */}
      {showModal && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-md flex items-center justify-center z-50 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-modal-title"
        >
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl flex flex-col max-h-[92vh] overflow-hidden border border-slate-200">
            <div className="p-6 sm:p-8 border-b border-slate-200 flex justify-between items-center bg-slate-50 shrink-0">
              <div>
                <h2
                  id="service-modal-title"
                  className="text-2xl font-bold text-slate-900"
                >
                  {editingService ? "Edit Service" : "Add New Service"}
                </h2>
                <p className="text-xs text-slate-700 mt-1">
                  Manage SEO metadata, hero intro, city variants, features,
                  comparisons, detailed article content, FAQs, and CTA.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="p-2.5 bg-white border border-slate-300 rounded-full text-slate-700 hover:text-slate-950 shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* ACCESSIBLE TAB SELECTOR BAR */}
            <div
              role="tablist"
              aria-label="Service editor sections"
              className="flex border-b border-slate-200 px-6 sm:px-8 bg-slate-50/50 gap-6 shrink-0 overflow-x-auto"
            >
              {tabs.map((tab) => {
                const isSelected = modalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    aria-controls={`panel-${tab.id}`}
                    onClick={() => setModalTab(tab.id)}
                    className={`flex items-center gap-2 py-4 text-sm font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600 ${
                      isSelected
                        ? "border-indigo-600 text-indigo-700"
                        : "border-transparent text-slate-700 hover:text-slate-950"
                    }`}
                  >
                    {tab.icon} {tab.label}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleSave}
              className="flex flex-col flex-1 overflow-hidden"
            >
              <div className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1 bg-white">
                {/* TAB 1: MERGED SEO & HERO SECTION */}
                {modalTab === "seo-hero" && (
                  <div
                    id="panel-seo-hero"
                    role="tabpanel"
                    aria-labelledby="tab-seo-hero"
                    className="space-y-6"
                  >
                    <HelperBanner title="SEO &amp; Hero Section Guide">
                      <strong>Page Title</strong> and{" "}
                      <strong>SEO Meta Description</strong> control how this
                      page appears in Google search results.{" "}
                      <strong>URL Slug</strong> sets the page address (
                      <code className="font-mono font-semibold">
                        /services/[slug]
                      </code>
                      ). <strong>Hero H1 Heading</strong> and{" "}
                      <strong>Intro Paragraphs</strong> appear at the top of the
                      service page next to the inquiry form.
                    </HelperBanner>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <div className="flex justify-between items-baseline mb-2">
                          <label
                            htmlFor="service-title"
                            className="block text-xs font-bold uppercase text-slate-700 tracking-wider"
                          >
                            Page Title (Meta Title){" "}
                            <span aria-hidden="true">*</span>
                          </label>
                          <span
                            className={`text-xs font-medium ${
                              formData.title.length > 60
                                ? "text-amber-700"
                                : "text-slate-600"
                            }`}
                          >
                            {formData.title.length}/60
                          </span>
                        </div>
                        <input
                          id="service-title"
                          required
                          value={formData.title}
                          onChange={(e) =>
                            setFormData({ ...formData, title: e.target.value })
                          }
                          type="text"
                          className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="service-slug"
                          className="block text-xs font-bold uppercase text-slate-700 tracking-wider mb-2"
                        >
                          URL Slug <span aria-hidden="true">*</span>
                        </label>
                        <input
                          id="service-slug"
                          required
                          value={formData.slug}
                          onChange={(e) =>
                            setFormData({ ...formData, slug: e.target.value })
                          }
                          type="text"
                          className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <label
                          htmlFor="service-h1"
                          className="block text-xs font-bold uppercase text-slate-700 tracking-wider mb-2"
                        >
                          Hero H1 Heading
                        </label>
                        <input
                          id="service-h1"
                          value={formData.h1 || ""}
                          onChange={(e) =>
                            setFormData({ ...formData, h1: e.target.value })
                          }
                          type="text"
                          className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="service-category"
                          className="block text-xs font-bold uppercase text-slate-700 tracking-wider mb-2"
                        >
                          Category
                        </label>
                        <input
                          id="service-category"
                          value={formData.category}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              category: e.target.value,
                            })
                          }
                          type="text"
                          className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="service-order"
                          className="block text-xs font-bold uppercase text-slate-700 tracking-wider mb-2"
                        >
                          Menu Order
                        </label>
                        <input
                          id="service-order"
                          value={formData.menu_order || 0}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              menu_order: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          type="number"
                          className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label
                          htmlFor="service-submenu"
                          className="block text-xs font-bold uppercase text-slate-700 tracking-wider mb-2"
                        >
                          Form Dropdown Name
                        </label>
                        <input
                          id="service-submenu"
                          value={formData.sub_menu || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              sub_menu: e.target.value,
                            })
                          }
                          type="text"
                          className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between items-baseline mb-2">
                        <label
                          htmlFor="service-meta"
                          className="block text-xs font-bold uppercase text-slate-700 tracking-wider"
                        >
                          SEO Meta Description
                        </label>
                        <span
                          className={`text-xs font-medium ${
                            (formData.meta_description?.length || 0) > 160
                              ? "text-amber-700"
                              : "text-slate-600"
                          }`}
                        >
                          {formData.meta_description?.length || 0}/160
                        </span>
                      </div>
                      <textarea
                        id="service-meta"
                        rows={3}
                        value={formData.meta_description || ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            meta_description: e.target.value,
                          })
                        }
                        className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                      />
                    </div>

                    {/* CITY GROUPING & VISIBILITY */}
                    <div className="pt-4 border-t border-slate-200 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold uppercase text-slate-700 tracking-wider">
                            City Variant &amp; Menu Visibility
                          </h3>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Adding a brand-new service? Skip City &amp; Group Key
                            and leave all checkboxes checked. Only use this when
                            publishing a second city copy of an existing service.
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 shrink-0">
                          {formData.group_key?.trim()
                            ? "City Variant Mode"
                            : "Standard Service"}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              city: "",
                              group_key: "",
                              show_in_nav: true,
                              show_in_services_page: true,
                              show_in_footer: true,
                            })
                          }
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        >
                          Reset to Standard Service
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              show_in_nav: false,
                              show_in_services_page: false,
                              show_in_footer: true,
                            })
                          }
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
                        >
                          Apply City-Copy Visibility (Footer Only)
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label
                            htmlFor="service-city"
                            className="block text-xs font-bold uppercase text-slate-700 tracking-wider mb-2"
                          >
                            City (Leave blank for standard)
                          </label>
                          <input
                            id="service-city"
                            placeholder="e.g. Delhi (only for city copies)"
                            value={formData.city || ""}
                            onChange={(e) =>
                              setFormData({ ...formData, city: e.target.value })
                            }
                            type="text"
                            className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="service-group-key"
                            className="block text-xs font-bold uppercase text-slate-700 tracking-wider mb-2"
                          >
                            Group Key (Match existing service)
                          </label>
                          <input
                            id="service-group-key"
                            list="existing-group-keys"
                            placeholder="e.g. thesis-writing"
                            value={formData.group_key || ""}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                group_key: e.target.value,
                              })
                            }
                            type="text"
                            className="w-full border border-slate-300 rounded-xl p-3.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          />
                          <datalist id="existing-group-keys">
                            {existingGroupKeys.map((key) => (
                              <option key={key} value={key} />
                            ))}
                          </datalist>
                          <p className="text-[11px] text-slate-600 mt-1">
                            Services sharing the same Group Key show City Filter
                            pills to switch between them.
                          </p>
                        </div>
                      </div>

                      {Boolean(formData.city?.trim()) !==
                        Boolean(formData.group_key?.trim()) && (
                        <p
                          role="alert"
                          className="text-xs font-medium text-amber-800"
                        >
                          Tip: Fill both <strong>City</strong> and{" "}
                          <strong>Group Key</strong> so the city filter pills
                          know which services to group together.
                        </p>
                      )}

                      <div className="flex flex-wrap gap-6 pt-2">
                        <label className="inline-flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.show_in_nav ?? true}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                show_in_nav: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-indigo-600 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          />
                          Show in Navbar
                        </label>

                        <label className="inline-flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.show_in_services_page ?? true}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                show_in_services_page: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-indigo-600 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          />
                          Show on /services Page
                        </label>

                        <label className="inline-flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.show_in_footer ?? true}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                show_in_footer: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-indigo-600 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          />
                          Show in Footer
                        </label>
                      </div>
                    </div>

                    {/* MERGED HERO INTRO PARAGRAPHS */}
                    <div className="pt-4 border-t border-slate-200 space-y-4">
                      <div className="flex justify-between items-center">
                        <h3 className="text-xs font-bold uppercase text-slate-700 tracking-wider">
                          Hero Intro Paragraphs (Visual Editor)
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              intro_paragraphs: [
                                ...(formData.intro_paragraphs || []),
                                "",
                              ],
                            })
                          }
                          className="text-xs text-indigo-700 font-bold hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded px-1"
                        >
                          + Add Paragraph Block
                        </button>
                      </div>

                      {formData.intro_paragraphs?.map((para, idx) => (
                        <div
                          key={idx}
                          className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200"
                        >
                          <div className="flex justify-between items-center text-xs text-slate-700 font-semibold">
                            <span>Paragraph {idx + 1}</span>
                            <button
                              type="button"
                              aria-label={`Remove paragraph ${idx + 1}`}
                              onClick={() => {
                                const copy = [
                                  ...(formData.intro_paragraphs || []),
                                ];
                                copy.splice(idx, 1);
                                setFormData({
                                  ...formData,
                                  intro_paragraphs: copy,
                                });
                              }}
                              className="text-red-700 hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded px-1"
                            >
                              Remove
                            </button>
                          </div>
                          <RichTextEditor
                            content={para}
                            onChange={(html) => {
                              const copy = [
                                ...(formData.intro_paragraphs || []),
                              ];
                              copy[idx] = html;
                              setFormData({
                                ...formData,
                                intro_paragraphs: copy,
                              });
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 2: FEATURES & SUB-SERVICES */}
                {modalTab === "features" && (
                  <div
                    id="panel-features"
                    role="tabpanel"
                    aria-labelledby="tab-features"
                    className="space-y-6"
                  >
                    <HelperBanner title="Features &amp; Sub-Services Guide">
                      Structured JSONB blocks stored in{" "}
                      <code className="font-mono font-semibold">
                        features_section
                      </code>{" "}
                      and{" "}
                      <code className="font-mono font-semibold">
                        sub_services
                      </code>
                      . Useful if you want to keep structured items in Supabase
                      alongside or as a fallback to{" "}
                      <code className="font-mono font-semibold">content</code>.
                    </HelperBanner>

                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4">
                      <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                        Features Section
                      </h3>
                      <div>
                        <label
                          htmlFor="features-section-title"
                          className="block text-[11px] font-bold uppercase text-slate-700 mb-1"
                        >
                          Section Title
                        </label>
                        <input
                          id="features-section-title"
                          placeholder="Section Title (e.g. Key Features)"
                          value={formData.features_section?.title || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              features_section: {
                                ...formData.features_section!,
                                title: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-slate-300 rounded-xl p-3 text-sm text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>

                      <div className="flex justify-between items-center pt-2">
                        <span className="text-xs font-bold uppercase text-slate-700">
                          Feature List Items
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const list = formData.features_section?.list || [];
                            setFormData({
                              ...formData,
                              features_section: {
                                ...formData.features_section!,
                                list: [...list, { title: "", desc: "" }],
                              },
                            });
                          }}
                          className="text-xs text-indigo-700 font-bold hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded px-1"
                        >
                          + Add Item
                        </button>
                      </div>

                      {formData.features_section?.list?.map((item, idx) => (
                        <div
                          key={idx}
                          className="bg-white p-4 rounded-xl border border-slate-200 space-y-3"
                        >
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-700">
                              Feature Item #{idx + 1}
                            </span>
                            <button
                              type="button"
                              aria-label={`Delete feature item ${idx + 1}`}
                              onClick={() => {
                                const list = [
                                  ...formData.features_section!.list,
                                ];
                                list.splice(idx, 1);
                                setFormData({
                                  ...formData,
                                  features_section: {
                                    ...formData.features_section!,
                                    list,
                                  },
                                });
                              }}
                              className="text-red-700 hover:underline text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded px-1"
                            >
                              Delete
                            </button>
                          </div>
                          <input
                            aria-label={`Feature title ${idx + 1}`}
                            placeholder="Feature Title"
                            value={item.title}
                            onChange={(e) => {
                              const list = [
                                ...formData.features_section!.list,
                              ];
                              list[idx] = {
                                ...list[idx],
                                title: e.target.value,
                              };
                              setFormData({
                                ...formData,
                                features_section: {
                                  ...formData.features_section!,
                                  list,
                                },
                              });
                            }}
                            className="w-full border border-slate-300 rounded-lg p-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          />

                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                              Feature Description (Rich Text)
                            </label>
                            <RichTextEditor
                              content={item.desc}
                              onChange={(html) => {
                                const list = [
                                  ...formData.features_section!.list,
                                ];
                                list[idx] = { ...list[idx], desc: html };
                                setFormData({
                                  ...formData,
                                  features_section: {
                                    ...formData.features_section!,
                                    list,
                                  },
                                });
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Sub-services */}
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4">
                      <div className="flex justify-between items-center">
                        <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                          Sub-Services List
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              sub_services: [
                                ...(formData.sub_services || []),
                                { title: "", desc: "" },
                              ],
                            })
                          }
                          className="text-xs text-indigo-700 font-bold hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded px-1"
                        >
                          + Add Sub-service
                        </button>
                      </div>
                      {formData.sub_services?.map((sub, idx) => (
                        <div
                          key={idx}
                          className="bg-white p-4 rounded-xl border border-slate-200 space-y-3"
                        >
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-700">
                              Sub-Service #{idx + 1}
                            </span>
                            <button
                              type="button"
                              aria-label={`Delete sub-service ${idx + 1}`}
                              onClick={() => {
                                const list = [...formData.sub_services!];
                                list.splice(idx, 1);
                                setFormData({
                                  ...formData,
                                  sub_services: list,
                                });
                              }}
                              className="text-red-700 hover:underline text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded px-1"
                            >
                              Delete
                            </button>
                          </div>
                          <input
                            aria-label={`Sub-service title ${idx + 1}`}
                            placeholder="Sub-service Title"
                            value={sub.title}
                            onChange={(e) => {
                              const list = [...formData.sub_services!];
                              list[idx] = {
                                ...list[idx],
                                title: e.target.value,
                              };
                              setFormData({ ...formData, sub_services: list });
                            }}
                            className="w-full border border-slate-300 rounded-lg p-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          />

                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                              Sub-service Description (Rich Text)
                            </label>
                            <RichTextEditor
                              content={sub.desc}
                              onChange={(html) => {
                                const list = [...formData.sub_services!];
                                list[idx] = { ...list[idx], desc: html };
                                setFormData({ ...formData, sub_services: list });
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 3: COMPARISON TABLE (WITH DYNAMIC ADD/REMOVE COLUMNS) */}
                {modalTab === "comparison" &&
                  (() => {
                    const defaultCols = [
                      "Feature / Metric",
                      "Generic Providers",
                      "Clearby Research Advantage",
                    ];
                    const columns = formData.comparison_section?.columns?.length
                      ? formData.comparison_section.columns
                      : defaultCols;

                    const getRowValues = (row: ComparisonRow) => {
                      if (row.values && row.values.length === columns.length) {
                        return row.values;
                      }
                      const base = [
                        row.feature || "",
                        row.generic || "",
                        row.clearby || "",
                      ];
                      return columns.map((_, i) => base[i] ?? "");
                    };

                    const syncRow = (vals: string[]): ComparisonRow => ({
                      feature: vals[0] || "",
                      generic: vals[1] || "",
                      clearby: vals[2] || "",
                      values: vals,
                    });

                    const handleAddColumn = () => {
                      const nextCols = [
                        ...columns,
                        `Column ${columns.length + 1}`,
                      ];
                      const nextData = (
                        formData.comparison_section?.data || []
                      ).map((row) => syncRow([...getRowValues(row), ""]));
                      setFormData({
                        ...formData,
                        comparison_section: {
                          ...formData.comparison_section!,
                          columns: nextCols,
                          data: nextData,
                        },
                      });
                    };

                    const handleRemoveColumn = (colIdx: number) => {
                      if (columns.length <= 2) return;
                      const nextCols = columns.filter((_, i) => i !== colIdx);
                      const nextData = (
                        formData.comparison_section?.data || []
                      ).map((row) =>
                        syncRow(
                          getRowValues(row).filter((_, i) => i !== colIdx)
                        )
                      );
                      setFormData({
                        ...formData,
                        comparison_section: {
                          ...formData.comparison_section!,
                          columns: nextCols,
                          data: nextData,
                        },
                      });
                    };

                    return (
                      <div
                        id="panel-comparison"
                        role="tabpanel"
                        aria-labelledby="tab-comparison"
                        className="space-y-4 bg-slate-50 p-6 rounded-2xl border border-slate-200"
                      >
                        <HelperBanner title="Comparison Table Guide">
                          Manage structured comparison rows stored in{" "}
                          <code className="font-mono font-semibold">
                            comparison_section
                          </code>
                          . You can rename headers or click{" "}
                          <strong>+ Add Column</strong> to add extra columns
                          whenever you need more than 3.
                        </HelperBanner>

                        <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                          Comparison Table Settings
                        </h3>

                        <div>
                          <label
                            htmlFor="comparison-section-title"
                            className="block text-[11px] font-bold uppercase text-slate-700 mb-1"
                          >
                            Section Title
                          </label>
                          <input
                            id="comparison-section-title"
                            placeholder="Section Title (e.g. Why Choose Clearby over Others)"
                            value={formData.comparison_section?.title || ""}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                comparison_section: {
                                  ...formData.comparison_section!,
                                  title: e.target.value,
                                },
                              })
                            }
                            className="w-full border border-slate-300 rounded-xl p-3 text-sm text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          />
                        </div>

                        {/* COLUMN HEADERS */}
                        <div className="space-y-2 pt-2">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold uppercase text-slate-700">
                              Table Columns ({columns.length})
                            </span>
                            <button
                              type="button"
                              onClick={handleAddColumn}
                              className="text-xs text-indigo-700 font-bold hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded px-1"
                            >
                              + Add Column
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                            {columns.map((col, colIdx) => (
                              <div
                                key={colIdx}
                                className="flex items-center gap-1.5"
                              >
                                <input
                                  aria-label={`Column ${colIdx + 1} header`}
                                  value={col}
                                  onChange={(e) => {
                                    const nextCols = [...columns];
                                    nextCols[colIdx] = e.target.value;
                                    setFormData({
                                      ...formData,
                                      comparison_section: {
                                        ...formData.comparison_section!,
                                        columns: nextCols,
                                      },
                                    });
                                  }}
                                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                                />
                                {columns.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveColumn(colIdx)}
                                    aria-label={`Remove column ${col}`}
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg text-xs font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                                    title="Remove column"
                                  >
                                    <X
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* ROWS */}
                        <div className="flex justify-between items-center pt-3">
                          <span className="text-xs font-bold uppercase text-slate-700">
                            Comparison Rows
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const data =
                                formData.comparison_section?.data || [];
                              setFormData({
                                ...formData,
                                comparison_section: {
                                  ...formData.comparison_section!,
                                  columns,
                                  data: [
                                    ...data,
                                    syncRow(columns.map(() => "")),
                                  ],
                                },
                              });
                            }}
                            className="text-xs text-indigo-700 font-bold hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded px-1"
                          >
                            + Add Row
                          </button>
                        </div>

                        {formData.comparison_section?.data?.map((row, idx) => {
                          const vals = getRowValues(row);
                          return (
                            <div
                              key={idx}
                              className="bg-white p-4 rounded-xl border border-slate-200 space-y-3"
                            >
                              <div className="flex justify-between items-center">
                                <span className="text-xs font-bold text-slate-700">
                                  Row #{idx + 1}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Delete comparison row ${idx + 1}`}
                                  onClick={() => {
                                    const data = [
                                      ...formData.comparison_section!.data,
                                    ];
                                    data.splice(idx, 1);
                                    setFormData({
                                      ...formData,
                                      comparison_section: {
                                        ...formData.comparison_section!,
                                        data,
                                      },
                                    });
                                  }}
                                  className="text-red-700 hover:underline text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded px-1"
                                >
                                  Delete
                                </button>
                              </div>

                              {/* Column 1 (plain input) */}
                              <input
                                aria-label={`${columns[0]} row ${idx + 1}`}
                                placeholder={columns[0]}
                                value={vals[0] || ""}
                                onChange={(e) => {
                                  const nextVals = [...vals];
                                  nextVals[0] = e.target.value;
                                  const data = [
                                    ...formData.comparison_section!.data,
                                  ];
                                  data[idx] = syncRow(nextVals);
                                  setFormData({
                                    ...formData,
                                    comparison_section: {
                                      ...formData.comparison_section!,
                                      columns,
                                      data,
                                    },
                                  });
                                }}
                                className="w-full border border-slate-300 rounded-lg p-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                              />

                              {/* Columns 2+ (rich text editors) */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {columns.slice(1).map((colLabel, offset) => {
                                  const colIdx = offset + 1;
                                  return (
                                    <div key={colIdx}>
                                      <label
                                        className={`block text-[10px] font-bold uppercase mb-1 ${
                                          colIdx === 2
                                            ? "text-indigo-700"
                                            : "text-slate-700"
                                        }`}
                                      >
                                        {colLabel} (Rich Text)
                                      </label>
                                      <RichTextEditor
                                        content={vals[colIdx] || ""}
                                        onChange={(html) => {
                                          const nextVals = [...vals];
                                          nextVals[colIdx] = html;
                                          const data = [
                                            ...formData.comparison_section!
                                              .data,
                                          ];
                                          data[idx] = syncRow(nextVals);
                                          setFormData({
                                            ...formData,
                                            comparison_section: {
                                              ...formData.comparison_section!,
                                              columns,
                                              data,
                                            },
                                          });
                                        }}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                {/* TAB 4: SERVICE DETAILED CONTENT */}
                {modalTab === "article" && (
                  <div
                    id="panel-article"
                    role="tabpanel"
                    aria-labelledby="tab-article"
                    className="space-y-4"
                  >
                    <HelperBanner title="Service Detailed Content Guide">
                      This single rich-text column renders as the main
                      blog-style article between the Stats Bar and FAQ section
                      on{" "}
                      <code className="font-mono font-semibold">
                        /services/[slug]
                      </code>
                      . Existing features, sub-services, and comparison data are
                      pre-loaded here automatically when{" "}
                      <code className="font-mono font-semibold">content</code>{" "}
                      is empty. Click <strong>Save Service Page</strong> to
                      persist your changes.
                    </HelperBanner>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-700 tracking-wider mb-2">
                        Service Detailed Content
                      </label>
                      <RichTextEditor
                        content={formData.content || ""}
                        onChange={(html) =>
                          setFormData({ ...formData, content: html })
                        }
                      />
                    </div>
                  </div>
                )}

                {/* TAB 5: FAQS & CTA */}
                {modalTab === "faqs" && (
                  <div
                    id="panel-faqs"
                    role="tabpanel"
                    aria-labelledby="tab-faqs"
                    className="space-y-6"
                  >
                    <HelperBanner title="FAQs &amp; Bottom CTA Guide">
                      <strong>Frequently Asked Questions</strong> appear as an
                      SEO-friendly accordion near the bottom of the page (all
                      answers stay readable to search engines and include
                      FAQPage schema). The{" "}
                      <strong>Bottom Call-to-Action (CTA)</strong> appears right
                      below the FAQs, above the Latest Insights blog carousel.
                    </HelperBanner>

                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                          Frequently Asked Questions
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              faqs: [
                                ...(formData.faqs || []),
                                { q: "", a: "" },
                              ],
                            })
                          }
                          className="text-xs text-indigo-700 font-bold hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded px-1"
                        >
                          + Add FAQ
                        </button>
                      </div>

                      {formData.faqs?.map((faq, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 relative"
                        >
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-700">
                              FAQ #{idx + 1}
                            </span>
                            <button
                              type="button"
                              aria-label={`Delete FAQ ${idx + 1}`}
                              onClick={() => {
                                const copy = [...(formData.faqs || [])];
                                copy.splice(idx, 1);
                                setFormData({ ...formData, faqs: copy });
                              }}
                              className="text-red-700 hover:underline text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded px-1"
                            >
                              Delete
                            </button>
                          </div>

                          <div>
                            <label
                              htmlFor={`faq-q-${idx}`}
                              className="block text-[11px] font-bold uppercase text-slate-700 mb-1"
                            >
                              Question
                            </label>
                            <input
                              id={`faq-q-${idx}`}
                              placeholder="Question"
                              value={faq.q}
                              onChange={(e) => {
                                const copy = [...(formData.faqs || [])];
                                copy[idx] = { ...copy[idx], q: e.target.value };
                                setFormData({ ...formData, faqs: copy });
                              }}
                              className="w-full border border-slate-300 rounded-xl p-3 text-xs font-bold text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                              Answer (Rich Text with Links)
                            </label>
                            <RichTextEditor
                              content={faq.a}
                              onChange={(html) => {
                                const copy = [...(formData.faqs || [])];
                                copy[idx] = { ...copy[idx], a: html };
                                setFormData({ ...formData, faqs: copy });
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* CTA Section */}
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4">
                      <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                        Bottom Call-to-Action (CTA)
                      </h3>
                      <div>
                        <label
                          htmlFor="cta-title"
                          className="block text-[11px] font-bold uppercase text-slate-700 mb-1"
                        >
                          CTA Title
                        </label>
                        <input
                          id="cta-title"
                          placeholder="CTA Title"
                          value={formData.cta_section?.title || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              cta_section: {
                                ...formData.cta_section!,
                                title: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-slate-300 rounded-xl p-3 text-sm text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                          CTA Subtext (Rich Text)
                        </label>
                        <RichTextEditor
                          content={formData.cta_section?.text || ""}
                          onChange={(html) =>
                            setFormData({
                              ...formData,
                              cta_section: {
                                ...formData.cta_section!,
                                text: html,
                              },
                            })
                          }
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="cta-btn"
                          className="block text-[11px] font-bold uppercase text-slate-700 mb-1"
                        >
                          Button Text
                        </label>
                        <input
                          id="cta-btn"
                          placeholder="Button Text"
                          value={formData.cta_section?.buttonText || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              cta_section: {
                                ...formData.cta_section!,
                                buttonText: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-slate-300 rounded-xl p-3 text-sm text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-slate-200 bg-slate-50 flex justify-end gap-3 rounded-b-3xl shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-6 py-3 text-sm text-slate-800 hover:bg-slate-200 rounded-xl font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 text-sm bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 shadow-sm transition-all cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  {saving
                    ? "Saving..."
                    : editingService
                    ? "Save Service Page"
                    : "Create Service Page"}
                </button>
              </div>
            </form>
          </div>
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
            <p className="text-sm text-slate-600 mt-2">
              {confirmState.message}
            </p>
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
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                {confirmState.confirmLabel || "Delete"}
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
                : "border-red-200 text-red-800"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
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