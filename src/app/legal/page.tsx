import { COPYRIGHT_YEAR, OWNER, OWNERSHIP_STATEMENT } from "@/components/brand/ownership";

export const metadata = { title: "Ownership & terms · Valeria's Creds" };

export default function LegalPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-4">
      <header>
        <p className="text-[13px] font-medium text-app-ink-muted">Valeria&apos;s Creds</p>
        <h1 className="font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-app-ink">Ownership &amp; terms</h1>
      </header>
      <section className="vc-tile space-y-4 p-6 text-sm leading-relaxed text-app-ink">
        <p className="font-semibold">© {COPYRIGHT_YEAR} {OWNER}. All rights reserved.</p>
        <p>{OWNERSHIP_STATEMENT}</p>
        <h2 className="pt-2 font-semibold">Creator</h2>
        <p>Valeria&apos;s Creds was conceived, designed and built by {OWNER}, a B.Tech Computer Science and Engineering student at Shadan Women&apos;s College of Engineering and Technology, Hyderabad. The name &ldquo;Valeria&apos;s Creds&rdquo;, the logo, the rank badge names (Iron Spark to Celestial Challenger), the prayer orbs and the Celestial Butterfly are part of this work.</p>
        <h2 className="pt-2 font-semibold">Use by others</h2>
        <p>Classmates and invited users may use the app and read the class board for their own personal study. Using it does not give anyone ownership of, or rights to, its code, design or content. Copying the app, its look or its features into another product, or presenting it as someone else&apos;s work, is not permitted without written permission from {OWNER}.</p>
        <h2 className="pt-2 font-semibold">Your data</h2>
        <p>What you store in your own account (marks, notes, to-dos, trackers) belongs to you and is visible only to your account. Posts on the class board are public to anyone with the link.</p>
        <h2 className="pt-2 font-semibold">Third-party material</h2>
        <p>Course notes shared on the class board remain the property of their authors (teachers and classmates). YouTube videos, fonts and libraries used by the app belong to their respective owners and are used under their own terms.</p>
        <h2 className="pt-2 font-semibold">Contact</h2>
        <p>For permission requests or questions about this work, contact {OWNER} (GitHub: meowhuriya).</p>
      </section>
    </div>
  );
}
