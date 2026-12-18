"use client";

import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Pencil,
  Trash2,
  X,
  Plus,
  Sliders,
  HelpCircle,
  BookOpen,
  Info,
} from "lucide-react";
import RichTextEditor from "@/components/leaddesk/RichTextEditor";
import { Service } from "@/types/crm";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
);

type ServiceWithContent = Service & {
  content?: string;
};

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
    parts.push(`<h2>${service.comparison_section.title || "Comparison"}</h2>`);
    const rows = service.comparison_section.data
      .map(
        (row) =>
          `<tr><td><strong>${row.feature}</strong></td><td>${row.generic}</td><td>${row.clearby}</td></tr>`
      )
      .join("");
    parts.push(
      `<table><thead><tr><th>Feature</th><th>Generic Online Services</th><th>E-Clearby Research Consulting</th></tr></thead><tbody>${rows}</tbody></table>`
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
  const [modalTab, setModalTab] = useState<"seo-hero" | "article" | "faqs">(
    "seo-hero"
  );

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
      } else if (servicesData) {
        setServices(servicesData);
      }
      setLoading(false);
    };

    void fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Close open modals with Escape key (WCAG keyboard support)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showPageHeaderModal) setShowPageHeaderModal(false);
        if (showModal) setShowModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showPageHeaderModal, showModal]);

  const openHeaderModal = async () => {
    const { data, error } = await supabase
      .from("page_settings")
      .select("*")
      .eq("page_key", "services_page")
      .maybeSingle();

    if (error) {
      console.error("Error fetching page header:", error.message);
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
      alert("Services page header updated successfully!");
      setShowPageHeaderModal(false);
    } else {
      console.error("Header Update Error:", error);
      alert(`Error updating header: ${error.message}`);
    }
    setSaving(false);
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
    const { id, ...rest } = formData;
    const payload = { ...rest, updated_at: new Date().toISOString() };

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
      } else {
        console.error("Supabase Update Error:", error);
        alert(`Error updating service: ${error.message}`);
      }
    } else {
      const { data, error } = await supabase
        .from("services")
        .insert([payload])
        .select();
      if (!error && data) {
        setServices([...services, data[0] as ServiceWithContent]);
        setShowModal(false);
      } else {
        console.error("Supabase Insert Error:", error);
        alert(`Error creating service: ${error?.message || "Unknown error"}`);
      }
    }
    setSaving(false);
  };

  const handleDelete = async (id?: string, title?: string) => {
    if (!id) return;
    if (window.confirm(`Delete service "${title}"?`)) {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (!error) {
        setServices(services.filter((s) => s.id !== id));
      } else {
        console.error("Supabase Delete Error:", error);
        alert(`Error deleting service: ${error.message}`);
      }
    }
  };

  const tabs: {
    id: "seo-hero" | "article" | "faqs";
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "seo-hero",
      label: "SEO & Hero Section",
      icon: <Sliders className="w-4 h-4" aria-hidden="true" />,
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
            Manage SEO metadata, hero content, blog-style service articles,
            FAQs, and CTAs.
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

      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="p-12 text-center text-slate-700 font-medium bg-white rounded-2xl border border-slate-200"
        >
          Syncing services...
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
              {services.map((service) => (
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
                    <span className="inline-block mt-2 bg-indigo-50 text-indigo-800 font-semibold px-3 py-1 rounded-full text-xs">
                      {service.category}
                    </span>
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
                  Manage SEO metadata, hero intro, detailed article content,
                  FAQs, and CTA.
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

                {/* TAB 2: SERVICE DETAILED CONTENT (SINGLE COLUMN BLOG BODY) */}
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

                {/* TAB 3: FAQS & CTA */}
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
                              faqs: [...(formData.faqs || []), { q: "", a: "" }],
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
                                copy[idx].q = e.target.value;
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
                                copy[idx].a = html;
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
    </div>
  );
}