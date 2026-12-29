import Link from "next/link";

export interface LogoProps {
  className?: string;
  iconClassName?: string;
  textClassName?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "cap" | "book" | "document";
  href?: string;
}

const sizeConfig = {
  sm: {
    mark: "w-2 h-2",
    text: "text-lg",
    gap: "gap-2",
  },
  md: {
    mark: "w-2.5 h-2.5",
    text: "text-xl",
    gap: "gap-2",
  },
  lg: {
    mark: "w-3 h-3",
    text: "text-2xl",
    gap: "gap-2.5",
  },
};

export default function Logo({
  className = "",
  iconClassName = "",
  textClassName = "",
  showText = true,
  size = "md",
  href,
}: LogoProps) {
  const currentSize = sizeConfig[size] || sizeConfig.md;

  const content = (
    <span
      className={`inline-flex items-center ${currentSize.gap} select-none ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`${currentSize.mark} rotate-45 rounded-[2px] bg-blue-700 shrink-0 transition-transform duration-200 group-hover:scale-110 ${iconClassName}`.trim()}
      />
      {showText && (
        <span
          className={`${currentSize.text} font-extrabold tracking-tight text-slate-900 transition-colors ${textClassName}`.trim()}
        >
          Apo<span className="text-blue-700">Docs</span>
        </span>
      )}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="group inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
      >
        {content}
      </Link>
    );
  }

  return content;
}
