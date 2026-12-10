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
        description: "We'll contact you about a deposit to hold the date.",
    },
];

export const FAQS: readonly Faq[] = [
    {
        question: "How much is the deposit?",
        answer: "The deposit is 30% of the total, rounded up to the nearest KES 100. Your quote shows the exact amount. We'll contact you to arrange it. The app does not charge M-Pesa.",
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
        answer: "Contact us with your booking reference and we will help from there. Please try not to cancel at the last minute.", 
    },
    {
        question: "Where are my saved spaces kept?",
        answer: "They stay on this phone only. If you clear this browser's data, the saved list is cleared too.",
    },
];