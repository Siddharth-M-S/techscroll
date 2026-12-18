import { tx, demo } from "../lib/db";
import { seed } from "../lib/seed";
if (demo) throw Error("Set DATABASE_URL for the external seed command.");
await tx(seed);
console.log("Added sample sources and posts.");
