import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const instrumentSerif = localFont({
  src: [
    {
      path: "./fonts/instrument-serif-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/instrument-serif-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-display-ui",
  display: "swap",
  adjustFontFallback: false,
});

const yareuKr = localFont({
  src: "./fonts/yareu-400.woff2",
  variable: "--font-display-kr",
  weight: "400",
  style: "normal",
  display: "swap",
  adjustFontFallback: false,
});

const hakkouMinchoJp = localFont({
  src: "./fonts/hakkou-mincho-400.woff2",
  variable: "--font-display-jp",
  weight: "400",
  style: "normal",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "SUGARFREEHOUSE",
  description: "Frutiger Aero & Glassmorphism Personal OS Desktop",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${yareuKr.variable} ${hakkouMinchoJp.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        {/* Pretendard JP Dynamic Subset for crisp Japanese body text */}
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-jp-dynamic-subset.min.css"
        />
      </head>
      <body className="h-full overflow-hidden font-light selection:bg-sky-200/80 selection:text-sky-950">
        {children}
      </body>
    </html>
  );
}
