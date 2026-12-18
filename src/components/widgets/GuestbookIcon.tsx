"use client";

import Image from "next/image";

interface GuestbookIconProps {
  onClick: () => void;
}

export function GuestbookIcon({ onClick }: GuestbookIconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open Guestbook"
      title="Guestbook"
      className="group inline-flex w-fit cursor-pointer items-center justify-center bg-transparent p-1 outline-none focus-visible:opacity-90 active:scale-95"
    >
      <div className="relative flex h-[112px] w-[94px] items-center justify-center">
        <Image
          src="/images/guestbook-apple-blue.png"
          alt="Guestbook"
          width={140}
          height={192}
          priority
          className="h-[118px] w-auto object-contain drop-shadow-[0_10px_14px_rgba(24,96,138,0.18)] transition-all duration-200 group-hover:-translate-y-1 group-hover:scale-105 group-hover:drop-shadow-[0_14px_22px_rgba(14,165,233,0.3)]"
        />
      </div>
    </button>
  );
}
