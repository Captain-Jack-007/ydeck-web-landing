import type { Metadata } from 'next';

import {
  LegalContactDetails,
  LegalDocument,
  LegalSection,
} from '@/components/ydeck/LegalDocument';
import { legalCompany, type LegalSectionLink } from '@/components/ydeck/data/legal';

export const metadata: Metadata = {
  title: 'Privacy Policy | YDeck',
  description: 'Learn how YDeck collects, uses, protects and manages information.',
  alternates: {
    canonical: '/privacy',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'Privacy Policy | YDeck',
    description: 'Learn how YDeck collects, uses, protects and manages information.',
    url: '/privacy',
    type: 'website',
  },
};

const sections = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'information-we-collect', label: 'Information We Collect' },
  { id: 'how-we-use-information', label: 'How We Use Information' },
  { id: 'ai-processing', label: 'AI and Automated Processing' },
  { id: 'company-files', label: 'Company Knowledge and Files' },
  { id: 'instagram-meta-data', label: 'Instagram and Meta Platform Data' },
  { id: 'voice-agent', label: 'Voice Agent and Phone Calls' },
  { id: 'service-providers', label: 'Service Providers' },
  { id: 'sharing', label: 'Sharing of Information' },
  { id: 'retention', label: 'Data Retention' },
  { id: 'deletion', label: 'Data Deletion' },
  { id: 'security', label: 'Data Security' },
  { id: 'international', label: 'International Processing' },
  { id: 'rights', label: 'Your Rights' },
  { id: 'children', label: "Children's Privacy" },
  { id: 'changes', label: 'Changes to This Policy' },
  { id: 'contact', label: 'Contact' },
] as const satisfies readonly LegalSectionLink[];

/*
 * Facts this page states, and where they come from in ydeck-main-cloud-server (keep them in step):
 * - AI providers: src/modules/agents/cloudLlm.ts (DeepSeek first, then Qwen, then OpenAI).
 * - Speech: src/modules/speech/providers (Aisha, VoiceLab); recording off by default (src/models/VoiceAgent.ts).
 * - File search embeddings run on YDeck's own server (src/config/embeddings.ts, bge-m3);
 *   learning from a file sends its text to the AI provider (knowledge extraction).
 * - Sign-in email: Resend (src/modules/auth/providers/resendAuthMailSender.ts).
 * - Account deletion: 30-day grace period (src/config/account.ts, ACCOUNT_DELETION_GRACE_DAYS).
 */
