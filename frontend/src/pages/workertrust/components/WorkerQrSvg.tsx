import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

interface WorkerQrSvgProps {
  value: string;
  workerCode: string;
  size?: number;
  showDownload?: boolean;
}

export const WorkerQrSvg: React.FC<WorkerQrSvgProps> = ({
  value,
  workerCode,
  size = 160,
  showDownload = false,
}) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-[11px] font-mono text-slate-500"
      >
        Generating QR...
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <img
        src={dataUrl}
        alt={`Worker QR Badge ${workerCode}`}
        style={{ width: size, height: size }}
        className="rounded-lg border border-slate-200 bg-white p-1"
      />
      {showDownload && (
        <a
          href={dataUrl}
          download={`${workerCode}-qr-badge.png`}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 hover:text-blue-500"
        >
          <Download className="w-3.5 h-3.5" />
          Download QR PNG
        </a>
      )}
    </div>
  );
};
