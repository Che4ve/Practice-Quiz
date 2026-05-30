import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition disabled:pointer-events-none disabled:opacity-50",
  {
    defaultVariants: {
      variant: "primary",
    },
    variants: {
      variant: {
        ghost: "bg-transparent text-slate-700 hover:bg-slate-100",
        primary: "bg-blue-600 text-white hover:bg-blue-700",
        secondary: "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50",
        warning: "bg-amber-500 text-white hover:bg-amber-600",
      },
    },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export function Button({ className, variant, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant }), className)} type="button" {...props} />;
}
