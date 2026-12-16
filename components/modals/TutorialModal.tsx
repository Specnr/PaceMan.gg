import Link from "../Link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTimes } from "@fortawesome/free-solid-svg-icons";
import { useModal } from "@/app/context/ModalContext";

export default function Modal({ onClose }: { onClose: () => void }) {
  const { openRulesModal } = useModal();
  return (
    <div className="flex justify-center items-center overflow-x-hidden overflow-y-auto fixed inset-0 z-[100] outline-none focus:outline-none bg-gray-900/80 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl mx-auto slide-in">
        <div className="bg-gray-800/90 text-white border border-gray-700 rounded-xl shadow-xl relative flex flex-col w-full outline-none focus:outline-none">
          {/* Header */}
          <div className="flex flex-col items-center justify-center p-5 border-b border-gray-700">
            <h3 className="text-2xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500">
              Setup
            </h3>
            <button
              onClick={onClose}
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
                  onClick={() => { onClose(); openRulesModal(); }}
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
              <li className="font-bold">Please do this in incognito mode to avoid wrong Minecraft/Twitch account login.</li>
            </ul>
            <h3 className="text-xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-2">
              Setup
            </h3>
            <ol className="text-gray-300 mb-4 ml-4 text-base list-outside list-decimal">
              <li>Outside this menu, click the “Generate Access Token” button at the bottom of the page.</li>
              <br/>
              <li>Either click on "Microsoft Login" or join the Minecraft server listed and follow the instructions, putting that token in the textbox and pressing Generate Token.</li>
              <br/>
              <li>It may ask you to login with Twitch, so do that if you need to. Make sure that you log in with <b>your main Twitch account that you stream on</b>. If you stream on an alt account a lot, feel free to send me a DM on Discord (@specnr) and I will add that.</li>
              <br/>
              <li>You will then be brought to a page with your access token, click “Click to copy”.</li>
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
              <li>We use zero trust oAuth. That means that logging into your Microsoft account and Twitch account are both safe, and you only give us access to what we ask for. All we store is your Minecraft UUID and your Twitch user id.</li>
              <li>If you lose your access token or it gets shown to the public, please go through the process of making a new one again. Your old one will be overwritten, but all trophies and Twitch accounts will remain.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
