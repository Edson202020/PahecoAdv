import { ExigirModulo } from "@/components/ExigirModulo";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ExigirModulo modulo="publicacoes">{children}</ExigirModulo>;
}
