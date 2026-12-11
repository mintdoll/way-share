import { useEffect, useState } from "react";
import { publicApiFetch } from "../api/auth";
import { getApiErrorMessage, getUserErrorMessage } from "../api/errors";

interface RouteImageProps {
  src: string;
  alt: string;
  className?: string;
}

function getProtectedPhotoPath(src: string): string | null {
  const match = /^https?:\/\/127\.0\.0\.1:3000(\/routes\/\d+\/photo)$/.exec(
    src,
  );
  return match?.[1] ?? null;
}

export function RouteImage({ src, alt, className }: RouteImageProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const controller = new AbortController();
    const protectedPath = getProtectedPhotoPath(src);

    setImageSrc(null);
    setLoadError(null);

    if (!protectedPath) {
      setImageSrc(src);
      return () => {
        active = false;
        controller.abort();
      };
    }

    void publicApiFetch(protectedPath, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          return getApiErrorMessage(response, "Не удалось загрузить фото.")
            .then((message) => {
              throw new Error(message);
            });
        }

        return response.blob();
      })
      .then((image) => {
        if (active) {
          objectUrl = URL.createObjectURL(image);
          setImageSrc(objectUrl);
        }
      })
      .catch((reason: unknown) => {
        if (active && !controller.signal.aborted) {
          setLoadError(
            getUserErrorMessage(reason, "Не удалось загрузить фото."),
          );
        }
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src]);

  if (loadError) {
    return (
      <div
        className={`${className ?? ""} route-image-unavailable`}
        role="img"
        aria-label={`${alt}: фото недоступно`}
        title={loadError}
      >
        Фото недоступно
      </div>
    );
  }

  if (!imageSrc) {
    return <div className={`${className ?? ""} route-image-loading`} aria-hidden="true" />;
  }

  return <img className={className} src={imageSrc} alt={alt} />;
}