export default function PrivacyPage() {
  return (
    <LegalDocument
      activePath="/privacy"
      description="How YDeck handles and protects information."
      sections={sections}
      title="Privacy Policy"
    >
      <LegalSection id="introduction" title="Introduction">
        <p>
          YDeck is operated by GLOBANCE GROUP LIMITED (&quot;Globance&quot;, &quot;YDeck&quot;,
          &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;), a company established in Hong Kong. YDeck
          is a workspace where businesses run AI agents that work from the business&apos;s own
          company knowledge. Today this includes Sales Agent, which answers customer messages on
          connected channels such as Instagram, and Sales Operator, where the business&apos;s team
          reviews conversations and takes them over. Voice Agent, which answers customer phone
          calls, is being prepared.
        </p>
        <p>
          This Privacy Policy describes how we collect, process, store, use, share, and delete
          personal and business information when you visit YDeck, create an account, use our
          services, or connect an authorized third-party service. It also covers information about
          a business&apos;s customers that YDeck processes for that business, for example when a
          customer sends an Instagram message to a business that uses Sales Agent.
        </p>
        <p>
          When YDeck processes a business&apos;s customer conversations, company knowledge, or call
          data, the business decides why that information is processed, and YDeck processes it on
          the business&apos;s instructions. The business is responsible for telling its own
          customers how it uses YDeck where the law requires.
        </p>
      </LegalSection>

      <LegalSection id="information-we-collect" title="Information We Collect">
        <p>
          The information we collect depends on the features you use, the information you choose
          to provide, and the integrations you authorize. We do not collect every item below from
          every user.
        </p>

        <h3>Account and business information</h3>
        <p>When you create or manage a YDeck account or workspace, we may process:</p>
        <ul>
          <li>your name, display name, email address, and profile image;</li>
          <li>organization, workspace, membership, and role information;</li>
          <li>authentication method, account status, and session information; and</li>
          <li>preferences such as language, locale, and time zone.</li>
        </ul>

        <h3>Company knowledge</h3>
        <p>
          A business can give YDeck information about its products, services, prices, policies,
          and approved answers, either by typing it in or by uploading files such as documents and
          spreadsheets. YDeck&apos;s agents use this company knowledge to answer customer questions.
          The business decides what to upload and can edit or remove it.
        </p>

        <h3>Customer conversations</h3>
        <p>
          When a business connects a channel, YDeck processes the conversations on that channel:
          incoming messages, replies sent by Sales Agent or by the business&apos;s team, message
          metadata, and the lead details that Sales Agent records from a conversation, such as a
          customer&apos;s stated interest, team size, or next step.
        </p>

        <h3>Integration information</h3>
        <p>
          If you voluntarily connect a third-party service, such as Instagram, YDeck may receive
          information that you authorize the third party to provide. For an Instagram Professional
          account, this may include, depending on the permissions granted:
        </p>
        <ul>
          <li>Instagram Professional account identifiers and account or profile information;</li>
          <li>conversation identifiers, incoming messages, and message metadata;</li>
          <li>messages sent through YDeck on behalf of the connected business; and</li>
          <li>information required to establish and maintain the authorized connection.</li>
        </ul>
        <p>
          YDeck only accesses information permitted by the user&apos;s authorization and the
          applicable Meta APIs.
        </p>

        <h3>OAuth and access credentials</h3>
        <p>
          Integrations may require OAuth access tokens or similar credentials. We use these
          credentials only to establish, maintain, and operate integrations authorized by the
          customer, and we revoke our stored copy when the integration is disconnected.
        </p>

        <h3>Billing and usage information</h3>
        <p>
          YDeck charges for AI work in credits. We record the credits each workspace receives and
          uses, its plan, its trial period, and the records needed for invoices and payments. We do
          not store full payment card numbers on YDeck&apos;s servers.
        </p>

        <h3>Usage and technical information</h3>
        <p>
          When you use YDeck, we may process technical information generated by the service, such
          as browser or device information, IP address, session and security events, timestamps,
          feature usage, request identifiers, application logs, and error logs. YDeck uses cookies
          and similar technologies that are necessary to sign users in, keep sessions secure, and
          remember settings such as language. We do not use advertising cookies.
        </p>
      </LegalSection>

      <LegalSection id="how-we-use-information" title="How We Use Information">
        <p>We may use information to:</p>
        <ul>
          <li>provide, maintain, and improve YDeck functionality;</li>
          <li>create accounts, authenticate users, and administer workspaces;</li>
          <li>operate AI agents and process customer-requested tasks;</li>
          <li>connect and maintain third-party services authorized by the customer;</li>
          <li>receive customer messages and enable businesses to respond to them;</li>
          <li>maintain conversation context, lead details, and related business workflows;</li>
          <li>measure credit usage, run trials and plans, and send usage notices;</li>
          <li>diagnose errors, monitor reliability, and provide customer support;</li>
          <li>protect accounts, detect abuse, and respond to security threats; and</li>
          <li>comply with applicable law and enforce our agreements.</li>
        </ul>
        <p>
          We do not use a business&apos;s customer conversations, company knowledge, or call data to
          train AI models that are shared with other customers.
        </p>
      </LegalSection>

      <LegalSection id="ai-processing" title="AI and Automated Processing">
        <p>
          YDeck uses AI models to read customer messages, draft and send replies, understand what a
          customer is asking for, record lead details, answer questions from company knowledge, and
          summarize conversations.
        </p>
        <p>
          To do this, YDeck sends the text needed for each task, such as the conversation so far
          and the relevant company knowledge, to an AI model provider listed under{' '}
          <a href="#service-providers">Service Providers</a>. YDeck uses DeepSeek as its main AI
          provider. If DeepSeek is unavailable, the same request may be sent to Qwen (Alibaba
          Cloud) or OpenAI instead. These providers process the text to return a result.
        </p>
        <p>
          Automatic replies stay off for a channel until the business turns them on, and the
          business&apos;s team can review any conversation and take it over at any time. AI outputs
          may be incomplete or incorrect, and businesses remain responsible for how those outputs
          are used in their operations and communications.
        </p>
      </LegalSection>

      <LegalSection id="company-files" title="Company Knowledge and Files">
        <p>
          Files a business uploads are stored on YDeck&apos;s servers. To make a file searchable,
          YDeck splits it into passages and indexes them with a search model that runs on
          YDeck&apos;s own server, so this step does not send the file to an outside provider.
        </p>
        <p>
          When YDeck learns from a file, for example to pick out products, prices, and answers to
          common questions, it sends the file&apos;s text to the AI model provider in parts. When
          Sales Agent answers a customer, the passages relevant to that question are sent to the AI
          model provider together with the conversation.
        </p>
        <p>
          Businesses should not upload information that their agents do not need to answer
          customers, such as passwords, payment card numbers, or other people&apos;s sensitive
          personal data.
        </p>
      </LegalSection>

      <LegalSection id="instagram-meta-data" title="Instagram and Meta Platform Data">
        <p>
          YDeck does not access an Instagram account unless the business explicitly chooses to
          connect its Instagram Professional account. The business connects through Instagram
          Login, Meta&apos;s official authentication, and YDeck requests only the permissions needed
          for Sales Agent: reading basic account information, and receiving and sending direct
          messages.
        </p>
        <p>
          We use authorized Instagram data only to provide messaging and related Sales Agent
          functionality: receiving, displaying, organizing, and answering customer conversations,
          and recording lead details from them. Message text is sent to the AI model provider
          described above so that Sales Agent can reply.
        </p>
        <p>
          <strong>YDeck does not sell Instagram message data.</strong> We do not use Meta Platform
          data for advertising, to build advertising profiles, or to train AI models shared with
          other customers, and we do not sell or transfer it to advertisers or data brokers.
        </p>
        <p>
          A business can disconnect Instagram in YDeck&apos;s channel settings or remove
          YDeck&apos;s access in Instagram&apos;s settings. Either one stops YDeck from receiving new
          messages and revokes the access token YDeck stored. Conversations already received stay
          in the workspace until the business deletes its account or asks us to delete them, as
          explained on our <a href="/data-deletion">User Data Deletion page</a>.
        </p>
        <p>Meta does not sponsor or endorse YDeck.</p>
      </LegalSection>

      <LegalSection id="voice-agent" title="Voice Agent and Phone Calls">
        <p>
          Voice Agent answers a business&apos;s customer phone calls using that business&apos;s
          company knowledge. It is being prepared and is not yet generally available. When a
          business uses it:
        </p>
        <ul>
          <li>
            the caller&apos;s speech is turned into text, and the agent&apos;s replies are turned into
            speech, by the speech providers listed under{' '}
            <a href="#service-providers">Service Providers</a>;
          </li>
          <li>
            the text of each call is stored, together with the caller&apos;s phone number and call
            times, so the business can review the call and follow up; and
          </li>
          <li>
            audio recording is off by default. Calls are recorded only if the business turns
            recording on once that option is available, and the business is responsible for
            telling callers and getting any consent the law requires.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="service-providers" title="Service Providers">
        <p>
          We use the following service providers to run YDeck. Each receives only the information
          it needs for its task.
        </p>
        <ul>
          <li>
            <strong>DigitalOcean</strong> hosts YDeck&apos;s servers and databases, in Singapore.
          </li>
          <li>
            <strong>Vercel</strong> hosts the YDeck website and web app.
          </li>
          <li>
            <strong>DeepSeek</strong> is YDeck&apos;s main AI model provider.{' '}
            <strong>Qwen (Alibaba Cloud)</strong> and <strong>OpenAI</strong> are used when DeepSeek
            is unavailable.
          </li>
          <li>
            <strong>Aisha</strong> and <strong>VoiceLab</strong> turn speech into text and text into
            speech for Voice Agent.
          </li>
          <li>
            <strong>Resend</strong> sends sign-in, verification, and account emails.
          </li>
          <li>
            <strong>Meta</strong> delivers and sends Instagram messages for businesses that connect
            Instagram.
          </li>
          <li>
            Local payment providers in Uzbekistan, such as <strong>Payme</strong> and{' '}
            <strong>Click</strong>, process payments for paid plans and credit packs. They receive
            the payment details you enter with them, and YDeck receives the payment result.
          </li>
        </ul>
        <p>
          We will update this list when we add or change a provider that processes personal
          information.
        </p>
      </LegalSection>

      <LegalSection id="sharing" title="Sharing of Information">
        <p>We share information only as reasonably necessary with:</p>
        <ul>
          <li>the service providers listed above;</li>
          <li>integrations and third-party services explicitly selected by the customer;</li>
          <li>professional advisers where disclosure is reasonably necessary; and</li>
          <li>courts, regulators, law enforcement, or other authorities where legally required.</li>
        </ul>
        <p>
          We may also disclose information in connection with a corporate transaction, subject to
          appropriate confidentiality and legal requirements.
        </p>
        <p>
          <strong>
            YDeck does not sell personal information or Instagram message content to advertisers or
            data brokers.
          </strong>
        </p>
      </LegalSection>

      <LegalSection id="retention" title="Data Retention">
        <p>
          We keep account, workspace, company knowledge, and conversation data for as long as the
          account or workspace exists, unless the business deletes it sooner. Short-lived security
          records, such as sign-in and verification codes, expire automatically, usually within a
          day. Billing records are kept for as long as tax and accounting law requires.
        </p>
        <p>
          After deletion, limited information may remain for a short time in backups and security
          logs until they are replaced. We do not use such information for any other purpose.
        </p>
      </LegalSection>

      <LegalSection id="deletion" title="Data Deletion">
        <p>
          You may request deletion of your personal information or data associated with an
          authorized integration by emailing{' '}
          <a href={`mailto:${legalCompany.email}`}>{legalCompany.email}</a>. Instructions specific to
          Meta and Instagram data are available on our{' '}
          <a href="/data-deletion">User Data Deletion page</a>.
        </p>
        <p>
          Signed-in YDeck users may also delete their account themselves. To begin, use the{' '}
          <a href="/settings/account?action=delete-account">Delete your YDeck account</a> link. You
          will be asked to confirm and, when a password is set, to enter it. The account is then
          scheduled for deletion 30 days later, and during those 30 days you can sign in and cancel.
          After that, we delete the account&apos;s personal information. An account that owns a
          shared workspace may need to hand over ownership first.
        </p>
      </LegalSection>

      <LegalSection id="security" title="Data Security">
        <p>
          We use administrative, organizational, and technical safeguards designed to protect
          information against unauthorized access, alteration, disclosure, loss, or destruction,
          including encrypted connections and access tokens that are kept only on our servers. More
          detail is on our <a href="/security">Security page</a>.
        </p>
        <p>
          No method of electronic transmission or storage can be guaranteed to be completely
          secure. Users are responsible for protecting their own credentials and promptly notifying
          us of suspected unauthorized access.
        </p>
      </LegalSection>

      <LegalSection id="international" title="International Processing">
        <p>
          YDeck serves businesses mainly in Uzbekistan and Central Asia. Our servers are in
          Singapore, and some of our service providers, including AI model providers, process
          information in other countries, including China and the United States. Businesses that use
          YDeck direct us to transfer information to these countries for the purposes in this
          policy. Where required by applicable law, we use appropriate safeguards for these
          transfers.
        </p>
      </LegalSection>

      <LegalSection id="rights" title="Your Rights">
        <p>
          Depending on where you live, applicable privacy law may provide you with certain rights,
          including access, correction, deletion, restriction, objection, withdrawal of consent
          where processing is based on consent, and data portability where legally applicable.
        </p>
        <p>
          To make a request, email <a href={`mailto:${legalCompany.email}`}>{legalCompany.email}</a>.
          If your request is about your conversation with a business that uses YDeck, such as an
          Instagram message you sent to it, you can also contact that business directly. We may need
          to verify your identity or authority before acting on a request.
        </p>
      </LegalSection>

      <LegalSection id="children" title="Children's Privacy">
        <p>
          YDeck is a service for businesses, and YDeck accounts are for people aged 18 or older. We
          do not knowingly collect personal information from children through YDeck accounts. If you
          believe a child has provided personal information to YDeck, contact us so that we can
          review and address the matter.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes to This Privacy Policy">
        <p>
          We may update this Privacy Policy to reflect changes to YDeck, applicable law, or our data
          practices. The revised policy will be posted on this page with an updated date. Where
          required, we will provide additional notice of material changes.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <p>For privacy questions, rights requests, or data deletion requests, contact:</p>
        <LegalContactDetails />
      </LegalSection>
    </LegalDocument>
  );
}
