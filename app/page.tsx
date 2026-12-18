import { demo } from "@/lib/db";
import { configured } from "@/lib/ready";
import Reader from "@/components/Reader";
import { Layers } from "lucide-react";
export const dynamic = "force-dynamic";
export default function Home() {
  if (!demo && !configured())
    return (
      <main className="center">
        <div className="panel">
          <div className="brand">
            <span>
              <Layers />
            </span>
            TechScroll
          </div>
          <h1>Feed setup in progress</h1>
          <p>
            This private feed is still being connected. Sign-in will open when
            setup is complete.
          </p>
          <a href="/">Check again →</a>
        </div>
      </main>
    );
  return <Reader demo={demo} />;
}
