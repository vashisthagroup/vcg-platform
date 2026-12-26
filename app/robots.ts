import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/setup"] },
    sitemap: "https://www.vashisthagroup.net/sitemap.xml",
  };
}
