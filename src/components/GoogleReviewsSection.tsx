"use client";

import { Star, ExternalLink, MapPin } from "lucide-react";
import type { GoogleReviewItem } from "@/types/crm";

export interface GoogleReviewsSectionProps {
  compact?: boolean;
  className?: string;
  rating?: number | null;
  reviewCount?: number | null;
  reviewsUrl?: string | null;
  reviews?: GoogleReviewItem[] | null;
}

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

export default function GoogleReviewsSection({
  compact = false,
  className = "",
  rating,
  reviewCount,
  reviewsUrl,
  reviews,
}: GoogleReviewsSectionProps) {
  const displayRating =
    typeof rating === "number" && !Number.isNaN(rating)
      ? rating.toFixed(1)
      : "5.0";
  const displayCount =
    typeof reviewCount === "number" && !Number.isNaN(reviewCount)
      ? reviewCount
      : 7;
  const displayUrl = reviewsUrl?.trim() || DEFAULT_REVIEWS_URL;
  const displayReviews =
    Array.isArray(reviews) && reviews.length > 0 ? reviews : DEFAULT_REVIEWS;

  return (
    <section
      aria-labelledby="google-reviews-heading"
      className={`w-full ${
        compact ? "py-14" : "py-20"
      } px-4 sm:px-6 lg:px-8 bg-[#24133A] text-white border-t border-brand-gold/20 ${className}`}
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <span className="text-xs font-bold text-brand-gold uppercase tracking-widest block mb-2">
              Verified Scholar Feedback
            </span>
            <h2
              id="google-reviews-heading"
              className="text-3xl md:text-4xl font-serif font-bold text-white"
            >
              Google Reviews
            </h2>
            <p className="text-xs text-gray-300 mt-2 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-brand-gold shrink-0" />
              E-Clearby Research | Thesis Writing | PhD Help — VJ Indilife, Sus - Pashan Rd, Pashan, Pune
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="bg-brand-purple/80 border border-brand-gold/30 rounded-sm px-4 py-2.5 flex items-center gap-2.5">
              <div
                className="flex items-center text-brand-gold"
                aria-hidden="true"
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <span className="text-sm font-bold text-white">
                {displayRating}
              </span>
              <span className="text-xs text-gray-300">
                ({displayCount} Google reviews)
              </span>
            </div>

            <a
              href={displayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-gold hover:underline"
            >
              View all Google reviews <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {displayReviews.map((review, idx) => {
            const stars = Math.min(5, Math.max(1, Number(review.rating) || 5));
            return (
              <article
                key={`${review.author}-${idx}`}
                className="bg-brand-purple/60 border border-brand-gold/20 rounded-sm p-6 flex flex-col justify-between shadow-sm"
              >
                <div>
                  <div
                    className="flex items-center gap-1 text-brand-gold mb-4"
                    aria-label={`${stars} out of 5 stars`}
                  >
                    {Array.from({ length: stars }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-gray-100 leading-relaxed italic">
                    &ldquo;{review.quote}&rdquo;
                  </p>
                </div>
                <p className="text-xs font-bold text-brand-gold uppercase tracking-wider mt-6">
                  {review.author}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}