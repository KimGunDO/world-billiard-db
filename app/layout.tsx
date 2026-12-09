import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "월드당구장 | BilliardCare",
  description: "월드당구장의 당구대 이용, 주문, 회원과 외상을 관리합니다.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
