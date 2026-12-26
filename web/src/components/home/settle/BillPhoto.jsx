"use client";
// A photo of the landlord's bill, on the tenant's page. A tap opens it large.
import { useState } from "react";
import { landlordPhotoUrl } from "@/lib/home/remote";

export const billPhoto = (home, settlement) => function photo(id, alt) {
  return <BillPhoto key={id} src={landlordPhotoUrl(home.id, settlement.id, id)} alt={alt} />;
};

function BillPhoto({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <p>{alt}. The photo needs internet.</p>;
  return (
    <a href={src} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element -- a private photo, only for this account */}
      <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
    </a>
  );
}
