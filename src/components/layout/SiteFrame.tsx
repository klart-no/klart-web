"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
export default function SiteFrame({
  children,
  header,
  footer,
}: {
  children: ReactNode;
  header: ReactNode;
  footer: ReactNode;
}) {
  if (usePathname() === "/invitasjon") return <main>{children}</main>;
  return (
    <>
      {header}
      <main className="mx-auto max-w-[1536px] px-5 sm:px-10 py-8">
        {children}
      </main>
      {footer}
    </>
  );
}
