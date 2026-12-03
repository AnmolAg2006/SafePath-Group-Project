"use client";

import { useEffect, useRef, useState } from "react";
import { SignOutButton, useUser } from "@clerk/nextjs";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";

export default function Header() {
  const { user } = useUser();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  if (!user) return null;

  return (
    <header className="sticky top-0 z-[1000] border-b bg-white">
      <div className="flex items-center justify-between px-8">
        <Link href="/dashboard" aria-label="SafePath dashboard">
          <img src="/logo.svg" alt="SafePath" className="h-16 w-auto" />
        </Link>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-label="Open account menu"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls="account-menu"
            onClick={() => setOpen((value) => !value)}
            className="flex cursor-pointer items-center gap-3 focus:outline-none"
          >
            <img
              src={user.imageUrl}
              alt=""
              className="h-10 w-10 rounded-full border"
            />
            <span className="hidden font-medium text-gray-800 md:block">
              {user.fullName || user.firstName || "User"}
            </span>
          </button>

          <AnimatePresence>
            {open && (
              <motion.div
                id="account-menu"
                role="menu"
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="absolute right-0 z-[1100] mt-4 w-72 rounded-xl border border-white/10 bg-slate-900 text-white shadow-2xl"
              >
                <div className="flex items-center gap-3 border-b border-white/10 p-4">
                  <img
                    src={user.imageUrl}
                    alt=""
                    className="h-12 w-12 rounded-full"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">
                      {user.fullName || user.firstName || "User"}
                    </div>
                    <div className="truncate text-sm text-slate-400">
                      {user.primaryEmailAddress?.emailAddress}
                    </div>
                  </div>
                </div>

                <div className="py-2">
                  <Link
                    href="/profile"
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="block w-full px-4 py-2.5 text-left text-slate-200 transition hover:bg-slate-800"
                  >
                    Edit profile
                  </Link>
                  <SignOutButton>
                    <button
                      type="button"
                      role="menuitem"
                      className="w-full px-4 py-2.5 text-left text-slate-200 transition hover:bg-slate-800"
                    >
                      Sign out
                    </button>
                  </SignOutButton>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
