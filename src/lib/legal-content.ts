import { BOOKING_ACCESS_TTL_SECONDS } from "@/lib/booking-access-token";
import {
  DEPOSIT_REFUND_LEAD_DAYS,
  MIN_BOOKING_LEAD_DAYS,
  QUOTE_HOLD_HOURS,
} from "@/lib/booking-policy";
import { DATA_HOSTING, type LegalField } from "@/lib/legal";

const BOOKING_ACCESS_DAYS = BOOKING_ACCESS_TTL_SECONDS / 86_400;

/**
 * Keep this name in step with BOOKING_ACCESS_COOKIE in booking-access.ts.
 * That module is server-only, so the pages do not import it.
 */
const BOOKING_ACCESS_COOKIE_NAME = "bustani_booking_access";

export type Inline =
  | string
  | { fact: LegalField }
  | { href: string; label: string; external?: boolean };

export type LegalBlock =
  | { type: "p"; parts: readonly Inline[] }
  | { type: "list"; items: readonly (readonly Inline[])[] };

export type LegalSection = {
  id: string;
  heading: string;
  blocks: readonly LegalBlock[];
};

export type LegalDocument = {
  title: string;
  lede: readonly Inline[];
  showToc: boolean;
  sections: readonly LegalSection[];
};

function p(...parts: Inline[]): LegalBlock {
  return { type: "p", parts };
}

function list(items: readonly (readonly Inline[])[]): LegalBlock {
  return { type: "list", items };
}

function inlineText(part: Inline): string {
  if (typeof part === "string") return part;
  if ("fact" in part) return part.fact;
  return part.label;
}

export function legalDocumentText(doc: LegalDocument): string {
  const chunks: string[] = [doc.title, doc.lede.map(inlineText).join("")];
  for (const section of doc.sections) {
    chunks.push(section.heading);
    for (const block of section.blocks) {
      if (block.type === "p") {
        chunks.push(block.parts.map(inlineText).join(""));
      } else {
        for (const item of block.items) {
          chunks.push(item.map(inlineText).join(""));
        }
      }
    }
  }
  return chunks.join("\n");
}

const ODPC_FORM = {
  href: "https://www.odpc.go.ke/file-a-complaint/",
  label: "Office of the Data Protection Commissioner",
  external: true,
} as const;

const ODPC_EMAIL = {
  href: "mailto:complaint@odpc.go.ke",
  label: "complaint@odpc.go.ke",
} as const;

