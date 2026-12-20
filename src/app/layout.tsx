import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const dmSans = localFont({
  src: "./fonts/dm-sans-variable.woff2",
  variable: "--font-sans-ui",
  weight: "100 900",
  style: "normal",
  display: "swap",
});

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
});

const ibmPlexMono = localFont({
  src: [
    {
      path: "./fonts/ibm-plex-mono-300-normal.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "./fonts/ibm-plex-mono-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/ibm-plex-mono-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  variable: "--font-mono-ui",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SUGARFREEHOUSE",
  description: "Frutiger Aero & Glassmorphism Personal OS Desktop",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${instrumentSerif.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="h-full overflow-hidden font-light selection:bg-sky-200/80 selection:text-sky-950">
        {children}
      </body>
    </html>
  );
}
