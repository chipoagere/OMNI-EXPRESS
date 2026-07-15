import type { MetadataRoute } from "next";

// This is an internal financial tool holding customer data — search engines
// have no business indexing any of it.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
