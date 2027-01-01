"use client";

import * as React from "react";
import type { Course } from "@/lib/learn/types";

const Ctx = React.createContext<Course | null>(null);
export function CourseProvider({ course, children }: { course: Course; children: React.ReactNode }) {
  return <Ctx.Provider value={course}>{children}</Ctx.Provider>;
}
export function useCourse(): Course {
  const c = React.useContext(Ctx); if (!c) throw new Error("useCourse outside CourseProvider"); return c;
}
