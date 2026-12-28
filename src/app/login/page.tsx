import Image from "next/image";
import { LoginForm } from "@/components/login-form";
import { brand } from "@/lib/brand";

export default function LoginPage() {
  const b = brand();
  return (
    <div className="flex min-h-screen flex-col">
      {b.key === "uniq" && b.logo ? (
        <header className="border-b-4 border-[#e0a106] bg-white px-8 py-4 lg:px-14">
          <Image src={b.logo} alt={b.name} width={b.logoSize.width} height={b.logoSize.height} priority className="h-10 w-auto" />
        </header>
      ) : null}
    <div className={`flex flex-1 flex-col lg:flex-row ${b.key === "raise" ? "bg-[#07070f]" : "bg-[#2b2b2c]"}`}>
      <div className="flex flex-1 flex-col justify-between gap-10 px-8 py-10 text-white lg:px-14 lg:py-16">
        {b.key === "uniq" ? (
          <span />
        ) : b.logo ? (
          <Image
            src={b.logo}
            alt={b.name}
            width={b.logoSize.width}
            height={b.logoSize.height}
            priority
            className={`w-auto self-start ${b.key === "raise" ? "h-28" : "h-10"}`}
          />
        ) : (
          <p className="text-3xl font-semibold tracking-[0.18em]">{b.name}</p>
        )}
        <div className="max-w-md">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Müşteri ilişkilerinizi ve satış sürecinizi tek yerden yönetin.
          </h1>
          <p className="mt-4 text-sm leading-6 text-white/70">
            {b.tagline}
          </p>
        </div>
        <p className="text-xs text-white/40">{b.footer}</p>
      </div>
      <div className="flex flex-1 items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Giriş</h2>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">
            Hesabınızla giriş yapın.
          </p>
          <LoginForm />
        </div>
      </div>
    </div>
    </div>
  );
}
