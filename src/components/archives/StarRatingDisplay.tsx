"use client";

export function StarRatingDisplay({
  rating,
  size = "sm",
}: {
  rating: number;
  size?: "sm" | "md";
}) {
  const iconClass = size === "md" ? "h-4 w-4" : "h-3 w-3";
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const fill = rating >= starIndex ? "full" : rating >= starIndex - 0.5 ? "half" : "empty";
        return (
          <svg key={starIndex} viewBox="0 0 20 20" className={iconClass} aria-hidden="true">
            {fill === "full" && (
              <path
                d="M10 2.2L12.35 6.96L17.6 7.72L13.8 11.42L14.7 16.65L10 14.18L5.3 16.65L6.2 11.42L2.4 7.72L7.65 6.96L10 2.2Z"
                fill="currentColor"
                className="text-sky-500"
              />
            )}
            {fill === "empty" && (
              <path
                d="M10 2.2L12.35 6.96L17.6 7.72L13.8 11.42L14.7 16.65L10 14.18L5.3 16.65L6.2 11.42L2.4 7.72L7.65 6.96L10 2.2Z"
                fill="currentColor"
                className="text-sky-900/18"
              />
            )}
            {fill === "half" && (
              <>
                <path
                  d="M10 2.2L12.35 6.96L17.6 7.72L13.8 11.42L14.7 16.65L10 14.18L5.3 16.65L6.2 11.42L2.4 7.72L7.65 6.96L10 2.2Z"
                  fill="currentColor"
                  className="text-sky-900/18"
                />
                <path
                  d="M10 2.2V14.18L5.3 16.65L6.2 11.42L2.4 7.72L7.65 6.96L10 2.2Z"
                  fill="currentColor"
                  className="text-sky-500"
                />
              </>
            )}
          </svg>
        );
      })}
    </div>
  );
}
