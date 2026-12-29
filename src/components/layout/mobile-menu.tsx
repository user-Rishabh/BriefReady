"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";

import { Button } from "@/components/ui/button";

interface MobileMenuProps {
  className?: string;
  /** Receives a function that closes the menu, for links to call. */
  children: (close: () => void) => React.ReactNode;
}

/** The menu button and panel for small screens. The parent must be positioned. */
export function MobileMenu({ className, children }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className={className}>
      <Button
        ref={toggleRef}
        variant="ghost"
        size="icon"
        className="-mr-2"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </Button>
      {open && (
        <nav
          id="mobile-nav"
          aria-label="Main"
          className="absolute inset-x-0 top-full border-b bg-background px-5 pt-2 pb-5"
        >
          {children(() => setOpen(false))}
        </nav>
      )}
    </div>
  );
}
