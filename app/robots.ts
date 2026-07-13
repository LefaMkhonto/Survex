import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/customer-dashboard",
        "/admin",
        "/onboarding",
        "/customer-onboarding",
        "/account-details",
        "/login",
        "/sign-up",
        "/new-password",
        "/api",
        "/auth",
        "/tradesafe",
        "/payment",
      ],
    },
    sitemap: "https://survex.co.za/sitemap.xml",
  };
}
