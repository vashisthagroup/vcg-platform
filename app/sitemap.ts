import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/emploi", "/employer", "/vitae"].map((path) => ({ url: `https://www.vashisthagroup.net${path}` }));
}
