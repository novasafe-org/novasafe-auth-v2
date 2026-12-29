import { LegalLayout } from "@/components/site/LegalLayout";
import { P, L, H } from "./_sections";

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      updated="December 29, 2026"
      intro="This Privacy Policy describes the limited information we collect when you use NovaSafe, why we collect it, how it is used, and the rights you have over it. We have written it in plain language wherever possible, and kept the legal precision where it matters."
      sections={[
        {
          id: "overview",
          title: "Overview",
          body: (
            <>
              <P>NovaSafe is an encrypted vault. Our servers encrypt passwords, authenticator secrets, secure notes, and card numbers with AES-256-GCM before storing them. NovaSafe manages the encryption keys.</P>
              <P>Because we manage those keys, our systems are able to decrypt vault data. We use vault data only to provide NovaSafe to you, or where the law requires us to disclose it. We do not sell it.</P>
              <P>This Privacy Policy applies to the NovaSafe applications (web, browser extensions, and mobile apps), the marketing website at novasafe.io, and any related services we provide ("NovaSafe", "we", "us"). It does not apply to third-party websites or services that you may access using credentials stored in NovaSafe.</P>
            </>
          ),
        },
        {
          id: "collect",
          title: "Information we collect",
          body: (
            <>
              <P>To operate NovaSafe reliably and securely, we collect a deliberately small amount of information. We have grouped it into three categories.</P>
              <H>Account information</H>
              <L
                items={[
                  "Email address — used to identify your account, send security notifications, and recover access to your billing.",
                  "Billing details — your subscription plan and status. Payment card details are handled by Paddle.com, our Merchant of Record, and are never stored on NovaSafe servers.",
                  "Authentication data — your account password is sent to our servers over TLS when you sign up or sign in, and is stored only as a salted hash, together with a list of devices you have authorized.",
                ]}
              />
              <H>Vault data</H>
              <P>We store your vault on our servers so that it can sync across your devices. Some details are stored in readable form so the apps can list and organise your items. These include item titles, categories, tags, site logos, custom fields not marked as sensitive, card names, and the last four digits of cards. Files you upload are stored without additional encryption by the NovaSafe application.</P>
              <H>Operational telemetry</H>
              <L
                items={[
                  "Device type, operating system, and application version — used to manage your devices and diagnose compatibility issues.",
                  "Security and activity logs — used to protect your account and show recent account activity.",
                ]}
              />
            </>
          ),
        },
        {
          id: "never",
          title: "Information we never collect",
          body: (
            <>
              <P>We do not collect the following information:</P>
              <L
                items={[
                  "Your fingerprint or face data. Biometric checks are handled by your device.",
                  "Your browsing history, the URLs you visit, or the autofill events that occur in your browser.",
                  "Behavioral profiles for advertising. NovaSafe does not run ads and does not participate in advertising networks.",
                ]}
              />
            </>
          ),
        },
        {
          id: "use",
          title: "How we use information",
          body: (
            <>
              <P>We use the information described above only to provide, secure, and improve NovaSafe. Specifically, we use it to:</P>
              <L
                items={[
                  "Authenticate you and synchronize your encrypted vault across your devices.",
                  "Process payments, issue invoices, and prevent fraudulent transactions.",
                  "Notify you about important security events on your account, such as new device sign-ins.",
                  "Investigate suspected abuse, including credential stuffing, automated scraping, and platform misuse.",
                  "Improve product quality and fix errors.",
                ]}
              />
              <P>We do not sell, rent, or otherwise share personal information for monetary or other valuable consideration. We do not use your information to train machine-learning models.</P>
            </>
          ),
        },
        {
          id: "legal",
          title: "Legal basis for processing",
          body: (
            <>
              <P>If you are located in the European Economic Area, the United Kingdom, or another jurisdiction that requires us to identify a legal basis for processing personal data, we rely on the following bases:</P>
              <L
                items={[
                  "Performance of a contract — to provide the service you have requested.",
                  "Legitimate interests — to secure the service against abuse and to improve product quality.",
                  "Compliance with a legal obligation — for tax, accounting, and lawful requests we are required to honor.",
                  "Consent — for any optional communications, which you can withdraw at any time.",
                ]}
              />
            </>
          ),
        },
        {
          id: "sharing",
          title: "Sharing with third parties",
          body: (
            <>
              <P>We share information only with service providers who help us operate NovaSafe, such as our cloud infrastructure, payment, subscription, transactional email, and push notification providers.</P>
              <P>Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders. Paddle processes billing information as the seller of record for paid subscriptions.</P>
              <P>We will disclose information when required to do so by a valid legal process. The data we can produce in response includes account information, the metadata described in this policy, and vault data that our systems are able to decrypt.</P>
            </>
          ),
        },
        {
          id: "retention",
          title: "Data retention",
          body: (
            <>
              <P>We retain account data for as long as your account is active. When you delete your account, we permanently delete your encrypted vault and account metadata from production systems within 30 days. Backups are encrypted, rotated, and fully purged within 90 days.</P>
              <P>Limited records — such as invoices and tax documents — are retained for the period required by applicable law, typically seven years.</P>
            </>
          ),
        },
        {
          id: "rights",
          title: "Your rights",
          body: (
            <>
              <P>Depending on your location, you may have the right to access, correct, export, or delete the personal data we hold about you, to object to certain processing, and to lodge a complaint with a supervisory authority. You can exercise most of these rights directly from your account settings. For everything else, write to support@novasafe.io and we will respond within 30 days.</P>
              <P>If you are a California resident, you also have the right to know what categories of personal information we collect and to opt out of "sales" or "sharing" as those terms are defined under the CCPA. NovaSafe does not sell or share personal information for cross-context behavioral advertising.</P>
            </>
          ),
        },
        {
          id: "transfers",
          title: "International transfers",
          body: <P>NovaSafe operates its primary infrastructure in India. When personal data is transferred outside its origin region, we rely on appropriate safeguards required by applicable law.</P>,
        },
        {
          id: "children",
          title: "Children",
          body: <P>NovaSafe is not directed to children under 13 (or 16 in the EEA), and we do not knowingly collect personal information from them. If you believe a child has provided us with personal information, please contact support@novasafe.io and we will delete it.</P>,
        },
        {
          id: "changes",
          title: "Changes to this policy",
          body: <P>We may update this policy from time to time. When we make material changes, we will notify account holders by email and post a notice in the application at least 30 days before the changes take effect.</P>,
        },
        {
          id: "contact",
          title: "Contact us",
          body: <P>Questions about this policy or your data can be sent to support@novasafe.io.</P>,
        },
      ]}
    />
  );
}
