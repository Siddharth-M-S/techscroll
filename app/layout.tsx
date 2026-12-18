import "@fontsource-variable/inter/index.css";
import "./style.css";
export const metadata = {
  title: "TechScroll — Your tech feed",
  description: "A private reader for technology news and ideas.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
