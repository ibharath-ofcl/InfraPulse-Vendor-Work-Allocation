import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { evidenceService } from '../../services/evidenceService';

interface AuthorizedEvidenceImageProps {
  url?: string | null;
  fallbackUrl?: string | null;
  alt: string;
  className?: string;
}

/**
 * Fetches protected /api/v1/evidence/{id}/preview|file binaries using the
 * in-memory Bearer token via backendClient and exposes an object URL safely.
 */
export const AuthorizedEvidenceImage: React.FC<AuthorizedEvidenceImageProps> = ({
  url,
  fallbackUrl,
  alt,
  className = '',
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setFailed(false);
    setBlobUrl(null);

    const primaryUrl = url || fallbackUrl;
    if (!primaryUrl) {
      setFailed(true);
      return;
    }

    evidenceService
      .fetchAuthorizedImageBlobUrl(primaryUrl)
      .catch(() => {
        if (url && fallbackUrl && fallbackUrl !== url) {
          return evidenceService.fetchAuthorizedImageBlobUrl(fallbackUrl);
        }
        throw new Error('Image fetch failed');
      })
      .then((objUrl) => {
        if (!active) {
          URL.revokeObjectURL(objUrl);
          return;
        }
        createdUrl = objUrl;
        setBlobUrl(objUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [url, fallbackUrl]);

  if (failed || !blobUrl) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/70 text-slate-400 ${className}`}>
        <ImageIcon className="w-7 h-7 mb-1 opacity-70" />
        <span className="text-[11px]">{failed ? 'Stored Binary Unavailable' : 'Loading preview...'}</span>
      </div>
    );
  }

  return <img src={blobUrl} alt={alt} className={className} />;
};
