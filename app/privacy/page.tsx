import Link from "@/components/Link";
import { Suspense } from "react";

export default function Home() {
    return (
        <Suspense fallback={<div className="container-height grid place-items-center">Loading...</div>}>
          <div className="flex flex-col h-full fade-in">
            <div className="w-full text-center mb-8">
              <h1
              className={`
                relative inline-block text-5xl lg:text-7xl font-bold
                bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-indigo-500 to-purple-600
                px-4 py-2 mb-4
              `}
              >
                Privacy Policy
              </h1>
              <p className="text-lg text-gray-300 mt-2">
                Effective date: 16th September 2023
              </p>
            </div>
            <div className="p-6 flex flex-col">
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                1. Introduction
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                PaceMan ("us", "we", or "our") operates https://paceman.gg/, as well as the PaceMan client applications (hereinafter referred to as "Services").
                <br/><br/>
                Our Privacy Policy governs your visit to https://paceman.gg/, as well as your usage of the  PaceMan client applications, and explains how we collect, safeguard and disclose information that results from your use of our Services. We use your data to provide and improve our Services.
                <br/><br/>
                By using our Services, you agree to the collection and use of information in accordance with this policy. Unless otherwise defined in this Privacy Policy, the terms used in this Privacy Policy have the same meanings as in our Terms and Conditions.
                <br/><br/>
              </p>
              <br/>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                2. Information Collection and Use
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                We collect several different types of information for various purposes to provide and improve our Services to you.
              </p>
              <br/>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                3. Personal Data
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                While using our Services, we may ask you to provide us with certain personally identifiable information that can be used to contact or identify you ("Personal Data"). Personally identifiable information may include, but is not limited to:
              </p>
              <ul className="text-gray-300 mb-4 ml-4 text-base list-outside list-disc">
                <li>Usage Data</li>
                <li>Minecraft Account and Third Parties Data ("Other Data")</li>
              </ul>
              <br/>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                4. Usage Data
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                We may also collect information that your browser sends whenever you visit our Services or when you access Services by or through a mobile device ("Usage Data"). This Usage Data may include information such as your computer's Internet Protocol address (e.g. IP address), browser type, browser version, the pages of our Services that you visit, the time and date of your visit, the time spent on those pages, unique device identifiers and other diagnostic data. When you access Services with a mobile device, this Usage Data may include information such as the type of mobile device you use, your mobile device unique ID, the IP address of your mobile device, your mobile operating system, the type of mobile Internet browser you use, unique device identifiers and other diagnostic data.
              </p>
              <br/>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                5. Other Data
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                While using our Services, we may also collect the following information:
              </p>
              <ul className="text-gray-300 mb-4 ml-4 text-base list-outside list-disc">
                <li>Minecraft account UUID and username. We check Java Edition ownership at sign-in and discard Microsoft, Xbox and Minecraft access tokens.</li>
                <li>Twitch IDs and usernames for your primary and optional alternate channels. These links can appear publicly with your Minecraft profile. Removing an alternate channel preserves historical runs. We discard Twitch access tokens after linking.</li>
                <li>A session cookie keeps you signed in for up to 30 days. We store a hash of the session identifier. Signing out ends that session.</li>
                <li>Your separate PaceMan tracker access token stays active until replaced or disabled.</li>
              </ul>
              <br/>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                6. Use of Data
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                PaceMan uses the collected data for various purposes:
              </p>
              <ul className="text-gray-300 mb-4 ml-4 text-base list-outside list-disc">
                <li>To provide and maintain our Services</li>
                <li>To notify you about changes to our Services</li>
                <li>To allow you to participate in interactive features of our Services when you choose to do so</li>
                <li>To provide customer care and support</li>
                <li>To provide analysis or valuable information so that we can improve the Services</li>
                <li>To monitor the usage of the Services</li>
                <li>To detect, prevent, and address technical issues</li>
              </ul>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                7. Transfer of Data
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                Your information, including Personal Data, may be transferred to — and maintained on — computers located outside of your state, province, country or other governmental jurisdiction where the data protection laws may differ from those of your jurisdiction. If you are located outside the United States of America and choose to provide information to us, please note that we transfer the data, including Personal Data, to the United States of America and process it there. Your consent to this Privacy Policy followed by your submission of such information represents your agreement to that transfer. PaceMan will take all the steps reasonably necessary to ensure that your data is treated securely and in accordance with this Privacy Policy and no transfer of your Personal Data will take place to an organisation or a country unless there are adequate controls in place including the security of your data and other personal information.
              </p>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                8. Disclosure of Data
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                We may disclose personal information that we collect, or you provide:
              </p>
              <ul className="text-gray-300 mb-4 ml-4 text-base list-outside list-disc">
                <li>
                  Disclosure for Law Enforcement.
                  <br/>
                  <br/>
                  Under certain circumstances, we may be required to disclose your Personal Data if required to do so by law or in response to valid requests by public authorities.
                  <br/>
                  <br/>
                </li>
                <li>
                  Business Transaction.
                  <br/>
                  <br/>
                  If we or our subsidiaries are involved in a merger, acquisition or asset sale, your Personal Data may be transferred.
                  <br/>
                  <br/>
                </li>
                <li>
                  Other cases.
                  <br/>
                  <br/>
                  We may disclose your information also:
                  <br/>
                </li>
              </ul>
              <ul className="text-gray-300 mb-4 ml-12 text-base list-outside list-disc">
                <li>To our subsidiaries and affiliates</li>
                <li>To contractors, service providers, and other third parties we use to support our business</li>
              </ul>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                9. Service Providers
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                We may employ third party companies and individuals to facilitate our Services ("Service Providers"), provide Services on our behalf, perform Service-related services or assist us in analysing how our Services are used. These third parties have access to your Personal Data only to perform these tasks on our behalf and are obligated not to disclose or use it for any other purpose.
              </p>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                10. Links to Other Sites
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                Our Services may contain links to other sites that are not operated by us. If you click a third party link, you will be directed to that third party's site. We strongly advise you to review the Privacy Policy of every site you visit. We have no control over and assume no responsibility for the content, privacy policies or practices of any third party sites or services.
              </p>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                11. Children's Privacy
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                Our Services are not intended for use by children under the age of 13 ("Children"). We do not knowingly collect personally identifiable information from Children under 13. If you become aware that a Child has provided us with Personal Data, please contact us. If we become aware that we have collected Personal Data from Children without verification of parental consent, we take steps to remove that information from our servers.
              </p>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                12. Changes to this Privacy Policy
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page. We will let you know via email and/or a prominent notice on our Services, prior to the change becoming effective and update the "effective date" at the top of this Privacy Policy. You are advised to review this Privacy Policy periodically for any changes. Changes to this Privacy Policy are effective when they are posted on this page.
              </p>
              <h3 className="text-3xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500 mb-5">
                13. Contact Us
              </h3>
              <p className="text-gray-300 mb-4 text-base">
                If you have any questions about this Privacy Policy, please contact us:
              </p>
              <ul className="text-gray-300 mb-4 ml-12 text-base list-outside list-disc">
                <li>
                  By email:&nbsp;
                  <Link
                    link="mailto:specnrr@gmail.com"
                    variant="subtle"
                    className="text-base underline"
                  >
                    specnrr@gmail.com
                  </Link>
                </li>
                <li>
                  By joining our Discord server:&nbsp;
                  <Link
                    link="https://discord.com/invite/tXxwrYw"
                    variant="subtle"
                    className="text-base underline"
                  >
                    https://discord.com/invite/tXxwrYw
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </Suspense>
    )
}