export function termsDocument(): LegalDocument {
  return {
    title: "Terms of Service",
    showToc: true,
    lede: [
      "These terms cover your use of Bustani, a marketplace for booking private gardens, lawns, and other event spaces in Kenya, and for adding services such as catering, sound, and photography. The operator is ",
      { fact: "legalEntityName" },
      ".",
    ],
    sections: [
      {
        id: "marketplace",
        heading: "Bustani is a marketplace",
        blocks: [
          p(
            "Bustani introduces you to a venue and, when you ask, to vendors for the event. We coordinate the request, the quote, the date hold, and the deposit record.",
          ),
          p(
            "We are not the owner of the garden. We are not the caterer, the sound crew, or the photographer, unless the quote says the venue includes that service. You work with us. We work with the venue and the crew. You do not have to deal with the venue owner yourself.",
          ),
          p(
            "Sending a request is not a confirmed booking. The date is confirmed only after we record the deposit and confirm the booking.",
          ),
        ],
      },
      {
        id: "request",
        heading: "Sending a request",
        blocks: [
          p(
            "You choose a space, the services you want, a date, the number of guests, the type of event, your name, and a Kenyan phone number. The total you see then is an estimate. Where the venue's own chefs are part of the event, their price is added in the quote we send you.",
          ),
          p(
            "Sample listings are examples so the directory is not empty. They are not real gardens you can book. We do not take a request or an inquiry for a sample listing.",
          ),
          p(
            `You cannot book today or a past date. We use calendar days in Nairobi (Africa/Nairobi). The earliest date is ${MIN_BOOKING_LEAD_DAYS} calendar day after today.`,
          ),
        ],
      },
      {
        id: "quote-hold",
        heading: "The quote and the 24-hour hold",
        blocks: [
          p(
            `Our team checks the date with the venue and your crew, then sends a quote. From the moment that quote is sent, the date is held for ${QUOTE_HOLD_HOURS} hours so you can pay the deposit.`,
          ),
          p(
            "If the deposit is not paid in that time, the hold ends on its own. The date is free again. You do not have to do anything for that to happen, and we do not keep the date for you after the hold ends.",
          ),
        ],
      },
      {
        id: "deposit",
        heading: "The deposit and the balance",
        blocks: [
          p(
            "The deposit is 30% of the quoted total, rounded up to the nearest KES 100. You pay it to hold the date. The balance is the quoted total minus that deposit. On a round amount the deposit is 30% and the balance is 70%. When we round the deposit up, the balance is whatever is left.",
          ),
          p(
            "You pay the deposit in the app by M-Pesa, using Lipa Na M-Pesa Online (an STK push). You enter the M-Pesa phone number. Safaricom sends a prompt to that phone, and you enter your M-Pesa PIN on the phone. We do not ask for the PIN on this website, and we do not see it. The balance is paid on the event day, outside the app. We do not collect the balance in Bustani.",
          ),
          p(
            "If your booking page does not show a pay button, in-app M-Pesa is not switched on. We contact you to arrange the same deposit, and the app does not take money from your phone. A deposit recorded that way is still the deposit these terms describe.",
          ),
        ],
      },
      {
        id: "cancellation",
        heading: "Cancellation",
        blocks: [
          p(
            `If a booking with a paid deposit is cancelled ${DEPOSIT_REFUND_LEAD_DAYS} or more calendar days before the event, counting in Nairobi, the deposit is refunded in full. A later cancellation forfeits the deposit. The event date itself is zero days before.`,
          ),
          p(
            "We count from the Nairobi calendar date on which the cancellation is recorded on the booking. Contact us as soon as you want to cancel, and include your booking reference, so we can record it.",
          ),
          p(
            "If M-Pesa takes the deposit but we cannot confirm the date, the booking is not confirmed and we owe that money back. That happens when the 24-hour hold has already ended, the date is no longer free, the amount does not match the deposit, or the booking was no longer waiting for a deposit. The team processes that refund and will contact you. It is not sent automatically.",
          ),
          p(
            "The same day-count applies whenever a confirmed booking is cancelled, including when our team records the cancellation. The short version of these rules is on the ",
            { href: "/refunds", label: "Cancellation and Refund Policy" },
            ".",
          ),
        ],
      },
      {
        id: "responsibilities",
        heading: "Venues, vendors, and you",
        blocks: [
          p(
            "The venue is responsible for the space, for access on the day, and for what the listing says is included. A vendor is responsible for the service they agree to supply.",
          ),
          p(
            "You are responsible for sending us accurate details, for the conduct of your guests, and for paying the balance on the event day. Follow the venue's reasonable rules for the space.",
          ),
        ],
      },
      {
        id: "liability",
        heading: "Liability",
        blocks: [
          p(
            "We coordinate the booking. We are not liable for a venue or a vendor failing to deliver, except where Kenyan law says we are.",
          ),
          p(
            "Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or for anything else Kenyan law does not allow us to limit. We are not liable for loss of profit or other indirect loss, to the extent Kenyan law allows that limit.",
          ),
        ],
      },
      {
        id: "law",
        heading: "Changes, contact, and Kenyan law",
        blocks: [
          p(
            "We may update these pages. The date under the title is the last update. If you already have a booking and a change would affect it, contact us.",
          ),
          p(
            "These terms are governed by the laws of Kenya. The courts of Kenya decide disputes about them.",
          ),
          p(
            "Questions about these terms: ",
            { fact: "contactEmail" },
            ". Post: ",
            { fact: "physicalAddress" },
            ".",
          ),
        ],
      },
    ],
  };
}

