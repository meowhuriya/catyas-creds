import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CSE-B Class Board · Valeria's Creds",
  description: "Notes, announcements and deadlines for CSE-B, Shadan Women's College. Valeria's Creds © 2026 Sayeeda Huriya Fatima.",
  openGraph: {
    title: "CSE-B Class Board",
    description: "Notes, announcements and deadlines for our class, all in one place.",
    siteName: "Valeria's Creds",
  },
};

export default function ClassLayout({ children }: { children: React.ReactNode }) {
  return children;
}
