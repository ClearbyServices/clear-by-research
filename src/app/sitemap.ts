import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";

export const revalidate = 3600;

const BASE_URL = "https://www.clearbyresearch.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  // 1. Static routes
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/about",
    "/services",
    "/phd-thesis-guidance-and-research-support",
    "/blog",
    "/contact",
    "/privacy",
    "/terms",
  ].map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.8,
  }));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return staticRoutes;
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });

  // 2. Dynamic services + published blogs
  const [servicesRes, blogsRes] = await Promise.all([
    supabase
      .from("services")
      .select("slug, city, updated_at")
      .order("menu_order", { ascending: true }),
    supabase
      .from("blogs")
      .select("slug, updated_at, published_at")
      .eq("is_published", true),
  ]);

  const serviceRoutes: MetadataRoute.Sitemap = (servicesRes.data || [])
    .filter((service) => Boolean(service.slug))
    .map((service) => {
      const cleanSlug = String(service.slug)
        .trim()
        .replace(/^\/+|\/+$/g, "")
        .replace(/&/g, "and");

      return {
        url: `${BASE_URL}/services/${cleanSlug}`,
        lastModified: service.updated_at ? new Date(service.updated_at) : now,
        changeFrequency: "weekly",
        priority: service.city ? 0.64 : 0.8,
      };
    });

  const blogRoutes: MetadataRoute.Sitemap = (blogsRes.data || [])
    .filter((post) => Boolean(post.slug))
    .map((post) => {
      const cleanSlug = String(post.slug)
        .trim()
        .replace(/^\/+|\/+$/g, "");

      return {
        url: `${BASE_URL}/blog/${cleanSlug}`,
        lastModified: post.updated_at
          ? new Date(post.updated_at)
          : post.published_at
            ? new Date(post.published_at)
            : now,
        changeFrequency: "weekly",
        priority: 0.512,
      };
    });

  // 3. Deduplicate by URL and return
  const byUrl = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of [...staticRoutes, ...serviceRoutes, ...blogRoutes]) {
    byUrl.set(entry.url, entry);
  }

  return Array.from(byUrl.values());
}