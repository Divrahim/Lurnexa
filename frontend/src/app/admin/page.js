import PortalHome from "@/components/auth/PortalHome";

export const metadata = {
  title: "Staff workspace | Lurnexa",
  robots: { index: false },
};

export default function AdminPage() {
  return <PortalHome audience="admin" />;
}
