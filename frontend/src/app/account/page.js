import PortalHome from "@/components/auth/PortalHome";

export const metadata = {
  title: "Your account | Lurnexa",
  robots: { index: false },
};

export default function AccountPage() {
  return <PortalHome audience="customer" />;
}
