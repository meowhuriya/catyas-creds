"use client";

import * as React from "react";
import { useProfile } from "@/lib/profile/store";
import { ProfileForm } from "@/components/shell/profile-gate";

/** Settings: change your name or hall ticket number. */
export function ProfileCard() {
  const { profile, loading } = useProfile();
  const [saved, setSaved] = React.useState(false);
  if (loading) return <div className="h-40 animate-pulse rounded-xl bg-app-surface-muted" />;
  return (
    <div className="space-y-2">
      <ProfileForm initial={{ name: profile?.name ?? "", hallTicket: profile?.hallTicket ?? "" }} onSaved={() => { setSaved(true); window.setTimeout(() => setSaved(false), 2000); }} />
      {saved && <p className="text-xs text-emerald-600">Saved ✓</p>}
    </div>
  );
}
