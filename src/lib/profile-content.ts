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
        description: "We check your date with the venue and your crew, then send your quote.", 
    },
    {
        title: "Pay a deposit",
        description: "Pay with M-Pesa to lock in your date. We handle the rest.",
    },
];

export const FAQS: readonly Faq[] = [
    {
        question: "How much is the deposit?",
        answer: "The deposit is 30% of the total, rounded up to the nearest KES 100. Your quote shows the exact amount before you pay.",
    },
    {
        question: "Do I deal with the venue owner directly?",
        answer: "No. We coordinate with the venue and the whole crew for you.",
    },
    {
        question: "Can I bring my own caterer or photographer?",
        answer: "Yes. We also can lift the work for you and connect you to ours. The options on each space show what is possible.",
    },
    {
        question: "What if I cancel?",
        answer: "Contact us with your booking reference and we will help you from there. Kindly avoid canceling at the last minute", 
    },
    {
        question: "Where are my saved spaces kept?",
        answer: "On this phone only if you clear the browser data, your saved list is cleared too.",
    },
];