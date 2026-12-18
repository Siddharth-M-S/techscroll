import { z } from "zod";
export const categories = [
  "AI",
  "Coding",
  "Gadgets",
  "Security",
  "Cloud",
  "Robotics",
  "Web3",
  "Other",
] as const;
export const category = z.enum(categories);
export const url = z.url({ protocol: /^https?$/ }).max(2000);
export type Candidate = {
  source_type: "manual" | "rss" | "youtube";
  source_name: string;
  source_url: string;
  title: string;
  description: string;
  url: string;
  image_url?: string;
  published_at: string | null;
};
export type Item = Candidate & {
  has_submitter?: boolean;
  brief?: { summary: string; points: string[]; sample?: boolean } | null;
  id: string;
  category: (typeof categories)[number];
  created_at: string;
  score: number;
  liked: boolean;
  saved: boolean;
  likes: number;
};
export type Page = { items: Item[]; next?: string };
export type User = { username: string; id: string };
