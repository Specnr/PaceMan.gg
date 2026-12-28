"use client";
import React, {
  useEffect,
  createContext,
  useState,
  useContext,
  ReactNode,
} from "react";
import AuthModal from "@/components/modals/AuthModal";
import TutorialModal from "@/components/modals/TutorialModal";
import RulesModal from "@/components/modals/RulesModal";

import useSWR from "swr";

type Account = {
  uuid: string;
  username: string;
  banned: boolean;
  twitch: { id: string; name: string | null } | null;
  alt: { id: string; name: string | null } | null;
  hasToken: boolean;
  revision: number;
};
async function session(url: string): Promise<Account | null> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw Error("Account unavailable");
  return response.json();
}
type ModalContextType = {
  account: Account | null | undefined;
  refresh: () => Promise<Account | null | undefined>;
  accountError: boolean;
  notice: string;

  showAuthModal: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;

  showTutorialModal: boolean;
  openTutorialModal: () => void;
  closeTutorialModal: () => void;

  showRulesModal: boolean;
  openRulesModal: () => void;
  closeRulesModal: () => void;
};

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export function ModalProvider({ children }: { children: ReactNode }) {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showTutorialModal, setShowTutorialModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);

  const {
    data: account,
    mutate: refresh,
    error,
  } = useSWR("/api/auth/session", session, {
    revalidateOnFocus: true,
    errorRetryCount: 1,
  });
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const url = new URL(location.href);
    const status = url.searchParams.get("account");
    if (
      !status ||
      ![
        "open",
        "expired",
        "ownership",
        "cancelled",
        "failed",
        "primary-conflict",
        "same-alt",
        "alt-conflict",
        "alt-linked",
        "alt-removed",
      ].includes(status)
    )
      return;
    url.searchParams.delete("account");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    setNotice(status);
    setShowAuthModal(true);
  }, []);
  const openAuthModal = () => {
    setNotice("");
    setShowAuthModal(true);
    void refresh();
  };
  const closeAuthModal = () => setShowAuthModal(false);

  const openTutorialModal = () => setShowTutorialModal(true);
  const closeTutorialModal = () => setShowTutorialModal(false);

  const openRulesModal = () => setShowRulesModal(true);
  const closeRulesModal = () => setShowRulesModal(false);

  return (
    <ModalContext.Provider
      value={{
        account,
        refresh,
        accountError: !!error,
        notice,
        showAuthModal,
        openAuthModal,
        closeAuthModal,
        showTutorialModal,
        openTutorialModal,
        closeTutorialModal,
        showRulesModal,
        openRulesModal,
        closeRulesModal,
      }}
    >
      {children}
      {showAuthModal && <AuthModal onClose={closeAuthModal} />}
      {showTutorialModal && <TutorialModal onClose={closeTutorialModal} />}
      {showRulesModal && <RulesModal onClose={closeRulesModal} />}
    </ModalContext.Provider>
  );
}

export function useModal() {
  const context = useContext(ModalContext);
  if (context === undefined) {
    throw new Error("useModal must be used within a ModalProvider");
  }
  return context;
}
