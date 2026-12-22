import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ArrowRight, Layers, MapPin, Sparkles } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import ContactForm from "@/components/ContactForm";
import FaqAccordion from "@/components/FaqAccordion";
import type { Metadata } from "next";
import BlogCarousel from "@/components/BlogCarousel";
import GoogleReviewsSection from "@/components/GoogleReviewsSection";
import type { GoogleReviewItem } from "@/types/crm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
);

interface CityVariant {
  slug: string;
  city: string;
  sub_menu: string | null;
}

interface ComparisonRow {
  feature: string;
  generic: string;
  clearby: string;
  values?: string[];
}

interface ServiceData {
  slug: string;
  title: string;
  meta_description?: string;
  subMenu?: string;
  category: string;
  h1: string;
  introParagraphs: string[];
  content?: string;
  city?: string | null;
  group_key?: string | null;
  google_rating?: number | null;
  google_review_count?: number | null;
  google_reviews_url?: string | null;
  google_reviews?: GoogleReviewItem[] | null;
  featuresSection: {
    title: string;
    intro?: string;
    list: { title: string; desc: string }[];
    outro?: string;
  };
  subServices?: { title: string; desc: string }[];
  comparisonSection?: {
    title: string;
    columns?: string[];
    data: ComparisonRow[];
  };
  faqs?: { q: string; a: string }[];
  ctaSection: {
    title: string;
    text: string;
    buttonText: string;
  };
}

/**
 * Helper function to clean up HTML strings from Supabase:
 * Removes rogue SEO tags pasted from DB, target="_blank", rel="noopener", etc.
 */
