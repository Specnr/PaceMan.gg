import { useModalTransition } from "./useModalTransition";
import Link from "../Link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTimes } from "@fortawesome/free-solid-svg-icons";
import { useModal } from "@/app/context/ModalContext";

export default function Modal({ onClose }: { onClose: () => void }) {
  const { openRulesModal } = useModal();
  const { ref, dismiss } = useModalTransition<HTMLDivElement>(onClose);
  return (
    <div ref={ref} className="modal-layer flex justify-center items-center overflow-x-hidden overflow-y-auto fixed inset-0 z-[100] outline-none focus:outline-none bg-gray-900/80 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl mx-auto modal-panel">
        <div className="bg-gray-800/90 text-white border border-gray-700 rounded-xl shadow-xl relative flex flex-col w-full outline-none focus:outline-none">
          {/* Header */}
          <div className="flex flex-col items-center justify-center p-5 border-b border-gray-700">
            <h3 className="text-2xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500">
              Setup
            </h3>
            <button
              onClick={() => dismiss()}
              className="absolute right-5 w-8 h-8 flex justify-center items-center rounded-full hover:bg-gray-700 transition-colors duration-200 text-gray-400 hover:text-white"
              aria-label="Close modal"
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>
          {/* Body */}
          <div className="p-6 flex flex-1 flex-col justify-center items-center">
            <h3 className="text-xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-2">
              Prerequisites
            </h3>
            <ul className="text-gray-300 mb-4 ml-4 text-base self-start list-disc">
              <li>
                Install the latest&nbsp;
                <Link
                  link="https://github.com/RedLime/SpeedRunIGT/releases/latest"
                  variant="subtle"
                  className="text-base underline"
                >
                  SpeedrunIGT update.
                </Link>
              </li>
              <li>
                Read and follow&nbsp;
                <button
                  className="text-base underline cursor-pointer"
                  onClick={() => dismiss(openRulesModal)}
                >
                  the rules!
                </button>
              </li>
              <li>
                <Link
                  link="https://mc.sr/mods"
                  variant="subtle"
                  className="text-base underline"
                >
                  Ensure all of your mods are legal!
                </Link>
              </li>
              <li>Set your timer category on all instances to Any% or All Advancements depending on the category you are running.</li>
            </ul>
            <h3 className="text-xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-2">
              Setup
            </h3>
            <ol className="text-gray-300 mb-4 ml-4 text-base list-outside list-decimal">
              <li>Select “Sign In” at the top of the page and use the Microsoft account that owns your Minecraft Java profile.</li>
              <br/>
              <li>Check your Minecraft name, then link the Twitch account you stream on. Existing links carry over. If you stream on a second channel, you can authorize it under “Alternate Twitch” in My Account. This is optional.</li>
              <br/>
              <li>If your tracker is already configured, keep using your existing token. Otherwise, select “Generate Access Token”.</li>
              <br/>
              <li>Select “Copy” before closing the account window. The token is only shown once.</li>
              <br/>
              <li>
                If not using Jingle, download&nbsp;
                <Link
                  link="https://github.com/PaceMan-MCSR/PaceMan-Tracker/releases/latest"
                  variant="subtle"
                  className="text-base underline"
                >
                  paceman-tracker-x.x.x.jar
                </Link>
                . You will open this app before each session.
              </li>
              <br/>
              <li>If using Jingle, click Plugins {'-> '} PaceMan Tracker. If not, open the paceman-tracker jar file. Put your access code that you copied into the textbox and click Save.</li>
            </ol>
            <h3 className="text-xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-2">
              Notes
            </h3>
            <ul className="text-gray-300 mb-4 ml-4 text-base list-outside list-disc">
              <li>Signing out of PaceMan or changing your Twitch account keeps your tracker token active.</li>
              <li>If you lose or expose your token, open My Account and choose “Generate New Token”. Replace the old token in your tracker. Your trophies and linked accounts stay intact.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