export function privacyDocument(): LegalDocument {
  return {
    title: "Privacy Policy",
    showToc: true,
    lede: [
      "This policy explains what ",
      { fact: "legalEntityName" },
      " collects when you use Bustani, why we use it, and the rights you have under the Data Protection Act, 2019 (Kenya).",
    ],
    sections: [
      {
        id: "controller",
        heading: "Who is responsible",
        blocks: [
          p(
            { fact: "legalEntityName" },
            " is the data controller for personal data collected through Bustani. Write to us at ",
            { fact: "contactEmail" },
            ". Our address is ",
            { fact: "physicalAddress" },
            ". For a privacy request, contact ",
            { fact: "dataProtectionContact" },
            ".",
          ),
        ],
      },
      {
        id: "what-we-collect",
        heading: "What we collect",
        blocks: [
          p("When you send a booking request we collect:"),
          list([
            ["Your name."],
            ["Your phone number. The booking form asks for a Kenyan mobile number."],
            [
              "Event details: the date, the number of guests, the type of event, the space, and the add-ons you choose (sound, catering, photography).",
            ],
            [
              "The booking reference we give you, and the messages we prepare about that booking.",
            ],
          ]),
          p(
            "The booking form does not ask for your email. If you email us, we keep that address so we can reply.",
          ),
          p(
            "When you pay by M-Pesa we store the phone number you enter for the prompt, the amount, and the reference Safaricom returns, including the M-Pesa receipt. We do not collect or store your M-Pesa PIN. A deposit our team records without an M-Pesa prompt stays in our records and is not sent to Safaricom.",
          ),
          p(
            "Staff who sign in to the control room use an email and a password. Supabase Auth handles the password. We do not put it on the booking.",
          ),
          p(
            "To slow repeated attempts (sending a request, checking a date, looking up a booking, or signing in), we store a one-way hash of the IP address and, where the limit is per phone number, a hash of that number. The stored value is not the phone number or the IP address itself. We use it only for that limit.",
          ),
          p(
            "Spaces you save are stored on this device only, in the browser's local storage, under the key bustani:saved-venues. We do not receive that list.",
          ),
        ],
      },
      {
        id: "why",
        heading: "Why we use it",
        blocks: [
          p(
            "The Data Protection Act, 2019 sets the lawful bases we rely on. For Bustani they are:",
          ),
          list([
            [
              "A contract, or steps you ask us to take before a contract. We use your name, phone number, and event details to prepare a quote, hold the date, record the deposit, and carry out the booking.",
            ],
            [
              "Legitimate interests. We keep the service secure, limit repeated attempts, and keep a record of the booking and the deposit. We do not use this basis for advertising.",
            ],
            [
              "A legal obligation, where Kenyan law requires us to keep or disclose a record.",
            ],
          ]),
          p(
            "We do not sell personal data. We do not use third-party analytics. We do not make a decision about you by automated means that has a legal effect.",
          ),
        ],
      },
      {
        id: "sharing",
        heading: "Who we share it with",
        blocks: [
          p(
            "We share booking details with the venue and with the vendors on that booking so they can host the event and supply what you asked for. The messages we prepare for them carry the booking reference, the date, and the number of guests. Those messages do not include your phone number.",
          ),
          p(
            "Safaricom processes an in-app deposit paid by M-Pesa (Lipa Na M-Pesa Online / STK push). For that payment Safaricom receives the phone number, the amount, the booking reference, and a short description that says Deposit. A deposit recorded by our team, without that prompt, is not sent to Safaricom.",
          ),
          p(
            `${DATA_HOSTING.provider} hosts our database. Staff who operate Bustani can see booking records in the control room. We do not share your data with advertisers.`,
          ),
        ],
      },
      {
        id: "transfer",
        heading: "Storage outside Kenya",
        blocks: [
          p(
            `The database is hosted by ${DATA_HOSTING.provider} in the ${DATA_HOSTING.place}, region ${DATA_HOSTING.region}. Your booking details are stored there so we can run the marketplace.`,
          ),
          p(
            "The Data Protection Act allows a transfer outside Kenya in set cases. We rely on the transfer being necessary for the booking contract with you: we cannot hold the date or the payment record without storing the booking. We use the data only to run Bustani.",
          ),
        ],
      },
      {
        id: "retention",
        heading: "How long we keep it",
        blocks: [
          p(
            "We keep a booking, its quote, and its payment record while we need them to run the booking, to handle a refund or a dispute, and to meet a legal duty. The product does not delete them on a fixed number of years. We do not keep them once we no longer need them for those reasons.",
          ),
          p(
            `Saved spaces stay on your device until you remove them or clear the browser. The booking-access cookie lasts ${BOOKING_ACCESS_DAYS} days. Rate-limit hashes are kept so the limit can be enforced.`,
          ),
        ],
      },
      {
        id: "cookies",
        heading: "Cookies and storage on your device",
        blocks: [
          p("We do not use advertising cookies or analytics cookies. We set these:"),
          list([
            [
              `A booking-access cookie named ${BOOKING_ACCESS_COOKIE_NAME}. It is httpOnly, SameSite Lax, and sent only over HTTPS on the production site. It lasts ${BOOKING_ACCESS_DAYS} days. It holds a signed list of bookings this browser may open, after you send a request or look one up with your reference and phone number. It is not used to track you across the web.`,
            ],
            [
              "Session cookies for the admin control room, set by Supabase Auth when a staff member signs in. They are SameSite Lax. With the current library defaults they are not httpOnly. Guests who browse or book do not get them.",
            ],
            [
              "Local storage for saved spaces, on this device only, as described above.",
            ],
            [
              "A service-worker cache of pages you have already opened, so those pages can still appear when you are offline. It is not used to track you.",
            ],
          ]),
        ],
      },
      {
        id: "rights",
        heading: "Your rights",
        blocks: [
          p("Under the Data Protection Act you can:"),
          list([
            ["Ask what we hold about you, and ask for a copy."],
            ["Ask us to correct something that is wrong."],
            ["Ask us to delete it, where the law allows."],
            ["Object to processing we base on legitimate interests."],
            ["Ask for your data in a usable form, where the law gives you that right."],
          ]),
          p(
            "Write to ",
            { fact: "dataProtectionContact" },
            ". Tell us your booking reference or the phone number on the booking so we can find the record. We will respond within the time the law allows.",
          ),
        ],
      },
      {
        id: "complain",
        heading: "How to complain",
        blocks: [
          p(
            "If you are unhappy with how we handle your data, contact us first at ",
            { fact: "dataProtectionContact" },
            ". You can also complain to the ",
            ODPC_FORM,
            " under section 56 of the Data Protection Act, 2019. The Office publishes a complaint form at that link, and you can email ",
            ODPC_EMAIL,
            ". A complaint can be made orally or in writing, and lodging it is free.",
          ),
        ],
      },
    ],
  };
}

