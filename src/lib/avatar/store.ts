"use client";

/**
 * Your avatar: kept on the device (and synced to your account with your other settings), and copied to your
 * leaderboard profile so classmates see it on the Leaderboard, the Class board and in the Study Cafe.
 */
import * as React from "react";
import { useStored, writeKey } from "@/lib/notes/study";
import { useBadges, tierRank } from "@/lib/rewards/badges";
import { useDataStore } from "@/lib/repository";
import { useDisplayName } from "@/lib/profile/store";
import { LeaderboardService } from "@/lib/gamification/leaderboard-service";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { AvatarConfig, Earned, cleanAvatar, encodeAvatar } from "./config";

export const AVATAR_KEY = "vc_avatar_v1";
type Stored = { avatar: string | null; savedAt?: string };
const EMPTY: Stored = { avatar: null };
let sentThisVisit = "";

export function useMyAvatar(): { config: AvatarConfig | null; save: (a: AvatarConfig) => Promise<void> } {
  const s = useStored<Stored>(AVATAR_KEY, EMPTY);
  const config = React.useMemo(() => (s.avatar ? cleanAvatar(s.avatar) : null), [s.avatar]);
  const { firebaseUser } = useDataStore();
  const uid = firebaseUser?.uid ?? "";
  const name = useDisplayName();

  // an avatar saved while offline (or on another device) still reaches the leaderboard, once per visit
  React.useEffect(() => {
    if (!uid || !s.avatar || sentThisVisit === uid + s.avatar) return;
    sentThisVisit = uid + s.avatar;
    void LeaderboardService.setAvatar(uid, name, s.avatar).catch(() => {});
  }, [uid, s.avatar, name]);

  const save = React.useCallback(
    async (a: AvatarConfig) => {
      const code = encodeAvatar(a);
      writeKey(AVATAR_KEY, { avatar: code, savedAt: new Date().toISOString() });
      if (uid) {
        sentThisVisit = uid + code;
        await LeaderboardService.setAvatar(uid, name, code).catch(() => {});
      }
    },
    [uid, name]
  );
  return { config, save };
}

/** What you have earned towards the locked parts, from your Focus rank badges. */
export function useEarned(): Earned {
  const badges = useBadges();
  return React.useMemo(() => {
    const gold = tierRank("gold"), ga = tierRank("grandmaster");
    const days = badges.filter((b) => b.kind === "day");
    return {
      goldDays: days.filter((b) => tierRank(b.tier) >= gold).length,
      grandArchon: badges.some((b) => (b.kind === "day" || b.kind === "plan") && tierRank(b.tier) >= ga),
    };
  }, [badges]);
}

const publicAvatars = new Map<string, Promise<string | null>>();
/** Another student's avatar (the saved string from her leaderboard profile), or null while loading or if she has none. */
export function usePublicAvatar(uid?: string | null): string | null {
  const [code, setCode] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!uid || !db) return;
    let live = true;
    let p = publicAvatars.get(uid);
    if (!p) {
      p = getDoc(doc(db, "leaderboard_profiles", uid))
        .then((s) => { const a = s.exists() ? (s.data() as { avatar?: unknown }).avatar : null; return typeof a === "string" ? a : null; })
        .catch(() => null);
      publicAvatars.set(uid, p);
    }
    void p.then((c) => { if (live) setCode(c); });
    return () => { live = false; };
  }, [uid]);
  return code;
}
