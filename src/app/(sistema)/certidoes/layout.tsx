import { ExigirModulo } from "@/components/ExigirModulo";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ExigirModulo modulo="certidoes">{children}</ExigirModulo>;
}
