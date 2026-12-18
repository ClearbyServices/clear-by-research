import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, MapPin, Sparkles } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import ContactForm from "@/components/ContactForm";
import FaqAccordion from "@/components/FaqAccordion";
import type { Metadata } from "next";
import BlogCarousel from "@/components/BlogCarousel";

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
  featuresSection: {
    title: string;
    intro?: string;
    list: { title: string; desc: string }[];
    outro?: string;
  };
  subServices?: { title: string; desc: string }[];
  comparisonSection?: {
    title: string;
    data: { feature: string; generic: string; clearby: string }[];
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
    .replace(/\s+/g, " ");
}

/**
 * Builds a single-column blog HTML fallback from legacy JSONB sections
 * for services that haven't been saved to `content` yet.
 */
function buildFallbackArticleHtml(service: ServiceData): string {
  const parts: string[] = [];

  if (service.featuresSection?.list?.length) {
    parts.push(`<h2>${service.featuresSection.title || "Key Features"}</h2>`);
    if (service.featuresSection.intro) {
      parts.push(`<p>${service.featuresSection.intro}</p>`);
    }
    for (const feat of service.featuresSection.list) {
      parts.push(`<h3>${feat.title}</h3>`);
      if (feat.desc) parts.push(feat.desc);
    }
    if (service.featuresSection.outro) {
      parts.push(`<p>${service.featuresSection.outro}</p>`);
    }
  }

  if (service.subServices?.length) {
    parts.push(`<h2>Sub-Services</h2>`);
    for (const sub of service.subServices) {
      parts.push(`<h3>${sub.title}</h3>`);
      if (sub.desc) parts.push(sub.desc);
    }
  }

  if (service.comparisonSection?.data?.length) {
    parts.push(`<h2>${service.comparisonSection.title || "Comparison"}</h2>`);
    const rows = service.comparisonSection.data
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
  const articleHtml =
    service.content && service.content.trim().length > 0
      ? service.content
      : buildFallbackArticleHtml(service);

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

            {/* CITY FILTER PILLS (only shows when 2+ city variants share group_key) */}
            {cityVariants.length > 1 && (
              <nav
                aria-label="Select city for this service"
                className="flex flex-wrap items-center gap-2 mb-6"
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
            )}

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

      {/* 3. BLOG-STYLE SERVICE DETAILED CONTENT (NO WHITE CARD BG) */}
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

      {/* 4. FAQ */}
      <FaqAccordion faqs={service.faqs} />

      {/* 5. CTA SECTION */}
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

      {/* 6. BLOG CAROUSEL */}
      <BlogCarousel />
    </div>
  );
}