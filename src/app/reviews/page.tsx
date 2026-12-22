import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import {
  Star,
  ExternalLink,
  MapPin,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import GoogleReviewsSection from "@/components/GoogleReviewsSection";
import type { GoogleReviewItem } from "@/types/crm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Scholar & Google Reviews | E-Clearby Research",
  description:
    "Read verified Google reviews and ratings for E-Clearby Research Consulting in Pashan, Pune—5.0 stars across Google reviews and Justdial.",
  alternates: {
    canonical: "https://www.clearbyresearch.com/reviews",
  },
};

const DEFAULT_GOOGLE_URL = "https://www.google.com/search?q=eclearby+reserch";
const JUSTDIAL_URL =
  "https://www.justdial.com/Pune/Clearby-Research-Near-Vardayani-Society-Pashan";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
);

export default async function ReviewsPage() {
  let rating = 5.0;
  let reviewCount = 7;
  let reviewsUrl = DEFAULT_GOOGLE_URL;
  let reviews: GoogleReviewItem[] | null = null;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const { data } = await supabase
      .from("services")
      .select(
        "google_rating, google_review_count, google_reviews_url, google_reviews"
      )
      .order("menu_order", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (data) {
      if (typeof data.google_rating === "number") rating = data.google_rating;
      if (typeof data.google_review_count === "number")
        reviewCount = data.google_review_count;
      if (data.google_reviews_url) reviewsUrl = data.google_reviews_url;
      if (Array.isArray(data.google_reviews) && data.google_reviews.length > 0) {
        reviews = data.google_reviews as GoogleReviewItem[];
      }
    }
  }

  const directoryRatings = [
    {
      platform: "Google Business Profile",
      rating: `${rating.toFixed(1)} / 5`,
      count: `${reviewCount} Google reviews`,
      note: "E-Clearby Research | Thesis Writing | PhD Help, Pashan, Pune",
      href: reviewsUrl,
    },
    {
      platform: "Justdial",
      rating: "5.0 / 5",
      count: "8 reviews",
      note: "E-Clearby Research Consulting Pvt Ltd, Pashan, Pune",
      href: JUSTDIAL_URL,
    },
  ];

  return (
    <div className="w-full flex flex-col bg-brand-light text-brand-dark">
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-16 pb-12">
        <div className="mb-4 text-xs font-bold text-gray-500 uppercase tracking-widest">
          <Link href="/" className="hover:text-brand-purple">
            HOME
          </Link>{" "}
          <span className="text-brand-gold">›</span>{" "}
          <span className="text-brand-purple">REVIEWS</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <h1 className="text-4xl md:text-5xl font-serif font-bold text-brand-purple mb-4">
              Scholar &amp; Google Reviews
            </h1>
            <p className="text-gray-600 text-sm md:text-base max-w-3xl leading-relaxed">
              Feedback from PhD, Master&apos;s, and research scholars who
              consulted with{" "}
              <strong className="text-brand-purple">
                E-Clearby Research Consulting Pvt. Ltd.
              </strong>{" "}
              at our Pashan, Pune office and online.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={reviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 bg-brand-purple text-white text-xs font-bold uppercase tracking-wider rounded-sm hover:opacity-95 transition"
            >
              <Star className="w-4 h-4 text-brand-gold fill-current" />
              Google Reviews
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-5 py-3 bg-brand-gold text-brand-purple text-xs font-bold uppercase tracking-wider rounded-sm hover:opacity-95 transition"
            >
              Book Consultation
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
          {directoryRatings.map((item) => (
            <a
              key={item.platform}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white border border-gray-200 rounded-sm p-6 shadow-sm hover:border-brand-gold transition flex items-start justify-between gap-4 group"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-brand-gold">
                  {item.platform}
                </p>
                <p className="text-3xl font-serif font-bold text-brand-purple mt-1">
                  {item.rating}{" "}
                  <span className="text-sm font-sans font-semibold text-gray-500">
                    ({item.count})
                  </span>
                </p>
                <p className="text-xs text-gray-600 mt-2 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-brand-gold shrink-0" />
                  {item.note}
                </p>
              </div>
              <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-brand-purple shrink-0 mt-1" />
            </a>
          ))}
        </div>
      </section>

      <GoogleReviewsSection
        rating={rating}
        reviewCount={reviewCount}
        reviewsUrl={reviewsUrl}
        reviews={reviews}
      />

      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-gray-200 rounded-sm p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-3xl">
            <ShieldCheck className="w-6 h-6 text-brand-purple shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xl font-serif font-bold text-brand-purple">
                Advisory-Only Reviews &amp; Confidentiality
              </h2>
              <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                Some scholars prefer public Google profiles while others keep
                their doctoral topic private. For direct Google Business Profile
                verification, visit{" "}
                <a
                  href={reviewsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-purple underline font-medium"
                >
                  E-Clearby Research on Google
                </a>
                .
              </p>
            </div>
          </div>
          <Link
            href="/services"
            className="px-5 py-3 border border-brand-purple text-brand-purple text-xs font-bold uppercase tracking-wider rounded-sm hover:bg-brand-purple hover:text-white transition shrink-0"
          >
            Explore Services
          </Link>
        </div>
      </section>
    </div>
  );
}