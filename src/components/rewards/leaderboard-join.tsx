"use client";

import * as React from "react";
import { useDataStore } from "@/lib/repository";
import { useDisplayName } from "@/lib/profile/store";
import { LeaderboardService } from "@/lib/gamification/leaderboard-service";

/** Makes sure every signed-up student appears on the leaderboard, with the name they chose. */
export function LeaderboardJoin() {
  const { firebaseUser } = useDataStore();
  const name = useDisplayName("");
  const uid = firebaseUser?.uid;
  React.useEffect(() => {
    if (!uid) return;
    const t = setTimeout(() => { void LeaderboardService.ensureProfile(uid, name); }, 1500);
    return () => clearTimeout(t);
  }, [uid, name]);
  return null;
}
