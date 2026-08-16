import type { Metadata } from "next";
import { PortfolioApp } from "./portfolio-app";

export const metadata: Metadata = {
  title: "معرض مشاريع Excel",
  description: "نماذج من مشاريع Excel والأنظمة ولوحات المعلومات التي تم تنفيذها.",
};

export default function Home() {
  return <PortfolioApp />;
}
