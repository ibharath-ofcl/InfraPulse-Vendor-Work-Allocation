import React, { useEffect, useState } from 'react';
import { workertrustService } from '../../../services/workertrustService';

interface WorkerPhotoAvatarProps {
  workerId: string;
  fullName: string;
  photoReference?: string | null;
  sizeClass?: string;
}

export const WorkerPhotoAvatar: React.FC<WorkerPhotoAvatarProps> = ({
  workerId,
  fullName,
  photoReference,
  sizeClass = 'w-9 h-9 text-xs',
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    if (photoReference && photoReference.startsWith('/api/')) {
      workertrustService
        .fetchProtectedBlobUrl(photoReference)
        .then((url) => {
          if (!cancelled) {
            objectUrl = url;
            setBlobUrl(url);
          } else {
            URL.revokeObjectURL(url);
          }
        })
        .catch(() => {
          if (!cancelled) setBlobUrl(null);
        });
    } else {
      setBlobUrl(null);
    }

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [workerId, photoReference]);

  if (blobUrl) {
    return (
      <img
        src={blobUrl}
        alt={fullName}
        className={`${sizeClass} rounded-xl object-cover border border-surface-border flex-shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-600 dark:text-blue-300 font-bold flex items-center justify-center flex-shrink-0`}
    >
      {fullName ? fullName.charAt(0).toUpperCase() : 'W'}
    </div>
  );
};
