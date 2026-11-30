import { useState } from "react";
import { EVENT, getEventInitials, isKickStart, isProductPlus } from "@/lib/event";

export default function EventBrand({
  name,
  imageUrl,
  className = "h-12 w-auto",
  eventID = EVENT.id,
}: {
  name: string;
  imageUrl?: string;
  className?: string;
  eventID?: string;
}) {
  const [failed, setFailed] = useState("");
  const src =
    imageUrl ||
    (isProductPlus(eventID)
      ? "/product-plus/mark.png"
      : eventID === "hellohacks"
        ? "/hh.svg"
        : "");
  if (!src || failed === src) {
    if (isKickStart(eventID)) {
      return (
        <span className="kickstart-brand" role="img" aria-label={name}>
          <span className="kickstart-wordmark" aria-hidden="true">
            <span>Kick</span>
            {/* The Figma mark overlaps the two halves of the wordmark. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/kickstart/mark.svg" alt="" />
            <span>Start</span>
          </span>
        </span>
      );
    }
    return (
      <span
        aria-hidden="true"
        className="inline-flex size-12 items-center justify-center rounded-lg bg-blue-500/10 text-xl font-semibold text-blue-500"
      >
        {getEventInitials(name)}
      </span>
    );
  }
  // Event images are public uploads; native images also support existing external URLs.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name}
      className={`${className} max-w-full object-contain`}
      onError={() => setFailed(src)}
    />
  );
}
