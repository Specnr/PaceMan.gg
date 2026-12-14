"use client";
import React, { createContext, useState, useContext, ReactNode } from "react";
import AuthModal from "@/components/modals/AuthModal";
import TutorialModal from "@/components/modals/TutorialModal";
import RulesModal from "@/components/modals/RulesModal";

type ModalContextType = {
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

  const openAuthModal = () => setShowAuthModal(true);
  const closeAuthModal = () => setShowAuthModal(false);

  const openTutorialModal = () => setShowTutorialModal(true);
  const closeTutorialModal = () => setShowTutorialModal(false);

  const openRulesModal = () => setShowRulesModal(true);
  const closeRulesModal = () => setShowRulesModal(false);

  return (
    <ModalContext.Provider value={{
      showAuthModal, openAuthModal, closeAuthModal,
      showTutorialModal, openTutorialModal, closeTutorialModal,
      showRulesModal, openRulesModal, closeRulesModal,
     }}>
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