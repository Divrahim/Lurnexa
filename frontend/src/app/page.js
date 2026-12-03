import { getSiteOrigin } from "@/lib/site-origin";

const siteOrigin = getSiteOrigin();

export const metadata = siteOrigin
  ? { alternates: { canonical: new URL("/", siteOrigin) } }
  : {};

export default function Home() {
  return <main>Home</main>;
}
