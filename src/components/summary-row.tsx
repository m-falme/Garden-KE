import type { ReactNode } from "react";

type SummaryRowProps = {
    label: string;
    value: ReactNode;
};

export function SummaryRow({ label, value }: SummaryRowProps) {
    return (
        <div className="flex justify-between gap-4 border-b py-3 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
        </div>
    );
}