export function refundsDocument(): LegalDocument {
  return {
    title: "Cancellation and Refund Policy",
    showToc: false,
    lede: [
      "This is the short version of how a deposit is refunded. The ",
      { href: "/terms", label: "Terms of Service" },
      " and the ",
      { href: "/privacy", label: "Privacy Policy" },
      " also apply. The operator is ",
      { fact: "legalEntityName" },
      ".",
    ],
    sections: [
      {
        id: "deposit",
        heading: "The deposit",
        blocks: [
          p(
            `The deposit is 30% of the quoted total, rounded up to the nearest KES 100. After we send the quote, it holds the date for ${QUOTE_HOLD_HOURS} hours. If it is not paid in that time, the hold ends on its own and the date is free.`,
          ),
          p(
            "You pay the deposit in the app by M-Pesa (Lipa Na M-Pesa Online, an STK push). Safaricom prompts the phone number you enter, and you approve it with your M-Pesa PIN on the phone. If the booking page has no pay button, in-app M-Pesa is not switched on: we contact you to arrange the deposit, and the app does not take money from your phone. The balance, about 70% of a round quote, is paid on the event day, outside the app.",
          ),
        ],
      },
      {
        id: "when",
        heading: "When a cancellation is refunded",
        blocks: [
          p(
            `We count whole calendar days in Nairobi (Africa/Nairobi), from the date the cancellation is recorded to the event date.`,
          ),
          list([
            [
              `${DEPOSIT_REFUND_LEAD_DAYS} or more days before the event: a paid deposit is refunded in full.`,
            ],
            ["Fewer than that, including the event day: the deposit is kept."],
            [
              "No deposit was recorded, or the quote hold already ended: there is nothing to refund.",
            ],
          ]),
          p(
            "Contact us with your booking reference as soon as you want to cancel. The same day-count applies when our team records the cancellation.",
          ),
          p(
            "You cannot book a same-day or past date. Sample listings cannot be booked.",
          ),
        ],
      },
      {
        id: "how",
        heading: "How a refund is paid",
        blocks: [
          p(
            "Where a refund is due, our team processes it manually. That includes a cancellation inside the rule above, and a payment M-Pesa has taken when we could not confirm the date. We will contact you. We do not promise a date by which the money will arrive. Recording the refund in the app does not itself send the money.",
          ),
        ],
      },
      {
        id: "contact",
        heading: "Contact",
        blocks: [
          p(
            "Email ",
            { fact: "contactEmail" },
            ". Post: ",
            { fact: "physicalAddress" },
            ".",
          ),
        ],
      },
    ],
  };
}
