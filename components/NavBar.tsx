"use client";
import PlayerHead, { usePlayerProfile } from "./PlayerHead";
import { useModal } from "@/app/context/ModalContext";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faTimes } from "@fortawesome/free-solid-svg-icons";

const tabStyle = "px-4 py-2 rounded-md transition-colors duration-200 text-lg";
const inactiveTabStyle = "text-gray-300 hover:text-white hover:bg-gray-800";

export default function NavBar() {
  const { account, accountError, openAuthModal } = useModal();
  const profile = usePlayerProfile(account?.uuid);
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const navItems = [
    { name: "Home", path: "/" },
    { name: "AA", path: "/aa" },
    { name: "Events", path: "/events/latest" },
    { name: "Stats", path: "/stats" },
    { name: "Leaderboard", path: "/lb/monthly" },
  ];

  return (
    <div className="z-50 flex w-full items-center justify-between">
      {/* Mobile menu button */}
      <button
        aria-label="Toggle navigation"
        className="lg:hidden text-white p-2 focus:outline-none"
        onClick={() => setIsMenuOpen(!isMenuOpen)}
      >
        <FontAwesomeIcon icon={isMenuOpen ? faTimes : faBars} size="lg" />
      </button>

      {/* Desktop navigation */}
      <div className="hidden lg:flex items-center space-x-1">
        {navItems.map((item, index) => (
          <div key={item.path} className="flex items-center">
            <Link
              href={item.path}
              prefetch={false}
              className={`${tabStyle} ${
                pathname === item.path
                  ? "text-purple-400 font-medium"
                  : inactiveTabStyle
              }`}
            >
              {item.name}
            </Link>
            {index < navItems.length - 1 && (
              <span className="text-gray-600">|</span>
            )}
          </div>
        ))}
      </div>

      {/* Mobile navigation */}
      {isMenuOpen && (
        <div className="lg:hidden absolute top-12 left-0 bg-gray-900 border border-gray-800 rounded-md shadow-lg p-2 w-48">
          {navItems.map((item) => (
            <Link
              key={item.path}
              href={item.path}
              prefetch={false}
              className={`block px-4 py-2 rounded-md transition-colors duration-200 ${
                pathname === item.path
                  ? "text-purple-400 bg-gray-800 font-medium"
                  : "text-gray-300 hover:text-white hover:bg-gray-800"
              }`}
              onClick={() => setIsMenuOpen(false)}
            >
              {item.name}
            </Link>
          ))}
        </div>
      )}
      <button
        hidden={account === undefined && !accountError}
        onClick={() => {
          setIsMenuOpen(false);
          openAuthModal();
        }}
        className={
          account
            ? `flex items-center gap-2 ${tabStyle} ${inactiveTabStyle}`
            : "rounded-md bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-sm font-semibold shadow-lg hover:from-purple-700 hover:to-indigo-700"
        }
      >
        {account ? (
          <>
            <PlayerHead
              profile={profile}
              width={26}
              height={26}
              alt=""
              hideUntilLoaded
            />
            {profile?.username ?? account.username}
          </>
        ) : (
          "Sign In"
        )}
      </button>
    </div>
  );
}
