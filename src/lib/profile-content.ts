export type Faq = {
    question: string;
    answer: string; 
};

export type HowItWorksStep = {
    title: string;
    description: string;
};

export const HOW_IT_WORKS: readonly HowItWorksStep[] = [
    {
        title: "Pick a space",
        description: "Browse gardens, lawns and backyards, and save the one you like.",
    },
    {
        title: "Build your event",
        description: "Choose sound, catering and photography: ours, the venue's or your own.",
    },
    {
        title: "Send a request",
        description: "We check the date with the venue and your crew, then share your quote.",
    },
    {
        title: "Hold your date",
        description:
            "A 30% deposit holds the date for 24 hours. We'll contact you to arrange it. The rest is due on the day.",
    },
];

export const FAQS: readonly Faq[] = [
    {
        question: "How much is the deposit?",
        answer: "The deposit is 30% of the total, rounded up to the nearest KES 100. It holds the date for 24 hours. The rest is due on the day and is not collected in the app. We'll contact you to arrange the deposit. The app does not charge M-Pesa.",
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