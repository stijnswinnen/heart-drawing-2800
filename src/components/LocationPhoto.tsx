import { useState } from "react";

interface LocationPhotoProps {
  src: string;
  alt: string;
  className?: string;
}

const Photo = ({ src, alt, className }: LocationPhotoProps) => {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span role="status" className={`inline-flex items-center justify-center bg-muted text-muted-foreground text-xs ${className || ""}`}>
      Foto niet beschikbaar
    </span>
  ) : (
    <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />
  );
};

// A new source gets a fresh error state, including when editing the admin preview.
export const LocationPhoto = (props: LocationPhotoProps) => <Photo key={props.src} {...props} />;