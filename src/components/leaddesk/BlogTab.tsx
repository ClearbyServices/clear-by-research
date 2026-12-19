"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Pencil,
  Trash2,
  X,
  Plus,
  FileText,
  User,
  Globe,
  Search,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import RichTextEditor from "@/components/leaddesk/RichTextEditor";
import { supabase } from "@/lib/supabaseClient";

interface Blog {
  id?: string;
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  category?: string;
  author_name?: string;
  author_title?: string;
  author_photo?: string;
  author_bio?: string;
  featured_image?: string;
  tags: string[];
  author_links: { platform: string; url: string }[];
  read_time_minutes?: number;
  published_at: string;
  views?: number;
  is_published: boolean;
  meta_title?: string;
  meta_description?: string;
}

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

export default function BlogsTab() {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBlog, setEditingBlog] = useState<Blog | null>(null);
  const [modalTab, setModalTab] = useState<"general" | "author" | "seo">(
    "general"
  );
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">(
    "all"
  );

  // Notifications & Confirm Dialog
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const [formData, setFormData] = useState<Blog>({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    category: "Academic Research",
    author_name: "",
    author_title: "",
    author_photo: "",
    author_bio: "",
    featured_image: "",
    tags: [],
    author_links: [],
    read_time_minutes: 5,
    published_at: new Date().toISOString().slice(0, 16),
    is_published: true,
    meta_title: "",
    meta_description: "",
  });

  const [tagInput, setTagInput] = useState("");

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

    const fetchBlogs = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("blogs")
        .select("*")
        .order("published_at", { ascending: false });

      if (!isMounted) return;

      if (error) {
        console.error("Error fetching blogs:", error.message);
        showToast(`Failed to load blogs: ${error.message}`, "error");
      } else if (data) {
        setBlogs(data);
      }
      setLoading(false);
    };

    void fetchBlogs();

    return () => {
      isMounted = false;
    };
  }, [showToast]);

  // Close top modal with Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmState) {
        setConfirmState(null);
      } else if (showModal) {
        setShowModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmState, showModal]);

  const filteredBlogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return blogs.filter((blog) => {
      const matchesSearch =
        q === "" ||
        (blog.title ?? "").toLowerCase().includes(q) ||
        (blog.slug ?? "").toLowerCase().includes(q) ||
        (blog.category ?? "").toLowerCase().includes(q) ||
        (blog.author_name ?? "").toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "published" && blog.is_published) ||
        (statusFilter === "draft" && !blog.is_published);
      return matchesSearch && matchesStatus;
    });
  }, [blogs, searchQuery, statusFilter]);

  // Auto-generate slug from title if creating a new post
  const handleTitleChange = (val: string) => {
    setFormData((prev) => ({
      ...prev,
      title: val,
      slug: !editingBlog
        ? val
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "")
        : prev.slug,
    }));
  };

  const handleAddTag = () => {
    const trimmed = tagInput.trim();
    if (!trimmed) return;
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.includes(trimmed) ? prev.tags : [...prev.tags, trimmed],
    }));
    setTagInput("");
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    fieldName: keyof Blog
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(fieldName as string);
    const uploadData = new FormData();
    uploadData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: uploadData,
      });

      const result = await res.json();
      if (result.success) {
        setFormData((prev) => ({ ...prev, [fieldName]: result.url }));
        showToast("Image uploaded successfully!", "success");
      } else {
        showToast(`Image upload failed: ${result.error}`, "error");
      }
    } catch (err) {
      console.error("Upload error:", err);
      showToast("Image upload failed due to network error.", "error");
    } finally {
      setUploadingField(null);
    }
  };

  const openModal = (blog?: Blog) => {
    setModalTab("general");
    setTagInput("");
    if (blog) {
      setEditingBlog(blog);
      setFormData({
        title: blog.title || "",
        slug: blog.slug || "",
        excerpt: blog.excerpt || "",
        content: blog.content || "",
        category: blog.category || "Academic Research",
        author_name: blog.author_name || "",
        author_title: blog.author_title || "",
        author_photo: blog.author_photo || "",
        author_bio: blog.author_bio || "",
        featured_image: blog.featured_image || "",
        tags: Array.isArray(blog.tags) ? blog.tags : [],
        author_links: Array.isArray(blog.author_links) ? blog.author_links : [],
        read_time_minutes: blog.read_time_minutes || 5,
        published_at: blog.published_at
          ? blog.published_at.slice(0, 16)
          : new Date().toISOString().slice(0, 16),
        is_published: blog.is_published ?? true,
        meta_title: blog.meta_title || "",
        meta_description: blog.meta_description || "",
      });
    } else {
      setEditingBlog(null);
      setFormData({
        title: "",
        slug: "",
        excerpt: "",
        content: "",
        category: "Academic Research",
        author_name: "",
        author_title: "",
        author_photo: "",
        author_bio: "",
        featured_image: "",
        tags: [],
        author_links: [],
        read_time_minutes: 5,
        published_at: new Date().toISOString().slice(0, 16),
        is_published: true,
        meta_title: "",
        meta_description: "",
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
        published_at: new Date(formData.published_at).toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (editingBlog && editingBlog.id) {
        const { error } = await supabase
          .from("blogs")
          .update(payload)
          .eq("id", editingBlog.id);
        if (!error) {
          setBlogs(
            blogs.map((b) =>
              b.id === editingBlog.id
                ? ({ ...payload, id: editingBlog.id } as Blog)
                : b
            )
          );
          setShowModal(false);
          showToast("Blog post updated successfully!", "success");
        } else {
          console.error("Supabase Update Error:", error);
          showToast(`Error updating blog: ${error.message}`, "error");
        }
      } else {
        const { data, error } = await supabase
          .from("blogs")
          .insert([payload])
          .select();
        if (!error && data) {
          setBlogs([data[0] as Blog, ...blogs]);
          setShowModal(false);
          showToast("Blog post created successfully!", "success");
        } else {
          console.error("Supabase Insert Error:", error);
          showToast(
            `Error creating blog: ${error?.message || "Unknown error"}`,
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
      title: "Delete Blog Post",
      message: `Are you sure you want to delete "${title}"? This cannot be undone.`,
      confirmLabel: "Delete",
      onConfirm: async () => {
        const { error } = await supabase.from("blogs").delete().eq("id", id);
        if (!error) {
          setBlogs((prev) => prev.filter((b) => b.id !== id));
          showToast("Blog post deleted.", "success");
        } else {
          console.error("Supabase Delete Error:", error);
          showToast(`Error deleting blog: ${error.message}`, "error");
        }
      },
    });
  };

  const tabs: {
    id: "general" | "author" | "seo";
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "general",
      label: "General & Content",
      icon: <FileText className="w-4 h-4" />,
    },
    { id: "author", label: "Author Details", icon: <User className="w-4 h-4" /> },
    { id: "seo", label: "SEO & Meta", icon: <Globe className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Manage Blog Posts
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Create, edit, and optimize your publication articles and research
            guides.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Blog Post
        </button>
      </div>

      {/* SEARCH & STATUS FILTER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search blogs by title, slug, category, author..."
            aria-label="Search blog posts"
            className="w-full bg-slate-50 border border-slate-200 pl-9 pr-8 py-2 rounded-xl text-sm outline-none focus:border-indigo-600 focus:bg-white transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear blog search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "published" | "draft")
            }
            aria-label="Filter blogs by status"
            className="bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-sm outline-none focus:border-indigo-600 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
            {filteredBlogs.length} of {blogs.length}
          </span>
        </div>
      </div>

      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="p-12 text-center text-slate-500 font-medium bg-white rounded-2xl border border-slate-200"
        >
          Loading blogs...
        </div>
      ) : filteredBlogs.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <Search className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-800">No blog posts found</p>
          <p className="text-xs text-slate-500 mt-1">
            {searchQuery || statusFilter !== "all"
              ? "Try adjusting your search or filter."
              : "Click \"Add Blog Post\" above to publish your first article."}
          </p>
          {(searchQuery || statusFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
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
            <thead>
              <tr className="bg-slate-50/70 text-slate-500 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                <th scope="col" className="p-5">
                  Post Details
                </th>
                <th scope="col" className="p-5">
                  Category
                </th>
                <th scope="col" className="p-5">
                  Author
                </th>
                <th scope="col" className="p-5">
                  Status
                </th>
                <th scope="col" className="p-5 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBlogs.map((blog) => (
                <tr
                  key={blog.id}
                  className="hover:bg-slate-50/80 transition-colors"
                >
                  <td className="p-5">
                    <p className="font-bold text-slate-900 text-sm">
                      {blog.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      /blog/{blog.slug}
                    </p>
                  </td>
                  <td className="p-5">
                    <span className="bg-indigo-50 text-indigo-700 font-semibold px-3 py-1 rounded-full text-xs">
                      {blog.category || "Uncategorized"}
                    </span>
                  </td>
                  <td className="p-5 text-sm text-slate-800 font-medium">
                    {blog.author_name || "Admin"}
                  </td>
                  <td className="p-5">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        blog.is_published
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {blog.is_published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="p-5 flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => openModal(blog)}
                      aria-label={`Edit ${blog.title}`}
                      className="p-2.5 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 rounded-xl transition-colors cursor-pointer"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(blog.id, blog.title)}
                      aria-label={`Delete ${blog.title}`}
                      className="p-2.5 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-600 rounded-xl transition-colors cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* BLOG EDIT/CREATE MODAL */}
      {showModal && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-md flex items-center justify-center z-50 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="blog-modal-title"
        >
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl flex flex-col max-h-[92vh] overflow-hidden border border-slate-100">
            <div className="p-6 sm:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
              <div>
                <h2
                  id="blog-modal-title"
                  className="text-2xl font-bold text-slate-900"
                >
                  {editingBlog ? "Edit Blog Post" : "Create New Blog Post"}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Manage content, metadata, author details, and publication
                  flags.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="p-2.5 bg-white border border-slate-200 rounded-full text-slate-500 hover:text-slate-800 shadow-sm transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* TAB SELECTOR */}
            <div
              role="tablist"
              aria-label="Blog editor sections"
              className="flex border-b border-slate-200 px-6 sm:px-8 bg-slate-50/30 gap-6 shrink-0 overflow-x-auto"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  id={`blog-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={modalTab === tab.id}
                  onClick={() => setModalTab(tab.id)}
                  className={`flex items-center gap-2 py-4 text-sm font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    modalTab === tab.id
                      ? "border-indigo-600 text-indigo-600"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleSave}
              className="flex flex-col flex-1 overflow-hidden"
            >
              <div className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1 bg-white">
                {/* TAB 1: GENERAL & CONTENT */}
                {modalTab === "general" && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label
                          htmlFor="blog-title"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                        >
                          Blog Title *
                        </label>
                        <input
                          id="blog-title"
                          required
                          value={formData.title}
                          onChange={(e) => handleTitleChange(e.target.value)}
                          type="text"
                          className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="blog-slug"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                        >
                          URL Slug *
                        </label>
                        <input
                          id="blog-slug"
                          required
                          value={formData.slug}
                          onChange={(e) =>
                            setFormData({ ...formData, slug: e.target.value })
                          }
                          type="text"
                          className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <label
                          htmlFor="blog-category"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                        >
                          Category
                        </label>
                        <input
                          id="blog-category"
                          value={formData.category || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              category: e.target.value,
                            })
                          }
                          type="text"
                          className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="blog-read-time"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                        >
                          Read Time (Minutes)
                        </label>
                        <input
                          id="blog-read-time"
                          value={formData.read_time_minutes || 5}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              read_time_minutes:
                                parseInt(e.target.value, 10) || 5,
                            })
                          }
                          type="number"
                          className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="blog-pub-date"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                        >
                          Published Date &amp; Time
                        </label>
                        <input
                          id="blog-pub-date"
                          value={formData.published_at}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              published_at: e.target.value,
                            })
                          }
                          type="datetime-local"
                          className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2">
                        Featured Image
                      </label>
                      <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                        <div className="flex items-center gap-4">
                          {formData.featured_image && (
                            <img
                              src={formData.featured_image}
                              alt="Featured Preview"
                              className="w-20 h-20 object-cover rounded-xl border shadow-sm"
                            />
                          )}
                          <div className="flex-1">
                            <input
                              type="file"
                              aria-label="Upload featured image file"
                              accept="image/*"
                              onChange={(e) =>
                                handleImageUpload(e, "featured_image")
                              }
                              className="w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                            />
                            {uploadingField === "featured_image" && (
                              <p className="text-xs text-indigo-600 mt-1 font-semibold animate-pulse">
                                Uploading to public folder...
                              </p>
                            )}
                          </div>
                        </div>
                        <input
                          value={formData.featured_image || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              featured_image: e.target.value,
                            })
                          }
                          type="text"
                          placeholder="Or paste image URL (/uploads/...)"
                          className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-white outline-none focus:border-indigo-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="blog-excerpt"
                        className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                      >
                        Excerpt (Short Summary)
                      </label>
                      <textarea
                        id="blog-excerpt"
                        rows={3}
                        value={formData.excerpt || ""}
                        onChange={(e) =>
                          setFormData({ ...formData, excerpt: e.target.value })
                        }
                        className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2">
                        Full Content (Rich Text)
                      </label>
                      <RichTextEditor
                        content={formData.content}
                        onChange={(html) =>
                          setFormData({ ...formData, content: html })
                        }
                      />
                    </div>

                    {/* Tags Section */}
                    <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      <label
                        htmlFor="tag-input"
                        className="block text-xs font-bold uppercase text-slate-600 tracking-wider"
                      >
                        Tags
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="tag-input"
                          value={tagInput}
                          onChange={(e) => setTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddTag();
                            }
                          }}
                          placeholder="Add a tag and press Enter..."
                          className="flex-1 border rounded-xl p-3 text-sm bg-white"
                        />
                        <button
                          type="button"
                          onClick={handleAddTag}
                          className="bg-indigo-600 text-white px-5 rounded-xl font-semibold text-sm cursor-pointer"
                        >
                          Add Tag
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2">
                        {formData.tags?.map((tag, idx) => (
                          <span
                            key={idx}
                            className="bg-white border px-3 py-1 rounded-full text-xs font-medium flex items-center gap-2"
                          >
                            {tag}
                            <button
                              type="button"
                              aria-label={`Remove tag ${tag}`}
                              onClick={() => {
                                const updated = [...formData.tags];
                                updated.splice(idx, 1);
                                setFormData({ ...formData, tags: updated });
                              }}
                              className="text-red-500 font-bold cursor-pointer"
                            >
                              &times;
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <input
                        type="checkbox"
                        id="is_published"
                        checked={formData.is_published}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            is_published: e.target.checked,
                          })
                        }
                        className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                      />
                      <label
                        htmlFor="is_published"
                        className="text-sm font-bold text-slate-800 cursor-pointer"
                      >
                        Publish this article immediately
                      </label>
                    </div>
                  </div>
                )}

                {/* TAB 2: AUTHOR DETAILS */}
                {modalTab === "author" && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label
                          htmlFor="author-name"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                        >
                          Author Name
                        </label>
                        <input
                          id="author-name"
                          value={formData.author_name || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              author_name: e.target.value,
                            })
                          }
                          type="text"
                          className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="author-title"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                        >
                          Author Title / Designation
                        </label>
                        <input
                          id="author-title"
                          value={formData.author_title || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              author_title: e.target.value,
                            })
                          }
                          type="text"
                          className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2">
                        Author Photo
                      </label>
                      <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                        <div className="flex items-center gap-4">
                          {formData.author_photo && (
                            <img
                              src={formData.author_photo}
                              alt="Author Preview"
                              className="w-16 h-16 object-cover rounded-full border shadow-sm"
                            />
                          )}
                          <div className="flex-1">
                            <input
                              type="file"
                              aria-label="Upload author photo file"
                              accept="image/*"
                              onChange={(e) =>
                                handleImageUpload(e, "author_photo")
                              }
                              className="w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                            />
                            {uploadingField === "author_photo" && (
                              <p className="text-xs text-indigo-600 mt-1 font-semibold animate-pulse">
                                Uploading to public folder...
                              </p>
                            )}
                          </div>
                        </div>
                        <input
                          value={formData.author_photo || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              author_photo: e.target.value,
                            })
                          }
                          type="text"
                          placeholder="Or paste image URL (/uploads/...)"
                          className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-white outline-none focus:border-indigo-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="author-bio"
                        className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-2"
                      >
                        Author Bio
                      </label>
                      <textarea
                        id="author-bio"
                        rows={4}
                        value={formData.author_bio || ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            author_bio: e.target.value,
                          })
                        }
                        className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>
                )}

                {/* TAB 3: SEO & META */}
                {modalTab === "seo" && (
                  <div className="space-y-6">
                    <div>
                      <div className="flex justify-between items-baseline mb-2">
                        <label
                          htmlFor="meta-title"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider"
                        >
                          Meta Title
                        </label>
                        <span
                          className={`text-xs font-medium ${
                            (formData.meta_title?.length || 0) > 60
                              ? "text-amber-700"
                              : "text-slate-500"
                          }`}
                        >
                          {formData.meta_title?.length || 0}/60
                        </span>
                      </div>
                      <input
                        id="meta-title"
                        value={formData.meta_title || ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            meta_title: e.target.value,
                          })
                        }
                        type="text"
                        className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between items-baseline mb-2">
                        <label
                          htmlFor="meta-desc"
                          className="block text-xs font-bold uppercase text-slate-600 tracking-wider"
                        >
                          Meta Description
                        </label>
                        <span
                          className={`text-xs font-medium ${
                            (formData.meta_description?.length || 0) > 160
                              ? "text-amber-700"
                              : "text-slate-500"
                          }`}
                        >
                          {formData.meta_description?.length || 0}/160
                        </span>
                      </div>
                      <textarea
                        id="meta-desc"
                        rows={4}
                        value={formData.meta_description || ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            meta_description: e.target.value,
                          })
                        }
                        className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 rounded-b-3xl shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-6 py-3 text-sm text-slate-700 hover:bg-slate-200/60 rounded-xl font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 text-sm bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingBlog
                    ? "Save Blog Post"
                    : "Create Blog Post"}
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