function cleanHtmlContent(htmlString: string): string {
  if (!htmlString) return "";
  return htmlString
    // 1. Strip rogue SEO and Head tags pasted from the database
    .replace(/<title[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(/<meta[^>]*>/gi, "")
    .replace(/<link[^>]*>/gi, "")
    .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, "")
    // 2. Clean up attributes
    .replace(/target="_blank"/g, "")
    .replace(/rel="[^"]*"/g, "")
    .replace(/rel='[^']*'/g, "")
    .replace(/\s+/g, " "); // Clean up extra spaces left behind
}

// Wrap the data fetching function in React's cache to avoid double-fetching
const getService = cache(async (slug: string): Promise<ServiceData | null> => {
  const decodedSlug = decodeURIComponent(slug).trim();

  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("slug", decodedSlug)
    .single();

  let resolvedData = data;

  if (error || !resolvedData) {
    const { data: fallbackData } = await supabase
      .from("services")
      .select("*")
      .ilike("slug", `%${decodedSlug}%`)
      .limit(1);

    if (fallbackData && fallbackData.length > 0) {
      resolvedData = fallbackData[0];
    }
  }

  if (!resolvedData) {
    return null;
  }

  return {
    slug: resolvedData.slug,
    title: resolvedData.title,
    meta_description: resolvedData.meta_description,
    subMenu: resolvedData.sub_menu,
    category: resolvedData.category,
    h1: resolvedData.h1 || resolvedData.title,
    introParagraphs: resolvedData.intro_paragraphs || [],
    content: resolvedData.content || "",
    city: resolvedData.city || null,
    group_key: resolvedData.group_key || null,
    google_rating: resolvedData.google_rating ?? null,
    google_review_count: resolvedData.google_review_count ?? null,
    google_reviews_url: resolvedData.google_reviews_url ?? null,
    google_reviews: Array.isArray(resolvedData.google_reviews)
      ? resolvedData.google_reviews
      : null,
    featuresSection: resolvedData.features_section || { title: "", list: [] },
    subServices: resolvedData.sub_services || [],
    comparisonSection: resolvedData.comparison_section,
    faqs: resolvedData.faqs || [],
    ctaSection: resolvedData.cta_section || {
      title: "Ready to Get Started?",
      text: "Connect with our experts today.",
      buttonText: "Enquire Now",
    },
  };
});

async function getCityVariants(groupKey?: string | null): Promise<CityVariant[]> {
  if (!groupKey) return [];

  const { data } = await supabase
    .from("services")
    .select("slug, city, sub_menu")
    .eq("group_key", groupKey)
    .order("menu_order", { ascending: true });

  if (!data) return [];

  return data.flatMap((item) =>
    item.city
      ? [{ slug: item.slug, city: item.city, sub_menu: item.sub_menu ?? null }]
      : []
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = await getService(slug);

  if (!service) {
    return { title: "Service Not Found | E-Clearby Research" };
  }

  // Prioritize the Supabase `title` (PAGE TITLE) first
  const rawTitle =
    service.title?.trim() || service.h1 || service.subMenu || "Service";

  return {
    title: {
      absolute: rawTitle,
    },
    description: service.meta_description?.trim() || "",
    alternates: {
      canonical: `https://www.clearbyresearch.com/services/${service.slug}`,
    },
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = await params;
  const service = await getService(resolvedParams.slug);

  if (!service) {
    notFound();
  }

  const cityVariants = await getCityVariants(service.group_key);

  const breadcrumbLabel = service.subMenu || service.h1 || service.title;
  const articleHtml = service.content?.trim() || "";

  const comparisonColumns = service.comparisonSection?.columns?.length
    ? service.comparisonSection.columns
    : ["Feature", "Generic Online Services", "E-Clearby Research Consulting"];

  return (
    <div className="w-full flex flex-col bg-brand-light text-brand-dark overflow-x-hidden">
      {/* 1. HERO SECTION */}
      <section className="w-full bg-brand-purple text-white py-20 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="mb-6 text-[11px] font-bold text-gray-300 uppercase tracking-widest flex items-center gap-2">
              <Link href="/" className="hover:text-brand-gold transition-colors">
                Home
              </Link>
              <span className="text-brand-gold">›</span>
              <Link
                href="/services"
                className="hover:text-brand-gold transition-colors"
              >
                Services
              </Link>
              <span className="text-brand-gold">›</span>
              <span className="text-brand-gold">{breadcrumbLabel}</span>
            </div>

            <span className="text-brand-gold text-xs font-bold tracking-widest mb-4 block flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> {service.category}
            </span>

            <h1 className="text-3xl md:text-4xl lg:text-5xl font-serif font-bold leading-tight mb-6">
              {service.h1}
            </h1>

            <div className="text-gray-300 text-sm md:text-base mb-8 leading-relaxed max-w-2xl prose prose-invert [&_a]:text-brand-gold [&_a]:underline [&_a:hover]:opacity-80">
              {service.introParagraphs.map((para, idx) => (
                <div
                  key={idx}
                  dangerouslySetInnerHTML={{ __html: cleanHtmlContent(para) }}
                  className="mb-4 last:mb-0"
                />
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <ContactForm variant="hero" />
          </div>
        </div>
      </section>

      {/* 2. STATS BAR */}
      <section className="w-full bg-[#24133A] text-white py-12 border-t border-b border-brand-gold/30">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { metric: "500+", label: "Scholars Assisted" },
            { metric: "50+", label: "Global Universities" },
            { metric: "4.9", label: "Client Rating" },
            { metric: "100%", label: "Confidentiality" },
          ].map((stat, idx) => (
            <div
              key={idx}
              className="flex flex-col items-center justify-center p-4 hover:-translate-y-1 transition-transform duration-300"
            >
              <h3 className="text-4xl md:text-5xl font-serif font-bold text-brand-gold mb-2">
                {stat.metric}
              </h3>
              <p className="text-xs uppercase tracking-widest text-gray-300 font-medium">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. FEATURES SECTION */}
      {service.featuresSection &&
        service.featuresSection.list &&
        service.featuresSection.list.length > 0 && (
          <section className="w-full py-20 px-4 sm:px-6 lg:px-8 bg-brand-light">
            <div className="max-w-7xl mx-auto text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-purple mb-3">
                {service.featuresSection.title}
              </h2>
              {service.featuresSection.intro && (
                <p className="text-gray-600 text-sm max-w-2xl mx-auto">
                  {service.featuresSection.intro}
                </p>
              )}
            </div>

            <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {service.featuresSection.list.map((feat, idx) => (
                <div
                  key={idx}
                  className="bg-white p-8 border border-gray-200 shadow-sm hover:shadow-md transition rounded-sm flex flex-col justify-start group"
                >
                  <div className="w-12 h-12 rounded-full bg-brand-gold/10 border border-brand-gold/20 flex items-center justify-center text-brand-gold mb-5 group-hover:bg-brand-purple group-hover:text-white transition-colors duration-300">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-serif font-bold text-brand-purple mb-3 group-hover:text-brand-gold transition-colors">
                    {feat.title}
                  </h3>
                  <div
                    className="text-xs text-gray-600 leading-relaxed [&_p]:mb-2 [&_a]:underline [&_a]:text-brand-purple"
                    dangerouslySetInnerHTML={{
                      __html: cleanHtmlContent(feat.desc),
                    }}
                  />
                </div>
              ))}
            </div>

            {service.featuresSection.outro && (
              <p className="max-w-3xl mx-auto text-center text-sm text-gray-600 mt-12">
                {service.featuresSection.outro}
              </p>
            )}
          </section>
        )}

      {/* 4. SUB-SERVICES / MODULES SECTION */}
      {service.subServices && service.subServices.length > 0 && (
        <section className="w-full py-20 px-4 sm:px-6 lg:px-8 bg-white border-t border-gray-200">
          <div className="max-w-7xl mx-auto text-center mb-16">
            <span className="text-xs font-bold text-brand-gold uppercase tracking-widest block mb-2">
              Specialized Modules
            </span>
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-purple mb-3">
              Sub-Services
            </h2>
          </div>

          <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {service.subServices.map((sub, idx) => (
              <div
                key={idx}
                className="bg-brand-light p-6 border border-gray-200 rounded-sm shadow-sm hover:shadow-md transition flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center gap-2 mb-3 text-brand-gold">
                    <Layers className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                      Module 0{idx + 1}
                    </span>
                  </div>
                  <h3 className="font-serif font-bold text-brand-purple text-base mb-2 group-hover:text-brand-gold transition-colors">
                    {sub.title}
                  </h3>
                  <div
                    className="text-xs text-gray-600 leading-relaxed [&_p]:mb-2 [&_a]:underline [&_a]:text-brand-purple"
                    dangerouslySetInnerHTML={{
                      __html: cleanHtmlContent(sub.desc),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. COMPARISON TABLE (WITH DYNAMIC COLUMNS SUPPORT) */}
      {service.comparisonSection &&
        service.comparisonSection.data &&
        service.comparisonSection.data.length > 0 && (
          <section className="w-full py-20 px-4 sm:px-6 lg:px-8 bg-[#24133A] text-white">
            <div className="max-w-6xl mx-auto text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-3">
                {service.comparisonSection.title}
              </h2>
              <p className="text-gray-300 text-sm">
                See how our professional academic advisory compares to generic
                online alternatives.
              </p>
            </div>

            <div className="max-w-5xl mx-auto overflow-x-auto bg-brand-purple/50 rounded-sm border border-brand-gold/20 p-6 shadow-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/20 text-brand-gold">
                    {comparisonColumns.map((col, colIdx) => (
                      <th
                        key={colIdx}
                        className="py-4 px-6 uppercase tracking-wider text-[11px] font-bold"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-xs text-gray-200">
                  {service.comparisonSection.data.map((row, idx) => {
                    const vals =
                      row.values && row.values.length > 0
                        ? row.values
                        : [row.feature, row.generic, row.clearby];
                    return (
                      <tr
                        key={idx}
                        className="hover:bg-white/5 transition-colors"
                      >
                        {comparisonColumns.map((_, colIdx) => {
                          const cellValue = vals[colIdx] || "";
                          if (colIdx === 0) {
                            return (
                              <td
                                key={colIdx}
                                className="py-4 px-6 font-bold text-white"
                              >
                                {cellValue}
                              </td>
                            );
                          }
                          return (
                            <td
                              key={colIdx}
                              className={`py-4 px-6 ${
                                colIdx === 2
                                  ? "text-brand-gold font-semibold"
                                  : "text-gray-300"
                              }`}
                            >
                              <div
                                dangerouslySetInnerHTML={{
                                  __html: cleanHtmlContent(cellValue),
                                }}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

      {/* 6. BLOG-STYLE SERVICE DETAILED CONTENT (NO WHITE CARD BG) */}
      {articleHtml.trim().length > 0 && (
        <section className="w-full py-20 px-4 sm:px-6 lg:px-8 bg-brand-light border-b border-gray-200">
          <article className="max-w-4xl mx-auto w-full overflow-x-auto">
            <div
              className="prose prose-purple max-w-none text-sm text-gray-700 leading-relaxed [&_p]:mb-4 [&_h2]:text-2xl [&_h2]:font-serif [&_h2]:font-bold [&_h2]:text-brand-purple [&_h2]:mt-8 [&_h2]:mb-4 [&_h3]:text-xl [&_h3]:font-serif [&_h3]:font-bold [&_h3]:text-brand-purple [&_h3]:mt-6 [&_h3]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-2 [&_ol]:mb-4 [&_li]:text-gray-700 [&_a]:text-brand-purple [&_a]:underline [&_table]:w-full [&_table]:border-collapse [&_table]:my-6 [&_table]:text-sm [&_th]:bg-brand-purple [&_th]:text-white [&_th]:font-semibold [&_th]:p-3 [&_th]:text-left [&_th]:border [&_th]:border-brand-purple [&_td]:p-3 [&_td]:border [&_td]:border-gray-200 [&_td]:text-gray-700 [&_tr:nth-child(even)_td]:bg-gray-50"
              dangerouslySetInnerHTML={{
                __html: cleanHtmlContent(articleHtml),
              }}
            />
          </article>
        </section>
      )}

      {/* 7. FAQ */}
      <FaqAccordion faqs={service.faqs} />

      {/* 8. CTA SECTION */}
      <section className="w-full py-24 bg-brand-purple text-white px-4 sm:px-6 lg:px-8 text-center border-t border-brand-gold/20">
        <div className="max-w-4xl mx-auto">
          <span className="text-xs font-bold text-white tracking-widest uppercase block mb-3">
            Ready to Take the Next Step?
          </span>
          <h2 className="text-3xl md:text-5xl font-serif font-bold text-white mb-6">
            {service.ctaSection.title}
          </h2>
          <div
            className="text-gray-300 text-sm max-w-2xl mx-auto mb-10 leading-relaxed [&_p]:mb-2 [&_a]:underline [&_a]:text-brand-gold"
            dangerouslySetInnerHTML={{
              __html: cleanHtmlContent(service.ctaSection.text),
            }}
          />
          <div className="flex flex-wrap justify-center gap-4">
            <a
              href="/contact"
              className="bg-brand-gold text-brand-purple font-bold py-3.5 px-8 rounded-sm hover:opacity-90 transition text-sm shadow-lg inline-flex items-center gap-2"
            >
              {service.ctaSection.buttonText} <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* 9. GOOGLE REVIEWS (before Latest Insights) */}
      <GoogleReviewsSection
        rating={service.google_rating}
        reviewCount={service.google_review_count}
        reviewsUrl={service.google_reviews_url}
        reviews={service.google_reviews}
      />

      {/* 10. BLOG CAROUSEL (Latest Insights) */}
      <BlogCarousel />

      {/* 11. CITY FILTER PILLS (only shows when 2+ city variants share group_key) */}
      {cityVariants.length > 1 && (
        <section className="w-full py-8 px-4 sm:px-6 lg:px-8 bg-[#24133A] border-t border-brand-gold/20">
          <nav
            aria-label="Select city for this service"
            className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-2"
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-gray-300 mr-1">
              <MapPin className="w-3.5 h-3.5 text-brand-gold" /> City:
            </span>
            {cityVariants.map((variant) => {
              const isActive = variant.slug === service.slug;
              return (
                <Link
                  key={variant.slug}
                  href={`/services/${variant.slug}`}
                  aria-current={isActive ? "page" : undefined}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    isActive
                      ? "bg-brand-gold text-brand-purple shadow-sm"
                      : "bg-white/10 text-white hover:bg-white/20 border border-white/20"
                  }`}
                >
                  {variant.city}
                </Link>
              );
            })}
          </nav>
        </section>
      )}
    </div>
  );
}