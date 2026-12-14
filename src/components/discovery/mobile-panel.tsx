"use client";

import { useRef, type ReactNode } from "react";
import { Menu, Search, SlidersHorizontal, X } from "lucide-react";

export function MobilePanel({
  children,
  title,
  menu = false,
  en,
}: {
  children: ReactNode;
  title: string;
  menu?: boolean;
  en: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className={menu ? "mobile" : "mobile btn"}
        aria-haspopup="dialog"
        aria-label={title}
        onClick={() => ref.current?.showModal()}
      >
        {menu ? (
          <Menu />
        ) : (
          <>
            <Search />
            {title}
            <SlidersHorizontal />
          </>
        )}
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) ref.current?.close();
        }}
      >
        <button
          type="button"
          className="close"
          aria-label={en ? "Close" : "বন্ধ করুন"}
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <h3>{title}</h3>
        {children}
      </dialog>
    </>
  );
}
