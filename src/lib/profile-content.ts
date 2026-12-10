import {
    depositFaqAnswer,
    howItWorksDeposit,
    type PaymentPromptMode,
} from "@/lib/payment-copy";

export type Faq = {
    question: string;
    answer: string; 
};

export type HowItWorksStep = {
    title: string;
    description: string;
};

export function howItWorks(mode: PaymentPromptMode): readonly HowItWorksStep[] {
    return [
        HOW_IT_WORKS[0]!,
        { title: "Pay the 30% deposit", description: howItWorksDeposit(mode) },
        HOW_IT_WORKS[2]!,
    ];
}

export function faqs(mode: PaymentPromptMode): readonly Faq[] {
    return [
        { question: FAQS[0]!.question, answer: depositFaqAnswer(mode) },
        ...FAQS.slice(1),
    ];
}

const HOW_IT_WORKS: readonly HowItWorksStep[] = [
    {
        title: "Hold the date",
        description:
            "Request the space and any sound, catering, or photography. When the quote is ready, we hold the date for 24 hours.",
    },
    {
        title: "Pay the 30% deposit",
        description:
            "The deposit is paid in the app with an M-Pesa prompt. Until live M-Pesa is switched on, that prompt is a simulated test payment and does not charge your phone.",
    },
    {
        title: "The event",
        description:
            "The other 70% is paid on the day, outside the app. We coordinate the venue and the crew you chose.",
    },
];

const FAQS: readonly Faq[] = [
    {
        question: "How much is the deposit?",
        answer: "The deposit is 30% of the total, rounded up to the nearest KES 100. It holds the date for 24 hours. You pay it in the app with an M-Pesa prompt. Until live M-Pesa is switched on, that prompt is a simulated test payment and does not charge your phone. The other 70% is due on the day and is not collected in the app.",
    },
    {
        question: "Do I deal with the venue owner directly?",
        answer: "No. We coordinate with the venue and the whole crew for you.",
    },
    {
        question: "Can I bring my own caterer or photographer?",
        answer: "Yes. You can also ask us to arrange it, and we will connect you with our crew. Each space shows what you can choose.",
    },
    {
        question: "What if I cancel?",
        answer: "If you cancel 7 or more days before the event, a recorded deposit is refunded in full. Closer than that, the deposit is kept. Contact us with your booking reference. The balance due on the day is not collected in the app.", 
    },
    {
        question: "Where are my saved spaces kept?",
        answer: "They stay on this phone only. If you clear this browser's data, the saved list is cleared too.",
    },
];