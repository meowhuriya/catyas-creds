import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import "@/styles/lesson-reader.css";
import "@/styles/missions.css";
import "@/styles/lessons-x.css";
import "@/styles/tutor.css";
import "@/styles/pps.css";
import "@/styles/hq.css";
import "@/styles/learn.css";
import "@/styles/sem2.css";
import "@/styles/ios.css";
import "@/styles/avatar.css";
import "@/styles/cafe.css";
import "@/styles/wall.css";
import { DataStoreProvider } from "@/lib/repository";
import { ToastProvider } from "@/components/ui/toast";
import { ThemeProvider } from "@/lib/theme/theme-context";
import { AppShell } from "@/components/shell/app-shell";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F7F5" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0D" },
  ],
};

export const metadata: Metadata = {
  applicationName: "Valeria's Creds",
  appleWebApp: { capable: true, title: "Valeria's Creds", statusBarStyle: "default" },
  title: "Valeria's Creds — Academic Learning Portal",
  authors: [{ name: "Sayeeda Huriya Fatima" }],
  creator: "Sayeeda Huriya Fatima",
  publisher: "Sayeeda Huriya Fatima",
  description:
    "A university-grade learning portal where students organize YouTube lectures into credit-bearing coursework, complete rigorous assessments, and earn verifiable credentials.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/mark-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/mark-64.png", sizes: "64x64", type: "image/png" },
    ],
    apple: "/brand/mark-180.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="pearl"
      data-look="ios"
      data-variant="ivory"
      className="antialiased"
      suppressHydrationWarning
    >
      <head>
        {/* Fonts load in the browser (not at build time), so a Google Fonts hiccup can never break a deploy. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700&family=Inter:wght@400;500;600;700&family=Literata:opsz,wght@7..72,400;7..72,600;7..72,700&family=Atkinson+Hyperlegible:wght@400;700&display=swap"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var d = document.documentElement;
                try { if (localStorage.getItem("vc_look_v1") === "classic") d.removeAttribute("data-look"); } catch (e) {}
                try {
                  var t = localStorage.getItem("vc_theme_v1") || "ivory";
                  var dark = t === "midnight" || t === "graphite";
                  d.setAttribute("data-theme", dark ? "clove" : "pearl");
                  d.setAttribute("data-variant", t);
                  if (dark) d.classList.add("dark"); else d.classList.remove("dark");
                  var v = localStorage.getItem("vc_theme_v1") ? JSON.parse(localStorage.getItem("vc_accent_vars_v2") || "null") : null;
                  if (v) for (var k in v) d.style.setProperty(k, v[k]);
                } catch (e) {
                  d.setAttribute("data-theme", "pearl");
                  d.setAttribute("data-variant", "ivory");
                }
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen text-[var(--color-ink)] font-sans">
        <DataStoreProvider>
          <ToastProvider>
            <ThemeProvider>
              <AppShell>{children}</AppShell>
            </ThemeProvider>
          </ToastProvider>
        </DataStoreProvider>
      </body>
    </html>
  );
}
