"use client";

import { Button } from "./ui";

export default function PrintButton({
  label = "Print / Save as PDF",
  variant = "primary",
}: {
  label?: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <Button variant={variant} onClick={() => window.print()} className="no-print">
      {label}
    </Button>
  );
}
