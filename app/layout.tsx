import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "معرض مشاريع Excel | عبدالمحسن المزيني",
  description: "معرض احترافي لمشاريع Excel ولوحات المعلومات والأنظمة الإدارية.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
