import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/*": ["./public/images/logo.png"],
    "/account/bookings/voucher": ["./assets/fonts/*.ttf", "./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/admin/reports/download": ["./assets/fonts/*.ttf", "./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/admin/reports/expenses/download": ["./assets/fonts/*.ttf", "./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/admin/departures/*/review/download": ["./assets/fonts/*.ttf", "./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/api/departures/*/boarding/download": ["./assets/fonts/*.ttf", "./node_modules/pdfkit/js/standard-fonts/**/*"],
  },

  ...(process.env.CODESPACES === "true" &&
  process.env.NODE_ENV === "development"
    ? {
        experimental: {
          serverActions: {
            allowedOrigins: ["localhost:3000"],
          },
        },
      }
    : {}),
};

export default nextConfig;