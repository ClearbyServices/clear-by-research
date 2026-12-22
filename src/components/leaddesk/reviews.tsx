"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Star,
  Plus,
  Trash2,
  Save,
  RefreshCcw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import type { GoogleReviewItem, Service } from "@/types/crm";

const DEFAULT_REVIEWS: GoogleReviewItem[] = [
  {
    author: "Vaibhav Bhujbal",
    quote: "Very satisfied with the overall experience.",
    rating: 5,
  },
  {
    author: "soham clearby101",
    quote: "Their communication was clear and responsive.",
    rating: 5,
  },
  {
    author: "vaibhav Gund",
    quote: "A must for doctoral candidates !",
    rating: 5,
  },
];

const DEFAULT_REVIEWS_URL =
  "https://www.google.com/search?q=eclearby+reserch";

export default function ReviewsTab() {
  const [services, setServices] = useState<
    Pick<
      Service,
      | "id"
      | "title"
      | "slug"
      | "google_rating"
      | "google_review_count"
      | "google_reviews_url"
      | "google_reviews"
    >[]
  >([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("__all__");
  const [rating, setRating] = useState<string>("5.0");
  const [reviewCount, setReviewCount] = useState<string>("7");
  const [reviewsUrl, setReviewsUrl] = useState<string>(DEFAULT_REVIEWS_URL);
  const [reviews, setReviews] = useState<GoogleReviewItem[]>(DEFAULT_REVIEWS);
  const [applyToAllServices, setApplyToAllServices] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadServicesReviews = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const { data, error } = await supabase
        .from("services")
        .select(
          "id, title, slug, google_rating, google_review_count, google_reviews_url, google_reviews"
        )
        .order("menu_order", { ascending: true });

      if (error) throw error;

      const list = data || [];
      setServices(list);

      const first = list[0];
      if (first) {
        setRating(String(first.google_rating ?? 5.0));
        setReviewCount(String(first.google_review_count ?? 7));
        setReviewsUrl(first.google_reviews_url || DEFAULT_REVIEWS_URL);
        setReviews(
          Array.isArray(first.google_reviews) && first.google_reviews.length > 0
            ? first.google_reviews
            : DEFAULT_REVIEWS
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load reviews config.";
      setFeedback({ type: "error", message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadServicesReviews();
  }, [loadServicesReviews]);

  const handleSelectService = (slug: string) => {
    setSelectedSlug(slug);
    setFeedback(null);
    if (slug === "__all__") return;

    const match = services.find((s) => s.slug === slug);
    if (!match) return;

    setRating(String(match.google_rating ?? 5.0));
    setReviewCount(String(match.google_review_count ?? 7));
    setReviewsUrl(match.google_reviews_url || DEFAULT_REVIEWS_URL);
    setReviews(
      Array.isArray(match.google_reviews) && match.google_reviews.length > 0
        ? match.google_reviews
        : DEFAULT_REVIEWS
    );
  };

  const updateReviewItem = (
    index: number,
    patch: Partial<GoogleReviewItem>
  ) => {
    setReviews((curr) =>
      curr.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  };

  const addReviewItem = () => {
    setReviews((curr) => [...curr, { author: "", quote: "", rating: 5 }]);
  };

  const removeReviewItem = (index: number) => {
    setReviews((curr) => curr.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const parsedRating = Math.min(5, Math.max(0, Number(rating) || 5));
      const parsedCount = Math.max(0, Math.floor(Number(reviewCount) || 0));
      const cleanUrl = reviewsUrl.trim() || DEFAULT_REVIEWS_URL;
      const cleanReviews = reviews
        .map((r) => ({
          author: r.author.trim(),
          quote: r.quote.trim(),
          rating: Math.min(5, Math.max(1, Number(r.rating) || 5)),
        }))
        .filter((r) => r.author && r.quote);

      const payload = {
        google_rating: parsedRating,
        google_review_count: parsedCount,
        google_reviews_url: cleanUrl,
        google_reviews: cleanReviews.length > 0 ? cleanReviews : DEFAULT_REVIEWS,
      };

      let query = supabase.from("services").update(payload);
      if (selectedSlug !== "__all__" && !applyToAllServices) {
        query = query.eq("slug", selectedSlug);
      } else {
        query = query.not("id", "is", null);
      }

      const { error } = await query;
      if (error) throw error;

      setFeedback({
        type: "success",
        message:
          selectedSlug !== "__all__" && !applyToAllServices
            ? `Saved Google reviews for /services/${selectedSlug}.`
            : `Updated Google reviews across ${services.length} service records.`,
      });
      await loadServicesReviews();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to save Google reviews.";
      setFeedback({ type: "error", message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
            Google Reviews Manager
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Manage rating, review count, Google Business Profile link, and
            featured scholar quotes stored in{" "}
            <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              services
            </code>
            .
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/reviews"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition"
          >
            Preview /reviews <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => void loadServicesReviews()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition disabled:opacity-50"
          >
            <RefreshCcw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Reload
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="review-service-select"
              className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
            >
              Target Service Record
            </label>
            <select
              id="review-service-select"
              value={selectedSlug}
              onChange={(e) => handleSelectService(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm bg-white outline-none focus:border-indigo-600"
            >
              <option value="__all__">All Services ({services.length})</option>
              {services.map((svc) => (
                <option key={svc.slug} value={svc.slug}>
                  {svc.title} ({svc.slug})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="google-rating"
              className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
            >
              Rating (0–5)
            </label>
            <input
              id="google-rating"
              type="number"
              step="0.1"
              min="0"
              max="5"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="google-review-count"
              className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
            >
              Total Google Reviews
            </label>
            <input
              id="google-review-count"
              type="number"
              min="0"
              value={reviewCount}
              onChange={(e) => setReviewCount(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-600"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="google-reviews-url"
            className="block text-xs font-bold uppercase text-slate-600 tracking-wider mb-1.5"
          >
            Google Reviews / GBP Link
          </label>
          <input
            id="google-reviews-url"
            type="url"
            value={reviewsUrl}
            onChange={(e) => setReviewsUrl(e.target.value)}
            placeholder="https://www.google.com/search?q=eclearby+reserch"
            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-600"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={applyToAllServices || selectedSlug === "__all__"}
            disabled={selectedSlug === "__all__"}
            onChange={(e) => setApplyToAllServices(e.target.checked)}
            className="w-4 h-4 accent-indigo-600 rounded"
          />
          Sync these reviews across all service records on save
        </label>

        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              Featured Review Cards ({reviews.length})
            </h3>
            <button
              type="button"
              onClick={addReviewItem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Review
            </button>
          </div>

          {reviews.map((item, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Author
                </label>
                <input
                  type="text"
                  value={item.author}
                  onChange={(e) =>
                    updateReviewItem(idx, { author: e.target.value })
                  }
                  placeholder="Scholar name"
                  className="w-full border border-slate-200 bg-white rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Stars
                </label>
                <select
                  value={item.rating}
                  onChange={(e) =>
                    updateReviewItem(idx, { rating: Number(e.target.value) })
                  }
                  className="w-full border border-slate-200 bg-white rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} ★
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-6">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Quote
                </label>
                <input
                  type="text"
                  value={item.quote}
                  onChange={(e) =>
                    updateReviewItem(idx, { quote: e.target.value })
                  }
                  placeholder="Review snippet"
                  className="w-full border border-slate-200 bg-white rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="md:col-span-1 flex items-end justify-end">
                <button
                  type="button"
                  onClick={() => removeReviewItem(idx)}
                  aria-label={`Remove review ${idx + 1}`}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl cursor-pointer transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Google Reviews"}
          </button>
        </div>
      </form>
    </div>
  );
}