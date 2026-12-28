import { useModalTransition } from "./useModalTransition";
import Link from "../Link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTimes } from "@fortawesome/free-solid-svg-icons";

export default function Modal({ onClose }: { onClose: () => void }) {
  const { ref, dismiss } = useModalTransition<HTMLDivElement>(onClose);
  return (
    <div ref={ref} className="modal-layer flex justify-center items-center overflow-x-hidden overflow-y-auto fixed inset-0 z-[100] outline-none focus:outline-none bg-gray-900/80 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl mx-auto modal-panel">
        <div className="bg-gray-800/90 text-white border border-gray-700 rounded-xl shadow-xl relative flex flex-col w-full outline-none focus:outline-none">
          {/* Header */}
          <div className="flex flex-col items-center justify-center p-5 border-b border-gray-700">
            <h3 className="text-2xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500">
              Rules
            </h3>
            <p className="text-m text-gray-300">
              Effective date: 7th July 2024
            </p>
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
            <ul className="text-gray-300 mb-4 ml-4 text-base list-outside list-disc">
              <li>All runs submitted must be done by yourself, and must be associated with your own accounts. This means you cannot share access codes, nor can you create an access code that is linked to any account you do not own.</li>
              <br/>
              <li>All completions must be done <b>while streaming on your live account</b> (either main or alt). If not live for the whole duration of the run, the completion will not be submitted by the tracker and may be removed if it is submitted anyway.</li>
              <br/>
              <li>Unless running All Advancements (which requires the AA category), all runs <b>must have Any% category selected</b>, this is to ensure completions are autoretimed.</li>
              <br/>
              <li>You are strongly encouraged to <b>have VODs enabled on your Twitch account</b>. If any completion is deemed suspicious it will most likely be removed if we cannot review the run on your Twitch channel.</li>
              <br/>
              <li>All pace submissions or completions must be sent via an unedited version of the official PaceMan tracker. Any attempt to circumvent this will result in a permanent ban.</li>
              <br/>
              <li>
                Please follow the SRC Minecraft&nbsp;
                <Link
                  link="https://www.speedrun.com/mc?h=Any_Glitchless-Random_Seed-1.16&rules=game"
                  variant="subtle"
                  className="text-base underline"
                >
                  Any% 
                </Link>
                &nbsp;or&nbsp;
                <Link
                  link="https://www.speedrun.com/mc?h=all-advancements-rsg-1-16&x=xk9gz16d-p853vv0n.01343grl-789je4qn.klrw35m1&rules=category"
                  variant="subtle"
                  className="text-base underline"
                >
                  All Advancements
                </Link>
                &nbsp;ruleset, if you don't your run may be removed.
              </li>
              <br/>
              <li>"Pace Baiting" is not allowed. This is when a player intentionally does a first portal when they don't have enough resources and have no effective ways of getting more resources (ie 1 rod + 1 pearl) at a pingable pace just to get viewers.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
