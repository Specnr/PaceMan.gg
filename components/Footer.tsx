"use client";
import React from "react";
import { usePathname } from 'next/navigation';
import Link from "./Link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faKey } from "@fortawesome/free-solid-svg-icons";
import { faDiscord, faGithub } from "@fortawesome/free-brands-svg-icons";
import { faBook, faScroll, faShield } from "@fortawesome/free-solid-svg-icons";
import { useModal } from "@/app/context/ModalContext";
import { IconProp } from "@fortawesome/fontawesome-svg-core";

const Footer = () => {
  const pathname = usePathname();
  const { openAuthModal, openTutorialModal, openRulesModal } = useModal();

  const footerLinks = [
    {
      name: "Discord",
      link: "https://discord.gg/t63gGSWvdV",
      isExternal: true,
      icon: faDiscord as IconProp
    },
    {
      name: "Tracker",
      link: `https://github.com/PaceMan-MCSR/PaceMan${pathname?.includes("aa") ? "-AA-" : "-"}Tracker/releases`,
      isExternal: true,
      icon: faGithub as IconProp
    },
  ];

  const footerModals = [
    {
      name: "Tutorial",
      modal: openTutorialModal,
      icon: faBook as IconProp
    },
    {
      name: "Rules",
      modal: openRulesModal,
      icon: faScroll as IconProp
    },
  ]

  return (
    <div className="text-center">
      <div className="mb-6">
        <button
          className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-medium py-2 px-6 rounded-md transition-all duration-200 shadow-lg hover:shadow-purple-500/20"
          onClick={openAuthModal}
        >
          <FontAwesomeIcon icon={faKey as IconProp} className="mr-2" />
          Generate Access Token
        </button>
      </div>

      <div className="flex flex-wrap justify-center gap-2 md:gap-4 text-sm">
        {footerLinks.map((link, index) => (
          <React.Fragment key={link.name}>
            <div className="flex items-center">
              <Link
                stay={!link.isExternal}
                link={link.link}
                className="text-gray-300 hover:text-white transition-colors duration-200 flex items-center"
              >
                <FontAwesomeIcon icon={link.icon} className="mr-2 w-4 h-4" />
                {link.name}
              </Link>
            </div>
            {index < footerLinks.length - 1 && (
              <span className="text-gray-600 hidden md:inline">•</span>
            )}
          </React.Fragment>
        ))}
        <span className="text-gray-600 hidden md:inline">•</span>
        {footerModals.map((modal, index) => (
          <React.Fragment key={modal.name}>
            <div className="flex items-center">
              <button onClick={modal.modal} className="text-purple-400 hover:text-white underline-offset-2 hover:underline transition-colors duration-200 flex items-center">
                <FontAwesomeIcon icon={modal.icon} className="mr-2 w-4 h-4" />
                {modal.name}
              </button>
            </div>
            {index < footerModals.length - 1 && (
              <span className="text-gray-600 hidden md:inline">•</span>
            )}
          </React.Fragment>
        ))}
        <span className="text-gray-600 hidden md:inline">•</span>
        <React.Fragment key="Privacy Policy">
          <div className="flex items-center">
            <Link
              stay={true}
              link="/privacy"
              className="text-gray-300 hover:text-white transition-colors duration-200 flex items-center"
            >
              <FontAwesomeIcon icon={faShield as IconProp} className="mr-2 w-4 h-4" />
              Privacy Policy
            </Link>
          </div>
        </React.Fragment>
      </div>

      <div className="mt-4 text-xs text-gray-500">
        © {new Date().getFullYear()} PaceMan
      </div>
    </div>
  );
};

export default Footer;
