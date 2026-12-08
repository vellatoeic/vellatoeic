"use client";

import { useEffect } from "react";
import { enterTour, markVisited } from "../visited";

// 건물 화면에 들어오면 '다녀온 곳'으로 기억해요
export default function Visit({ id }: { id: string }) {
  useEffect(() => { enterTour(); markVisited(id); }, [id]);
  return null;
}
